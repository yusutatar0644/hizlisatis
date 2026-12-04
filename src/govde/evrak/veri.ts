import { kdvOraniTuret } from './kdv-orani'
import { Para } from '@/govde/ortak/para'
import { rpcIstemci } from '@/tel/api/connect'
import { cariKunyesiGetir } from '@/tel/api/cari'
import { VergiServisi } from '@/tel/rpc/ticari/v1/tanim/vergi_pb'
import { invoiceClient, type InvoiceWire } from '@/tel/api/fatura'
import { orderClient, type OrderWire } from '@/tel/api/siparis'
import { paymentClient, type OdemeBelgesi } from '@/tel/api/odeme'
import { faturaParaMetni } from '@/govde/evrak/fatura-metni'
import { listStores } from '@/tel/api/store'
import { listSetler } from '@/tel/api/urun'
import type { EvrakTip } from '@/tel/api/evrak-sablon'
import { EVRAK_TIPLERI, tutarYaziyla } from '@/govde/evrak/tasarim'
import type { EvrakVerisi } from '@/govde/evrak/render'
import { TransType } from '@/govde/ortak/evrak-turu-sabitleri'
import { bosCari, makbuzEvrakVerisi, makbuzRuloVerisi, makbuzTipi, odemeTuruAdi, trTarih as isoTarih, type MakbuzGirdisi, type MakbuzTipi } from '@/govde/evrak/makbuz'
import { EVRAK_RULO_TURU, RuloDesteklenmiyorHatasi, ruloDestekleniyorMu, type RuloEvrakTipi } from '@/govde/evrak/rulo'
import { baskiBilgisiGetir } from '@/tel/api/baski-bilgisi'
import { baskiBilgisiniUygula, bosHesapDurumu } from '@/govde/fis/cizim/rulo-baski-bilgisi'
import type { RuloBelgeVerisi, RuloKalem } from '@/govde/fis/cizim/rulo-belge'
import type { VergiKirilimSatiri } from '@/govde/fis/cizim/fis-sablon'
import { magazaKunyesiGetir } from '@/govde/fis/fis-kaynagi'
import { oranMetni, paraBirimiAdi, paraMetni } from '@/govde/fis/fis-verisi'

/**
 * Evrak verisi toplayıcı — fatura, sipariş ve makbuz kayıtlarını tasarımcının
 * biçimlenmiş alan/kalem sözlüğüne çevirir. Render yalnız yerleştirir.
 */

const nf = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const para = (n: Para, curCode: number) => faturaParaMetni(n, curCode)
const tutar = (n: Para | undefined, curCode: number, birimFiyat = false) => faturaParaMetni(n ?? Para.SIFIR, curCode, birimFiyat).replace(/ [A-Z]+$/, '')
const trTarih = (iso: string) => {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return d && m && y ? `${d}.${m}.${y}` : ''
}

/**
 * Fatura ve siparişin ortak alanları. Sipariş, fatura ödemelerini taşımaz.
 */
type EvrakWire = Omit<Partial<InvoiceWire>, 'lines'> & { lines?: (InvoiceWire['lines'][number] | OrderWire['lines'][number])[] }

