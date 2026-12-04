// KASA / BANKA KARTI — gövde (Hızlı Satış `HesapKarti` karşılığı). Kart, sunucunun tam kaydından kurulur;
// güncelleme TAM DEĞİŞTİRMEDİR: formda olmayan alanlar (para birimi, üst hesap, listede görünme, veri demeti)
// okunan kayıttan aynen geri gider (Y4/H4 ilkesi). Banka hesap numarası kartın `data` demetindedir (`hesapNo`);
// demetin öteki anahtarları korunur.
import type { MessageInitShape } from '@bufbuild/protobuf'
import type { AccountInputSchema } from '@/tel/rpc/ticari/v1/finans/ortak_finans_pb'

export type HesapTuru = 'kasa' | 'banka'

/** Kartın sunucu tipi: kasa 1, banka 2 (`cardType`). */
export const HESAP_KART_TIPI: Record<HesapTuru, number> = { kasa: 1, banka: 2 }

/** Kod sayacının türü (kasa ve banka kartı ortak). */
export const HESAP_SAYAC_TURU = 2

/** Sunucudan okunan tam kayıt (tel eşleyicisinin görünüm modeli). */
export interface OkunanHesapKaydi {
  uid: string
  aktif: boolean
  kod: string
  ad: string
  aciklama: string
  paraKodu: number
  ustUid: string | null
  grup: string
  iban: string
  listedeGoster: boolean
  veriDemeti: string
  ortak: boolean
}

export interface HesapKarti {
  uid: string
  kod: string
  ad: string
  grup: string
  aciklama: string
  aktif: boolean
  /** Banka: hesap no (`data.hesapNo`). */
  hesapNo: string
  iban: string
  /** Banka: ortak hesap (bütün mağazalar). */
  ortak: boolean
  /** Okunan kayıt; yeni kartta null. */
  kayit: OkunanHesapKaydi | null
}

export function yeniHesapKarti(): HesapKarti {
  return { uid: '', kod: '', ad: '', grup: '', aciklama: '', aktif: true, hesapNo: '', iban: '', ortak: false, kayit: null }
}

/** Veri demetini düz nesne olarak okur; bozuk/boş JSON boş demettir. */
export function veriDemetiOku(ham: string | null | undefined): Record<string, unknown> {
  if (!ham || ham.trim().length === 0) return {}
  try {
    const o: unknown = JSON.parse(ham)
    return o !== null && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function hesapNoOku(veriDemeti: string | null | undefined): string {
  const v = veriDemetiOku(veriDemeti).hesapNo
  return typeof v === 'string' ? v : ''
}

export function hesapKartiCoz(k: OkunanHesapKaydi): HesapKarti {
  return {
    uid: k.uid,
    kod: k.kod,
    ad: k.ad,
    grup: k.grup,
    aciklama: k.aciklama,
    aktif: k.aktif,
    hesapNo: hesapNoOku(k.veriDemeti),
    iban: k.iban,
    ortak: k.ortak,
    kayit: k,
  }
}

/** Eksik zorunlu alan: 'kod' | 'ad' | null. */
export function hesapKartiEksik(k: HesapKarti): 'kod' | 'ad' | null {
  if (k.kod.trim().length === 0) return 'kod'
  if (k.ad.trim().length === 0) return 'ad'
  return null
}

export type HesapGirdisi = MessageInitShape<typeof AccountInputSchema>

/** Tel girdisi (`AccountInput`). */
export function hesapKartiGirdisi(k: HesapKarti, tur: HesapTuru): HesapGirdisi {
  const r = k.kayit
  const g: HesapGirdisi = {
    status: k.aktif,
    code: k.kod.trim(),
    name: k.ad.trim(),
    description: k.aciklama.trim(),
    curCode: r ? r.paraKodu : 1,
    parentUid: r?.ustUid ?? '',
    groupName: k.grup.trim(),
    iban: k.iban.replace(/ /g, '').trim(),
    showOnList: r ? r.listedeGoster : true,
    dataJson: r?.veriDemeti ?? '',
    // Kasa daima mağazanındır (G71); ortaklık yalnız bankada formdan gider.
    shared: false,
  }
  if (tur === 'banka') {
    const demet = veriDemetiOku(r?.veriDemeti)
    demet.hesapNo = k.hesapNo.trim()
    g.dataJson = JSON.stringify(demet)
    g.shared = k.ortak
  }
  return g
}
