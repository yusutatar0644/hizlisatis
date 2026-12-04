// Kasa satışının belge girdisi: sepet + ödemeler → `evrak.InvoiceInput`.
// POS satış (1021) ve iade (1117) faturası `hizlisatis` alanının tür
// servislerinden yazılır (G59/1); tür servisten damgalanır. Kırılım sunucuya
// beyan edilir, sunucu doğrular (G7). Satır kimliği tekrar gönderimde aynıdır.
import { create } from '@bufbuild/protobuf'
import { timestampFromDate } from '@bufbuild/protobuf/wkt'
import { isoSaat, isoTarih, paraMetni } from '@/govde/ortak/bicim'
import { Para } from '@/govde/ortak/para'
import { sha256Metin } from '@/govde/ortak/sha256'
import { TransType } from '@/govde/ortak/evrak-turu-sabitleri'
import {
  InvoiceAllowanceChargeInputSchema,
  InvoiceInputSchema,
  type InvoiceAllowanceChargeInput,
  type InvoiceInput,
} from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { etkinKur, kurMetni, PARA_KODU_TL, tlKarsiligi } from './kur-tanimi'
import { posBeyaniniCoz } from './modern-pos-hesap'
import { sunucuYontemi } from './odeme'
import { dovizliTutarIndirimiMesaji } from './satis-sepeti'
import { kirilimCoz, yuvarla } from './sepet-hesap'
import {
  dovizliMuhtelif,
  IndirimKaynak,
  IndirimTip,
  odemeDovizliMi,
  PosIptalTuru,
  satirListeIskontosu,
  type OdemeSatiri,
  type SatisSecenekleri,
  type Sepet,
  type SepetSatiri,
} from './tipler'

export const SATIS_TURU = TransType.Invoice_PosSales
export const IADE_TURU = TransType.Invoice_PosReturn
export const LISTE_ISKONTOSU_NEDENI = 'Fiyat listesi iskontosu'

/** Sepetin belge türü: iade sepeti 1117, satış 1021. */
export function belgeTuru(iade: boolean): number {
  return iade ? IADE_TURU : SATIS_TURU
}

const yaz = (p: Para): string => p.metin()

/** Telde iki haneli sabit metin ("12.00"). */
function ikiHane(p: Para): string {
  const [tam, kesir = ''] = p.yuvarla(2).metin().split('.')
  return `${tam}.${kesir.padEnd(2, '0')}`
}

function indirimBeyani(tip: IndirimTip, deger: Para, neden: string, kampanyaUid?: string): InvoiceAllowanceChargeInput[] {
  if (tip === IndirimTip.Yok) return []
  return [
    create(InvoiceAllowanceChargeInputSchema, {
      entryMode: tip === IndirimTip.Tutar ? 2 : 1,
      percent: tip === IndirimTip.Bedava ? '100' : tip === IndirimTip.Yuzde ? yaz(deger) : '',
      amount: tip === IndirimTip.Tutar ? yaz(deger) : '',
      reason: neden,
      promotionUid: kampanyaUid ?? '',
    }),
  ]
}

const GUID = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\{[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\})$/i