export function wireVerisi(
  tip: EvrakTip,
  w: EvrakWire,
  firmaAdi: string,
  setAdlari: Map<string, string> = new Map(),
): EvrakVerisi {
  const belgeAdi = EVRAK_TIPLERI.find((x) => x.tip === tip)?.belgeAdi ?? 'BELGE'
  const adres = [w.invoiceAddress, w.invoiceDistrict, w.invoiceCity].filter(Boolean).join(' ')
  const sevkAdresi = [w.despatchAddress, w.despatchDistrict, w.despatchCity].filter(Boolean).join(' ')
  const curCode = w.curCode ?? 1
  const ayniParaOdemeler = (w.payments ?? []).filter(p => p.curCode === curCode)
  const odenen = Para.topla(ayniParaOdemeler.map(p => p.amount))
  const genel = w.taxIncAmount && !w.taxIncAmount.sifirMi() ? w.taxIncAmount : (w.docAmount ?? Para.SIFIR)

  const alanlar: Record<string, string> = {
    firmaAdi,
    belgeAdi,
    belgeNo: w.docNum || '',
    tarih: trTarih(w.issueDate ?? ''),
    vade: trTarih(w.dueDate ?? ''),
    cariUnvan: w.compName || w.partnerName || '',
    cariVkn: w.taxNumber || '',
    cariVergiDairesi: w.taxOffice || '',
    cariAdres: adres,
    cariTel: w.phone || '',
    cariEposta: w.email || '',
    belgeNotu: w.docNote || '',
    araToplam: para(w.taxExcTotalAmount && !w.taxExcTotalAmount.sifirMi() ? w.taxExcTotalAmount : (w.taxExcAmount ?? Para.SIFIR), curCode),
    iskonto: para(w.discountAmount ?? Para.SIFIR, curCode),
    kdv: para(w.taxAmount ?? Para.SIFIR, curCode),
    genelToplam: para(genel, curCode),
    genelToplamYaziyla: curCode === 1 ? tutarYaziyla(genel) : para(genel, curCode),
    odenen: para(odenen, curCode),
    kalan: ayniParaOdemeler.length === (w.payments ?? []).length ? para(genel.cikar(odenen), curCode) : '',
    plaka: '',
    sofor: '',
    sevkAdresi,
    sayfa: '', // render sayfa numarasını kendisi basar
  }

  // Kalemler — set bileşenleri grup başlığıyla basılır (G48: belge bileşen
  // satırlarıyla kesilir, "tek ürün" görünümü arayüz katmanındadır). Aynı
  // bundleUid'li ardışık satırların önüne set adını taşıyan başlık satırı
  // girer, bileşen adları girintilenir; sıra numarası yalnız gerçek satır sayar.
  const kalemler: Record<string, string>[] = []
  let sira = 0
  let oncekiBundle = ''
  for (const l of w.lines ?? []) {
    const bundle = l.bundleUid || ''
    if (bundle && bundle !== oncekiBundle) {
      const setAdi = setAdlari.get(l.bundleProductUid || '') || 'Set'
      kalemler.push({
        sira: '', kod: '', barkod: '', ad: `${setAdi} (SET)`, miktar: '', birim: '',
        birimFiyat: '', iskonto: '', kdvOran: '', kdvTutar: '', tutar: '', tutarKdvli: '',
      })
    }
    oncekiBundle = bundle
    sira += 1
    kalemler.push({
      sira: String(sira),
      // "Ürün Kodu" alanı kartın kodudur (satırın product_code'u okumada karttan
      // gelir); mfr_code üretici kodudur, buraya yazılırsa Kod sütunu boş kalıyordu.
      kod: l.productCode || '',
      barkod: l.barcode || '',
      // Parametre özeti ("2850 mm") sunucudan gelir, e-belgeyle aynı kural (G41).
      ad: (bundle ? '· ' : '') + (l.productName || '') + (l.paramSummary ? ` — ${l.paramSummary}` : ''),
      miktar: nf.format(l.quantity || 0),
      birim: l.unit || '',
      birimFiyat: tutar(l.price, l.curCode, true),
      iskonto: l.discountAmount.sifirMi() ? '—' : tutar(l.discountAmount, l.curCode),
      kdvOran: l.taxExclAmount.pozitifMi() ? String(kdvOraniTuret(l.taxAmount, l.taxExclAmount)) : '',
      kdvTutar: tutar(l.taxAmount, l.curCode),
      tutar: tutar(l.taxExclAmount, l.curCode),
      tutarKdvli: tutar(l.taxInclAmount, l.curCode),
    })
  }

  return { alanlar, kalemler }
}

/** Fatura/sipariş kaydını türüne göre okur. */
async function evrakWireGetir(tip: EvrakTip, uid: string): Promise<EvrakWire> {
  let item: EvrakWire | undefined
  if (tip === 'invoice') item = (await invoiceClient.getInvoice({ uid })).item as EvrakWire
  else if (tip === 'order') item = (await orderClient.getOrder({ uid })).item as EvrakWire
  else throw new Error('Bu belge türü için ürün satırı bulunmuyor.')
  if (!item) throw new Error('Belge bulunamadı.')
  return item
}

/** Belgeyi türüne göre çekip render verisine çevirir. */
export async function evrakVerisiGetir(tip: EvrakTip, uid: string): Promise<EvrakVerisi> {
  let firmaAdi = 'Firma'
  try {
    firmaAdi = (await listStores())[0]?.storeName || firmaAdi
  } catch {
    /* mağaza okunamazsa varsayılan kalır */
  }
  const item = await evrakWireGetir(tip, uid)
  // Set grubu adları — bileşen satırlarının üstüne basılan başlık için (G48).
  // Ad çözülemezse başlık jenerik "Set" kalır; basım engellenmez.
  const setIds = [...new Set((item.lines ?? []).map((l) => l.bundleProductUid || '').filter(Boolean))]
  const setAdlari = new Map<string, string>()
  if (setIds.length > 0) {
    try {
      for (const s of await listSetler()) if (setIds.includes(s.uid)) setAdlari.set(s.uid, s.name)
    } catch {
      /* ad çözülemedi — jenerik başlık */
    }
  }
  return wireVerisi(tip, item, firmaAdi, setAdlari)
}

/* ---------- Makbuz (kayıtlı tahsilat/ödeme belgesi) ---------- */

