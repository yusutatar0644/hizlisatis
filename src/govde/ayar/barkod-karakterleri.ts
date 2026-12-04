// Ekspres satış karakterleri (BarkodKarakterleri): firma demetinin `posBarkodKarakterleri`
// kümesi. Web ile aynı camelCase şekil; satış ekranı barkod çözümü onu okur
// (`@/govde/satis/barkod-cozumleyici`). Yazım demeti HARMANLAR (Y4/H4): kök küme değiştirilmez,
// yalnız altı bilinen anahtar güncellenir; web'in yazdığı, ekranın tanımadığı anahtarlar kalır.
// DOM ve Electron bilmez (Y3).
import { VARSAYILAN_EKSPRES, type EkspresKarakter, type EkspresKarakterleri } from '@/govde/satis/barkod-cozumleyici'
import { bayrak, bolum, bul, metin, type DemetKok } from './demet'
import { AyarHatasi } from './hata'

export const BARKOD_KARAKTERLERI_KOKU = 'posBarkodKarakterleri'

/** Ekranda ve yazımda geçen altı karakter, ekrandaki sıra ile. */
export const EKSPRES_ADLARI = ['carpim', 'musteriCagir', 'urunKoduCagir', 'askiyaAl', 'askidanCagir', 'fisCagir'] as const
export type EkspresAdi = (typeof EKSPRES_ADLARI)[number]

function nesneMi(v: unknown): v is DemetKok {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

/** Demetten okur; eksik küme ya da karakter varsayılana düşer (kasa ayar yüzünden açılmamazlık etmez). */
export function barkodKarakterleriOku(kok: DemetKok): EkspresKarakterleri {
  const k = nesneMi(kok[BARKOD_KARAKTERLERI_KOKU]) ? (kok[BARKOD_KARAKTERLERI_KOKU] as DemetKok) : {}
  const al = (ad: EkspresAdi): EkspresKarakter => {
    const v = VARSAYILAN_EKSPRES[ad]
    const e = bul(k, ad)
    return nesneMi(e) ? { karakter: metin(e, 'karakter', v.karakter), aktif: bayrak(e, 'aktif', v.aktif) } : v
  }
  return {
    carpim: al('carpim'),
    musteriCagir: al('musteriCagir'),
    urunKoduCagir: al('urunKoduCagir'),
    askiyaAl: al('askiyaAl'),
    askidanCagir: al('askidanCagir'),
    fisCagir: al('fisCagir'),
  }
}

/**
 * Denetler ve demete yazar. Her karakter tek karakterdir; iki işe aynı karakter verilemez
 * (pasif olanlar da sayılır: sonradan açılınca çakışırdı).
 */
export function barkodKarakterleriYaz(kok: DemetKok, ayar: EkspresKarakterleri): void {
  for (const ad of EKSPRES_ADLARI) {
    if (ayar[ad].karakter.trim().length !== 1) throw new AyarHatasi(`${ad}: tek karakter olmalı.`)
  }
  const hepsi = EKSPRES_ADLARI.map((ad) => ayar[ad].karakter.trim())
  if (new Set(hepsi).size !== hepsi.length) throw new AyarHatasi('Aynı karakter iki işe verilemez.')
  const k = bolum(kok, BARKOD_KARAKTERLERI_KOKU)
  for (const ad of EKSPRES_ADLARI) {
    delete k[ad]
    k[ad] = { karakter: ayar[ad].karakter.trim(), aktif: ayar[ad].aktif }
  }
}
