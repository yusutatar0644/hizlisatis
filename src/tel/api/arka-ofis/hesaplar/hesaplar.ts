// KASALAR / BANKALAR UÇLARI — Connect teli ve görünüm modeli eşleyicileri (Hızlı Satış `SunucuIslemleri`
// hesap, defter, dekont, virman ve sayaç uçları). Kasa `finans.KasaServisi`, banka `finans.BankaServisi`;
// bakiyeler `rapor.BakiyeRaporuServisi/HesapBakiye`, defter `rapor.HareketRaporuServisi/HesapEkstre`.
import { timestampDate } from '@bufbuild/protobuf/wkt'
import { Para } from '@/govde/ortak/para'
import type { HesapGirdisi, HesapTuru, OkunanHesapKaydi } from '@/govde/arka-ofis/hesaplar/hesap-karti'
import { HESAP_KART_TIPI, HESAP_SAYAC_TURU, hesapNoOku } from '@/govde/arka-ofis/hesaplar/hesap-karti'
import { DEVIR_ACIKLAMASI, hareketSilmeTuru, type DefterToplami, type HesapDefteri } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import type { DekontGuncellemeIstegi, DekontIstegi, KurTanimi, OkunanDekont, VirmanIstegi, VirmanOnizlemesi } from '@/govde/arka-ofis/hesaplar/hesap-hareketi'
import type { EkstreSatiri, HesapSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import { rpcIstemci } from '@/tel/api/connect'
import { DOVIZ_KATALOG, dovizAdFromKod } from '@/tel/api/doviz'
import { faturaIstemcisi, irsaliyeIstemcisi, siparisIstemcisi, teklifIstemcisi } from '@/tel/api/evrak-servisleri'
import { KasaServisi } from '@/tel/rpc/ticari/v1/finans/kasa_pb'
import { BankaServisi } from '@/tel/rpc/ticari/v1/finans/banka_pb'
import { DekontServisi, type Voucher } from '@/tel/rpc/ticari/v1/finans/dekont_pb'
import { VirmanServisi } from '@/tel/rpc/ticari/v1/finans/virman_pb'
import { TahsilatServisi } from '@/tel/rpc/ticari/v1/finans/tahsilat_pb'
import { OdemeServisi } from '@/tel/rpc/ticari/v1/finans/odeme_pb'
import { AlacakDekontuServisi } from '@/tel/rpc/ticari/v1/finans/alacak_dekontu_pb'
import { BorcDekontuServisi } from '@/tel/rpc/ticari/v1/finans/borc_dekontu_pb'
import { AvansServisi } from '@/tel/rpc/ticari/v1/finans/avans_pb'
import { HakedisServisi } from '@/tel/rpc/ticari/v1/finans/hakedis_pb'
import type { AccountListItem } from '@/tel/rpc/ticari/v1/finans/ortak_finans_pb'
import { BakiyeRaporuServisi } from '@/tel/rpc/ticari/v1/rapor/bakiye_raporu_pb'
import { HareketRaporuServisi } from '@/tel/rpc/ticari/v1/rapor/hareket_raporu_pb'
import type { MovementReportStatementCurrencyTotal, MovementReportStatementEntry } from '@/tel/rpc/ticari/v1/rapor/hareket_raporu_pb'
import { SayacServisi } from '@/tel/rpc/ticari/v1/tanim/sayac_pb'
import { DovizKuruServisi } from '@/tel/rpc/ticari/v1/tanim/doviz_kuru_pb'

/** Sorgu anahtarları (G33): kök `ao-hesaplar`. */
export const qk = {
  kok: ['ao-hesaplar'] as const,
  liste: (tur: HesapTuru) => [...qk.kok, 'liste', tur] as const,
  hepsi: () => [...qk.kok, 'hepsi'] as const,
  defter: (uid: string, bas: string, bit: string) => [...qk.kok, 'defter', uid, bas, bit] as const,
  sayaclar: () => [...qk.kok, 'sayaclar'] as const,
  /** Virman önizlemesi: isteğin içeriğiyle (yazma anahtarı hariç). */
  onizleme: (anahtar: string) => [...qk.kok, 'onizleme', anahtar] as const,
  kurlar: () => [...qk.kok, 'kurlar'] as const,
}

/** Liste satırı: ortak `HesapSatiri` + bu ailenin ek alanları. */
export interface HesapListeSatiri extends HesapSatiri {
  hesapNo: string
  /** Para adı ("TL", "USD"). */
  doviz: string
  /** Banka: ortak hesap (bütün mağazalar). */
  ortak: boolean
}

const kasaMi = (tur: HesapTuru) => tur === 'kasa'

async function hamListe(tur: HesapTuru): Promise<AccountListItem[]> {
  return kasaMi(tur) ? (await rpcIstemci(KasaServisi).listele({})).accounts : (await rpcIstemci(BankaServisi).listele({})).accounts
}

/** Bakiyeler (uid → bakiye); okunamazsa null — yokluk sıfır değildir (G32). */
export async function hesapBakiyeleri(tur: HesapTuru): Promise<Map<string, Para> | null> {
  try {
    const y = await rpcIstemci(BakiyeRaporuServisi).hesapBakiye({ cardType: HESAP_KART_TIPI[tur] })
    return new Map(y.accounts.map(a => [a.uid, Para.oku(a.balance)]))
  } catch {
    return null
  }
}

function satirCoz(p: AccountListItem, bakiyeler: Map<string, Para> | null): HesapListeSatiri {
  return {
    uid: p.uid,
    kod: p.code,
    ad: p.name,
    grup: p.groupName,
    aciklama: p.description,
    aktif: p.status,
    paraKodu: p.curCode,
    bakiye: bakiyeler?.get(p.uid) ?? null,
    iban: p.iban,
    hesapNo: hesapNoOku(p.dataJson),
    doviz: dovizAdFromKod(p.curCode),
    ortak: p.shared,
  }
}

/** Kasa ya da banka listesi, bakiyeleriyle. */
export async function hesaplariListele(tur: HesapTuru): Promise<HesapListeSatiri[]> {
  const [liste, bakiyeler] = await Promise.all([hamListe(tur), hesapBakiyeleri(tur)])
  return liste.map(p => satirCoz(p, bakiyeler))
}

/** Virman hedefleri için bütün hesaplar (kasa ve banka). */
export interface HesapOzeti {
  uid: string
  ad: string
  tur: HesapTuru
  paraKodu: number
  aktif: boolean
}

export async function tumHesaplar(): Promise<HesapOzeti[]> {
  const [kasalar, bankalar] = await Promise.all([hamListe('kasa'), hamListe('banka')])
  const oz = (tur: HesapTuru) => (p: AccountListItem): HesapOzeti => ({ uid: p.uid, ad: p.name, tur, paraKodu: p.curCode, aktif: p.status })
  return [...kasalar.map(oz('kasa')), ...bankalar.map(oz('banka'))]
}

/** Kartın tam kaydı (sunucu listesinden); bulunamazsa null. */
export async function hesapKaydiGetir(tur: HesapTuru, uid: string): Promise<OkunanHesapKaydi | null> {
  const p = (await hamListe(tur)).find(h => h.uid === uid)
  if (!p) return null
  return {
    uid: p.uid,
    aktif: p.status,
    kod: p.code,
    ad: p.name,
    aciklama: p.description,
    paraKodu: p.curCode,
    ustUid: p.parentUid ?? null,
    grup: p.groupName,
    iban: p.iban,
    listedeGoster: p.showOnList,
    veriDemeti: p.dataJson,
    ortak: p.shared,
  }
}

/** Kartı yazar: uid boşsa oluşturur, doluysa günceller. */
export async function hesapKaydet(tur: HesapTuru, uid: string, girdi: HesapGirdisi): Promise<void> {
  if (kasaMi(tur)) {
    if (uid.length === 0) await rpcIstemci(KasaServisi).olustur({ input: girdi })
    else await rpcIstemci(KasaServisi).guncelle({ uid, input: girdi })
  } else if (uid.length === 0) await rpcIstemci(BankaServisi).olustur({ input: girdi })
  else await rpcIstemci(BankaServisi).guncelle({ uid, input: girdi })
}

export async function hesapSil(tur: HesapTuru, uid: string): Promise<void> {
  if (kasaMi(tur)) await rpcIstemci(KasaServisi).sil({ uid })
  else await rpcIstemci(BankaServisi).sil({ uid })
}

// ── Defter ────────────────────────────────────────────────────────────

function ekstreSatiri(e: MovementReportStatementEntry, t: MovementReportStatementCurrencyTotal): EkstreSatiri {
  return {
    tarih: e.movementDate ? timestampDate(e.movementDate).toISOString() : null,
    belgeNo: e.docNum,
    aciklama: e.description ?? e.partnerName ?? '',
    borc: Para.oku(e.debit),
    alacak: Para.oku(e.credit),
    bakiye: Para.oku(e.runningBalance),
    tur: e.transType,
    // Belgenin kimliği trans_uid'dir (bordro detayında üst belge); source_trans_uid yalnız boş gelirse.
    transUid: e.transUid.length > 0 ? e.transUid : e.sourceTransUid,
    belgeRevizyonu: e.documentRevision,
    paraKodu: t.currencyCode,
    kucukBirim: t.minorUnits,
    movementUid: e.movementUid,
    manuelKapamaBekliyor: e.manualMatchPending,
    grupUid: e.transGroupUid,
    unvan: e.partnerName ?? '',
    hamAciklama: e.description ?? '',
  }
}

function toplamCoz(t: MovementReportStatementCurrencyTotal): DefterToplami {
  return {
    paraKodu: t.curCode,
    dovizKodu: t.currencyCode,
    kucukBirim: t.minorUnits,
    devir: Para.oku(t.openingBalance),
    borc: Para.oku(t.debit),
    alacak: Para.oku(t.credit),
    kapanis: Para.oku(t.closingBalance),
  }
}

/**
 * Hesabın bir dönemi: satırlar (devir sıfır değilse başa bilgi satırı) ve sunucu toplamları. Hesap tek
 * dövizlidir; sunucu tek para toplamı döndürmezse defter kurulmaz.
 */
export async function hesapDefteri(hesapUid: string, baslangic: string, bitis: string): Promise<HesapDefteri> {
  const y = await rpcIstemci(HareketRaporuServisi).hesapEkstre({ payAccountUid: hesapUid, fromDate: baslangic, toDate: bitis })
  if (y.totals.length !== 1) throw new Error('Ekstre tek para biriminde hazırlanmalıdır.')
  const t = y.totals[0]
  if (!t.currencyCode.trim() || t.minorUnits < 0 || t.minorUnits > 8) throw new Error('Ekstre para bilgisi eksik veya geçersiz.')
  const satirlar = y.entries.map(e => ekstreSatiri(e, t))
  const devir = Para.oku(t.openingBalance)
  if (!devir.sifirMi()) {
    satirlar.unshift({
      tarih: `${baslangic}T00:00:00`,
      belgeNo: '',
      aciklama: DEVIR_ACIKLAMASI,
      borc: Para.SIFIR,
      alacak: Para.SIFIR,
      bakiye: devir,
      tur: 0,
      transUid: '',
      belgeRevizyonu: 0n,
      paraKodu: t.currencyCode,
      kucukBirim: t.minorUnits,
      movementUid: '',
      manuelKapamaBekliyor: false,
      grupUid: '',
      unvan: '',
      hamAciklama: null,
    })
  }
  return { satirlar, toplamlar: y.totals.map(toplamCoz) }
}

const ODEME_SERVISLERI = new Map<number, unknown>([
  [1047, TahsilatServisi],
  [1048, TahsilatServisi],
  [1052, TahsilatServisi],
  [2001, TahsilatServisi],
  [1049, OdemeServisi],
  [1050, OdemeServisi],
  [1051, OdemeServisi],
  [2002, OdemeServisi],
  [1053, AlacakDekontuServisi],
  [1054, BorcDekontuServisi],
  [1055, AvansServisi],
  [1056, AvansServisi],
  [1057, HakedisServisi],
])

/** Ekstre satırının belgesini kendi silme ucuna yönlendirir (onay, e-belge, kapanış denetimi sunucuda). */
export async function hareketBelgesiSil(s: EkstreSatiri): Promise<void> {
  const tur = hareketSilmeTuru(s.tur, s.transUid)
  const uid = s.transUid
  switch (tur) {
    case 'fatura':
      await faturaIstemcisi(s.tur).sil({ uid, revision: s.belgeRevizyonu })
      return
    case 'irsaliye':
      await irsaliyeIstemcisi(s.tur).sil({ uid })
      return
    case 'siparis':
      // 1002/1004 iptal türleri türeyendir: sipariş ailesinin ana türünün servisinden silinir.
      await siparisIstemcisi(s.tur === 1002 ? 1001 : s.tur === 1004 ? 1003 : s.tur).sil({ uid })
      return
    case 'teklif':
      await teklifIstemcisi(s.tur).sil({ uid })
      return
    case 'odeme': {
      const servis = ODEME_SERVISLERI.get(s.tur)
      if (!servis) throw new Error(`Bu ödeme belge türünün servisi tanımlı değil (tür ${s.tur}).`)
      await rpcIstemci(servis as typeof TahsilatServisi).sil({ uid, documentRevision: s.belgeRevizyonu })
      return
    }
    case 'dekont':
      await rpcIstemci(DekontServisi).sil({ transUid: uid, documentRevision: s.belgeRevizyonu })
      return
  }
  throw new Error('Bu hareket ekstreden silinemez — belgeyi kendi ekranından silin.')
}

// ── Dekont ve virman ──────────────────────────────────────────────────

/** Okunan dekontun düzeltmede gereken alanları (görünüm modeli). */
export function okunanDekont(v: Voucher): OkunanDekont {
  return {
    transUid: v.transUid,
    docNum: v.docNum,
    entry: v.entry,
    curCode: v.curCode,
    exchRate: v.exchRate,
    documentRevision: v.documentRevision,
    tags: v.tags.map(e => ({ slot: e.slot, valueUid: e.valueUid })),
  }
}

export async function dekontGetir(transUid: string): Promise<Voucher> {
  const v = (await rpcIstemci(DekontServisi).getir({ transUid })).voucher
  if (!v) throw new Error('Dekont okunamadı.')
  return v
}

/** Carisiz kasa/banka dekontu keser; belge numarasını döner. Fişi sunucu keser (G4). */
export async function dekontOlustur(istek: DekontIstegi): Promise<string> {
  return (await rpcIstemci(DekontServisi).olustur(istek)).docNum
}

export async function dekontGuncelle(istek: DekontGuncellemeIstegi): Promise<string> {
  const v = (await rpcIstemci(DekontServisi).guncelle(istek)).voucher
  return v?.docNum ?? String(istek.docNum ?? '')
}

export async function virmanOlustur(istek: VirmanIstegi): Promise<string> {
  return (await rpcIstemci(VirmanServisi).olustur(istek)).docNum
}

/** Virmanın iki bacağını KAYDETMEDEN hesaplar; istemci çevirmez (G2/G5). */
export async function virmanHesapla(istek: VirmanIstegi): Promise<VirmanOnizlemesi> {
  // Önizleme isteği yazma isteğiyle aynı alanları taşır; tip adı farklı olduğu için alanlar tek tek aktarılır.
  const y = await rpcIstemci(VirmanServisi).hesapla({
    fromPayAccountUid: istek.fromPayAccountUid,
    toPayAccountUid: istek.toPayAccountUid,
    issueDate: istek.issueDate,
    docNum: istek.docNum,
    amount: istek.amount,
    curCode: istek.curCode,
    description: istek.description,
    tags: istek.tags,
    exchRates: istek.exchRates,
  })
  return {
    cikan: { tutar: Para.oku(y.outAmount), para: y.outCurCode, kur: Para.sayidan(y.outExchRate) },
    giren: { tutar: Para.oku(y.inAmount), para: y.inCurCode, kur: Para.sayidan(y.inExchRate) },
    tlKarsiligi: Para.oku(y.amountLocal),
  }
}

// ── Sayaç, kur ve para kataloğu ───────────────────────────────────────

export interface HesapSayaci {
  uid: string
  /** Boş = öneksiz. */
  onek: string
}

/** Hesap kartı kod sayaçları: türü 2 olan aktif sayaçlar. */
export async function hesapSayaclari(): Promise<HesapSayaci[]> {
  const y = await rpcIstemci(SayacServisi).listele({})
  return y.counters.filter(c => c.counterType === HESAP_SAYAC_TURU && c.active).map(c => ({ uid: c.uid, onek: c.prefix ?? '' }))
}

/** Sayaçtan bir kod tüketir. */
export async function sayacUret(uid: string): Promise<string> {
  return (await rpcIstemci(SayacServisi).uret({ uid, counterType: HESAP_SAYAC_TURU })).value
}

/** Firmanın Döviz Kurları tanımı (yalnız sıfırdan büyük kurlar). */
export async function kurTanimi(): Promise<KurTanimi> {
  const y = await rpcIstemci(DovizKuruServisi).listele({})
  const sonuc = new Map<number, { alis: Para | null; satis: Para | null }>()
  const oku = (m: string) => {
    try {
      const p = Para.oku(m)
      return p.pozitifMi() ? p : null
    } catch {
      return null
    }
  }
  for (const r of y.rates) sonuc.set(r.curCode, { alis: oku(r.purchaseRate), satis: oku(r.saleRate) })
  return sonuc
}

/** Para adı ("TL", "USD"). */
export const paraAdi = (kod: number) => dovizAdFromKod(kod <= 0 ? 1 : kod)

/** Paranın küçük birim hanesi (JPY 0, KWD 3, öteki 2). */
export const paraHanesi = (kod: number) => DOVIZ_KATALOG.find(d => d.id === (kod <= 0 ? 1 : kod))?.minorUnits ?? 2