function guidMetni(hex: string): string {
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

/**
 * Satır kimliği: kimlik GUID ise o (tireli küçük harf), değilse
 * SHA-256(clientUid \0 kimlik \0 sıra)'nın ilk 16 baytından GUID (ilk üç
 * grup küçük uçlu). Aynı satış tekrarında aynı kimlik üretilir.
 */
export function satirKimligi(clientUid: string, kimlik: string, sira: number): string {
  if (GUID.test(kimlik)) return guidMetni(kimlik.replace(/[{}-]/g, '').toLowerCase())
  const b = sha256Metin(`${clientUid}\0${kimlik}\0${sira}`)
  const sirala = [3, 2, 1, 0, 5, 4, 7, 6, 8, 9, 10, 11, 12, 13, 14, 15]
  return guidMetni(sirala.map((i) => b[i].toString(16).padStart(2, '0')).join(''))
}

/** Dövizli muhtelif satırın notu: "10,00 USD × 41,6234". */
export function dovizliMuhtelifNotu(s: SepetSatiri): string {
  if (!dovizliMuhtelif(s) || !s.dovizFiyati || !s.dovizKodu) return ''
  const kur = etkinKur(s.kur ?? Para.oku('1'))
  return `${paraMetni(s.dovizFiyati.yuvarla(2), 2)} ${s.dovizKodu.toUpperCase()} × ${paraMetni(kur.yuvarla(4), 4)}`
}

/** Lot satırının notu: "Lot: A1 · SKT: 2027-01-31". */
export function lotNotu(s: SepetSatiri): string {
  const p: string[] = []
  if (s.lotNo) p.push(`Lot: ${s.lotNo}`)
  if (s.skt) p.push(`SKT: ${s.skt}`)
  return p.join(' · ')
}

/** Satırın personeli: satış seçeneğindeki personel önce, sonra satırın kendi personeli. */
export function satirPersoneli(s: SatisSecenekleri, satir: SepetSatiri): string | undefined {
  if (s.personelUid) return s.personelUid
  if (satir.personelUid) return satir.personelUid
  return undefined
}

/**
 * Belge girdisi. KDV'si sıfır satır açık istisna kodu ister; dövizli muhtelif
 * satıra tutar indirimi verilmez. Kaynaklı iade satırı yalnız kaynak cari
 * aynıysa kaynağına bağlanır.
 */
export function satisFaturasiKur(sepet: Sepet, odemeler: readonly OdemeSatiri[], s: SatisSecenekleri, clientUid: string): InvoiceInput {
  if (!clientUid.trim()) throw new Error('clientUid boş olamaz.')
  const beyan = posBeyaniniCoz({ satirlar: [...sepet.satirlar], indirimTip: sepet.indirimTip, indirimDeger: sepet.indirimDeger })
  if (sepet.satirlar.some((l) => l.kdvOrani === 0 && !l.kdvIstisnaKodu.trim())) throw new Error('KDV sıfır olan satır için açık istisna kodu seçilmeli.')
  const tutarli = sepet.satirlar.find((l) => dovizliMuhtelif(l) && l.indirimTip === IndirimTip.Tutar)
  if (tutarli) throw new Error(dovizliTutarIndirimiMesaji(tutarli.ad))

  const an = s.kesimAni ? new Date(s.kesimAni) : new Date()
  const tarih = isoTarih(an)
  const k = kirilimCoz(sepet)
  const alici = s.alici
  const aliciAd = alici?.ad.trim() ?? ''
  const g = create(InvoiceInputSchema, {
    docNum: '',
    clientUid,
    calcVersion: 1,
    chargeAmount: '0',
    payableAmount: yaz(k.toplamKdvDahil),
    issueDate: tarih,
    issueTime: isoSaat(an),
    dueDate: tarih,
    partnerUid: s.musteriUid,
    partnerName: aliciAd.length > 0 ? aliciAd : s.musteriAd,
    curCode: PARA_KODU_TL,
    exchRate: '1',
    vatIncluded: true,
    docNote: s.aciklama.trim(),
    taxExcTotalAmount: yaz(k.brutMatrah),
    taxIncTotalAmount: yaz(k.toplamKdvDahil),
    discountAmount: yaz(k.iskontoHaric),
    taxExcAmount: yaz(k.toplamMatrah),
    taxAmount: yaz(k.toplamKdv),
    taxIncAmount: yaz(k.toplamKdvDahil),
    docAmount: yaz(k.toplamKdvDahil),
    promotionUid: sepet.iade ? '' : (sepet.promosyon?.uid ?? ''),
    couponCode: sepet.iade ? '' : sepet.kuponKod,
  })
  if (alici) {
    if (alici.unvan.trim()) g.compName = alici.unvan.trim()
    if (alici.vergiNo.trim()) g.taxNumber = alici.vergiNo.trim()
    if (alici.vergiDairesi.trim()) g.taxOffice = alici.vergiDairesi.trim()
    if (alici.telefon.trim()) g.phone = alici.telefon.trim()
    if (alici.eposta.trim()) g.email = alici.eposta.trim()
    if (alici.adres.trim()) g.invoiceAddress = alici.adres.trim()
  }
  if (sepet.fiyatListesiUid) {
    g.priceListUid = sepet.fiyatListesiUid
    g.priceListName = sepet.fiyatListesiAdi ?? ''
  }
  if (s.personelUid) g.personnelUid = s.personelUid
  if (s.kanalUid) g.salesChannelUid = s.kanalUid
  if (s.posOturumUid) g.posSessionUid = s.posOturumUid
  g.exchRates.push({ $typeName: 'ticari.v1.evrak.InvoiceExchRate', curCode: PARA_KODU_TL, exchRate: '1' })
  g.allowanceCharges.push(...indirimBeyani(beyan.indirimTip, beyan.indirimDeger, 'Fiş indirimi'))

  k.satirlar.forEach((r, i) => {
    const satir = r.satir
    const sira = satir.dagitimSirasi > 0 ? satir.dagitimSirasi : i + 1
    const kaynak = sepet.iade && satir.kaynakSatirUid && satir.kaynakCariUid === s.musteriUid ? satir.kaynakSatirUid : ''
    const personel = satirPersoneli(s, satir)
    const liste = satirListeIskontosu(satir)
    g.lines.push(
      create(InvoiceInputSchema.field.lines.message!, {
        lineUid: satirKimligi(clientUid, satir.kimlik, sira),
        allocationSequence: sira,
        vatRate: String(satir.kdvOrani),
        exemptionCode: satir.kdvIstisnaKodu.trim(),
        payableAmount: yaz(r.kdvDahil),
        chargeAmount: '0',
        productUid: satir.urunUid,
        barcode: satir.barkod,
        productName: satir.ad,
        quantity: yaz(satir.miktar),
        unit: satir.birim.length > 0 ? satir.birim : 'Adet',
        multiply: '1',
        price: yaz(r.netBirimFiyat),
        vatIncPrice: yaz(satir.fiyat),
        curCode: PARA_KODU_TL,
        exchRate: '1',
        amount: yaz(r.matrah.topla(r.iskontoHaric)),
        discountAmount: yaz(r.iskontoHaric),
        taxExclAmount: yaz(r.matrah),
        taxAmount: yaz(r.kdv),
        taxInclAmount: yaz(r.kdvDahil),
        lineNote: dovizliMuhtelif(satir) ? dovizliMuhtelifNotu(satir) : lotNotu(satir),
        srcInvoiceLineUid: kaynak,
        serialNos: [...satir.seriNolar],
        ...(personel ? { personnelUid: personel } : {}),
        allowanceCharges: kaynak
          ? []
          : liste
            ? [
                create(InvoiceAllowanceChargeInputSchema, {
                  entryMode: 1,
                  percent: yaz(liste.oran),
                  amount: '',
                  reason: LISTE_ISKONTOSU_NEDENI,
                  priceListUid: liste.listeUid,
                  priceListRowUid: liste.satirUid,
                }),
              ]
            : indirimBeyani(
                beyan.satirlar[i].indirimTip,
                beyan.satirlar[i].indirimDeger,
                'Satır indirimi',
                !sepet.iade && satir.indirimKaynak === IndirimKaynak.Kampanya ? satir.kampanyaUid : undefined,
              ),
      }) as InvoiceInput['lines'][number],
    )
  })

  for (const v of sepet.posIptalleri) {
    g.posVoids.push(
      create(InvoiceInputSchema.field.posVoids.message!, {
        productName: v.ad,
        kind: v.tur === PosIptalTuru.Silindi ? 'removed' : 'reduced',
        quantity: yaz(v.miktar),
        amount: ikiHane(yuvarla(v.tutar)),
        occurredAt: timestampFromDate(new Date(v.an)),
        clientUid: v.clientUid,
      }) as InvoiceInput['posVoids'][number],
    )
  }

  for (const o of odemeler) {
    const yontem = sunucuYontemi(o.yontem)
    if (!o.tutar.pozitifMi() || !o.hesapUid || yontem === null) continue
    if (odemeDovizliMi(o)) {
      if (!o.dovizTutari.pozitifMi()) continue
      const kur = etkinKur(o.kur)
      g.payments.push(
        create(InvoiceInputSchema.field.payments.message!, {
          method: yontem,
          payAccountUid: o.hesapUid,
          amount: yaz(o.dovizTutari),
          curCode: o.dovizKodu,
          exchRate: kurMetni(kur),
          amountLocal: yaz(tlKarsiligi(o.dovizTutari, kur)),
          description: o.aciklama,
        }) as InvoiceInput['payments'][number],
      )
      continue
    }
    const tutar = yaz(yuvarla(o.tutar))
    g.payments.push(
      create(InvoiceInputSchema.field.payments.message!, {
        method: yontem,
        payAccountUid: o.hesapUid,
        amount: tutar,
        curCode: PARA_KODU_TL,
        exchRate: '1',
        amountLocal: tutar,
        description: o.aciklama,
      }) as InvoiceInput['payments'][number],
    )
  }
  return g
}