/**
 * Kayıtlı tahsilat/ödeme belgesinin makbuz girdisi: firma künyesi gerçek
 * mağazadan, cari künyesi cari kartından, her ödeme satırı ayrı satırdır
 * (karma makbuz); tek yöntemli belge tek satırdır.
 */
/** Makbuz türünün yönünü taşıyan temsilci belge türü (getPayment yönü tür servisinden seçer). */
const MAKBUZ_YON_TURU: Record<MakbuzTipi, number> = {
  collection_receipt: TransType.Payment_CashCollection,
  payment_receipt: TransType.Payment_CashPayment,
}

export async function makbuzGirdisiGetir(uid: string, tip: MakbuzTipi, magazaUid?: string): Promise<MakbuzGirdisi> {
  const p = await paymentClient.getPayment(uid, MAKBUZ_YON_TURU[tip])
  const [firma, cari] = await Promise.all([
    magazaKunyesiGetir(magazaUid),
    cariKunyesiGetir(p.partnerUid, p.partnerName).catch(() => null),
  ])
  return odemeMakbuzGirdisi(p, firma, cari ?? bosCari(p.partnerName))
}

/** Ödeme belgesi → makbuz girdisi (saf; testte de kullanılır). */
export function odemeMakbuzGirdisi(p: OdemeBelgesi, firma: MakbuzGirdisi['firma'], cari: MakbuzGirdisi['cari']): MakbuzGirdisi {
  const satirlar = p.payments?.length
    ? p.payments.map((l) => ({ odemeTuru: odemeTuruAdi(l.transType), aciklama: l.description, vade: '', tutar: l.amount, doviz: paraBirimiAdi(l.curCode) }))
    : [{ odemeTuru: odemeTuruAdi(p.transType), aciklama: p.description, vade: '', tutar: p.amount, doviz: paraBirimiAdi(p.curCode) }]
  return {
    tip: makbuzTipi(p.transType),
    belgeNo: p.docNum,
    tarih: isoTarih(p.issueDate),
    saat: '',
    aciklama: p.description,
    duzenleyen: '',
    firma,
    cari: { ...cari, unvan: cari.unvan || p.partnerName },
    satirlar,
    toplam: p.amount,
    paraBirimi: paraBirimiAdi(p.curCode),
  }
}

/** Tahsilat ve ödeme makbuzunu A4 tasarım sözlüğüne aktarır (her ödeme satırı ayrı kalem). */
export async function makbuzVerisiGetir(uid: string, tip: MakbuzTipi, magazaUid?: string): Promise<EvrakVerisi> {
  return makbuzEvrakVerisi({ ...(await makbuzGirdisiGetir(uid, tip, magazaUid)), tip })
}

/** Ödeme belgesinin A4 makbuz verisi (yalnız firma adı bilinirken; cari künyesi unvandan ibaret). */
export function makbuzVerisi(p: OdemeBelgesi, firmaAdi: string, tip: MakbuzTipi): EvrakVerisi {
  const firma = { ad: firmaAdi, vergiNo: '', vergiDairesi: '', telefon: '', gsm: '', email: '', adres: '', ilIlce: '' }
  return makbuzEvrakVerisi({ ...odemeMakbuzGirdisi(p, firma, bosCari(p.partnerName)), tip })
}

/* ---------- Rulo belge verisi ---------- */

/** Vergi kırılımının adları: KDV dışı vergiler G63 katalog adıyla (okunamazsa kodla). */
async function vergiAdlari(): Promise<Map<string, string>> {
  try {
    const y = await rpcIstemci(VergiServisi).listele({})
    return new Map(y.taxes.map((t) => [t.code, t.name]))
  } catch {
    return new Map()
  }
}

/** Belgenin vergi damgalarından kırılım: her vergi/oran bir satır, tutar sunucudan (G5). */
export function vergiKirilimi(ozet: readonly { tur: number; kod: string; oran: string; tutar: Para }[], adlar: ReadonlyMap<string, string>): VergiKirilimSatiri[] {
  return ozet.map((v) => ({
    ad: v.tur === 1 ? 'KDV' : v.tur === 3 ? 'KDV Tevkifatı' : adlar.get(v.kod) || v.kod,
    oran: oranMetni(v.oran),
    tutar: paraMetni(v.tutar),
  }))
}

const adetBicim = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3, useGrouping: false })

/** Evrak kaydı → rulo belge verisi (saf). İskonto sıfırken boştur (satır `bosIseGizle` ile gizlenir). */
export function evrakRuloVerisi(tip: RuloEvrakTipi, w: EvrakWire, magaza: RuloBelgeVerisi['magaza'], vergiAdi: ReadonlyMap<string, string>): RuloBelgeVerisi {
  const genel = w.taxIncAmount && !w.taxIncAmount.sifirMi() ? w.taxIncAmount : (w.docAmount ?? Para.SIFIR)
  const ara = w.taxExcTotalAmount && !w.taxExcTotalAmount.sifirMi() ? w.taxExcTotalAmount : (w.taxExcAmount ?? Para.SIFIR)
  const iskonto = w.discountAmount ?? Para.SIFIR
  const kalemler: RuloKalem[] = (w.lines ?? []).map((l) => ({
    urunKodu: l.productCode || '', // kart kodu; mfr_code üretici kodudur (Kod sütunu bulgusu)
    urunAdi: (l.productName || '') + (l.paramSummary ? ` — ${l.paramSummary}` : ''),
    barkod: l.barcode || '',
    adet: adetBicim.format(l.quantity || 0),
    birim: l.unit || '',
    birimFiyat: paraMetni(l.price ?? Para.SIFIR),
    satirIskonto: l.discountAmount && !l.discountAmount.sifirMi() ? paraMetni(l.discountAmount.mutlak()) : '',
    kdvOrani: (l as { vatRate?: string }).vatRate ? `%${oranMetni((l as { vatRate?: string }).vatRate)}` : l.taxExclAmount.pozitifMi() ? `%${kdvOraniTuret(l.taxAmount, l.taxExclAmount)}` : '',
    kdvTutari: paraMetni(l.taxAmount),
    satirToplam: paraMetni(l.taxInclAmount),
  }))
  return {
    tur: EVRAK_RULO_TURU[tip],
    magaza,
    belge: {
      belgeAdi: EVRAK_TIPLERI.find((x) => x.tip === tip)?.belgeAdi ?? 'BELGE',
      belgeNo: w.docNum || '',
      tarih: isoTarih(w.issueDate ?? ''),
      saat: (w.issueTime ?? '').slice(0, 5),
      vade: isoTarih(w.dueDate ?? ''),
      belgeNotu: w.docNote || '',
      duzenleyen: '',
      paraBirimi: paraBirimiAdi(w.curCode),
      araToplam: paraMetni(ara),
      iskontoToplam: iskonto.sifirMi() ? '' : paraMetni(iskonto.mutlak()),
      netToplam: w.taxExcAmount ? paraMetni(w.taxExcAmount) : '',
      kdvToplam: paraMetni(w.taxAmount ?? Para.SIFIR),
      toplam: paraMetni(genel),
      // Sunucunun baskı bilgisinden (ruloVerisiGetir → baskiBilgisiniUygula); okunamazsa boş.
      odemeTipi: '',
      satisci: '',
      toplamMiktar: '',
      kalanTutar: '',
      paylasimBaglantisi: '',
    },
    cari: {
      unvan: w.compName || w.partnerName || '',
      kod: w.partnerCode || '',
      vkn: w.taxNumber || '',
      vergiDairesi: w.taxOffice || '',
      adres: [w.invoiceAddress, w.invoiceDistrict, w.invoiceCity].filter(Boolean).join(' '),
      tel: w.phone || '',
      eposta: w.email || '',
    },
    odemeSatirlari: [],
    kalemler,
    vergiKirilimi: vergiKirilimi(w.vergiOzeti ?? [], vergiAdi),
    hesap: bosHesapDurumu(),
    odemeDokumu: [],
  }
}

/**
 * Belgeyi türüne göre okuyup rulo belge verisine çevirir (makbuz türleri
 * ödeme kaydından). Bakiye, ödeme tipi/dökümü, kalan, satışçı, toplam miktar
 * ve paylaşım bağlantısı sunucunun baskı bilgisinden gelir (istemci
 * hesaplamaz — G5/G41); alınamazsa o alanlar boş kalır, baskı sürer.
 */
export async function ruloVerisiGetir(tip: EvrakTip, uid: string, magazaUid?: string): Promise<RuloBelgeVerisi> {
  if (!ruloDestekleniyorMu(tip)) throw new RuloDesteklenmiyorHatasi()
  if (tip === 'collection_receipt' || tip === 'payment_receipt') {
    const [g, bilgi] = await Promise.all([makbuzGirdisiGetir(uid, tip, magazaUid), baskiBilgisiGetir(tip, uid)])
    return baskiBilgisiniUygula(makbuzRuloVerisi({ ...g, tip }), bilgi, paraBirimiAdi)
  }
  const [w, magaza, adlar, bilgi] = await Promise.all([evrakWireGetir(tip, uid), magazaKunyesiGetir(magazaUid), vergiAdlari(), baskiBilgisiGetir(tip, uid)])
  return baskiBilgisiniUygula(evrakRuloVerisi(tip, w, magaza, adlar), bilgi, paraBirimiAdi)
}
