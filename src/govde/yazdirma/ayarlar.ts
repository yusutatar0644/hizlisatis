// Yazdırma ayarlarının yerel depodan okunması. Fiş yazıcısı profili ve cihaz
// ayarları `cihaz.` önekiyle, Kasa Ayarları'ndaki fiş alanları Hızlı Satış
// `KasaAyarlari` özellik adlarıyla (önek yok) durur (Y4). Okuma tek kapıdadır;
// yazma yeri Yazıcı/Terazi Ayarları pencereleridir.
import { CIHAZ_ONEKI, cihazAyarlariOku, type CihazAyarlari } from '@/govde/donanim/donanim'
import type { HizliPosKoprusu } from '@/kopru-tipi'
import { FIS_PROFIL_ANAHTARI, KASA_YAZICI_VARSAYILANI, profilOku, type KasaYaziciAyari, type YaziciProfili } from './profil'

/** Kasa Ayarları'nın yazdırmayla ilgili alanlarının depo anahtarları (Hızlı Satış `KasaAyarlari` adları). */
export const KASA_ANAHTARLARI = {
  fisYazicisi: 'FisYazicisi',
  fisYaziciAdresi: 'FisYaziciAdresi',
  fisYaziciPort: 'FisYaziciPort',
  fisGenislikMm: 'FisGenislikMm',
  fisOtomatikBas: 'FisOtomatikBas',
  askiFisiYazdir: 'AskiFisiYazdir',
} as const

export interface YazdirmaKasaAyarlari extends KasaYaziciAyari {
  /** Satış tamamlanınca bilgi fişi kendiliğinden basılsın mı (varsayılan açık). */
  fisOtomatikBas: boolean
  /** Askıya alırken "askı fişi yazdır" kutusunun ön değeri. */
  askiFisiYazdir: boolean
}

export const KASA_VARSAYILANI: Readonly<YazdirmaKasaAyarlari> = Object.freeze({
  ...KASA_YAZICI_VARSAYILANI,
  fisOtomatikBas: true,
  askiFisiYazdir: false,
})

/** Hızlı Satış'ın `Convert.ToString(bool)` yazımı ("True"/"False") ve 1/0 okunur. */
function mantiksal(v: string | null | undefined, varsayilan: boolean): boolean {
  if (v === null || v === undefined) return varsayilan
  const s = v.trim().toLowerCase()
  if (s === 'true' || s === '1') return true
  if (s === 'false' || s === '0') return false
  return varsayilan
}

function tamSayi(v: string | null | undefined, varsayilan: number): number {
  return v !== null && v !== undefined && /^\d+$/.test(v.trim()) ? Number(v.trim()) : varsayilan
}

/** Anahtar→değer kayıtlarından kasa ayarlarını kurar; eksik/bozuk değer varsayılana düşer. */
export function kasaAyarlariOku(kayitlar: Readonly<Record<string, string | null | undefined>>): YazdirmaKasaAyarlari {
  const k = KASA_ANAHTARLARI
  const genislik = tamSayi(kayitlar[k.fisGenislikMm], KASA_VARSAYILANI.fisGenislikMm)
  const port = tamSayi(kayitlar[k.fisYaziciPort], KASA_VARSAYILANI.fisYaziciPort)
  return {
    fisYazicisi: (kayitlar[k.fisYazicisi] ?? '').trim(),
    fisYaziciAdresi: (kayitlar[k.fisYaziciAdresi] ?? '').trim(),
    fisYaziciPort: port >= 1 && port <= 65535 ? port : KASA_VARSAYILANI.fisYaziciPort,
    fisGenislikMm: genislik <= 58 ? 58 : 80,
    fisOtomatikBas: mantiksal(kayitlar[k.fisOtomatikBas], KASA_VARSAYILANI.fisOtomatikBas),
    askiFisiYazdir: mantiksal(kayitlar[k.askiFisiYazdir], KASA_VARSAYILANI.askiFisiYazdir),
  }
}

/** Yazdırma hizmetinin ayar kaynağı (testte sahtesi verilir). */
export interface AyarKaynagi {
  profil(): Promise<YaziciProfili>
  kasa(): Promise<YazdirmaKasaAyarlari>
  cihaz(): Promise<CihazAyarlari>
  /** Seri çekmece portu açıkça kaydedilmiş mi (kayıt yoksa çekmece fiş yazıcısından açılır). */
  cekmeceSeriKayitli(): Promise<boolean>
}

export type DepoYuzeyi = Pick<HizliPosKoprusu['depo'], 'ayarOku' | 'ayarlar'>

/** Köprünün yerel deposundan okuyan ayar kaynağı. */
export function depodanAyarKaynagi(depo: DepoYuzeyi): AyarKaynagi {
  return {
    async profil() {
      return profilOku(await depo.ayarOku(CIHAZ_ONEKI + FIS_PROFIL_ANAHTARI))
    },
    async kasa() {
      const anahtarlar = Object.values(KASA_ANAHTARLARI)
      const degerler = await Promise.all(anahtarlar.map((a) => depo.ayarOku(a)))
      return kasaAyarlariOku(Object.fromEntries(anahtarlar.map((a, i) => [a, degerler[i]])))
    },
    async cihaz() {
      return cihazAyarlariOku(await depo.ayarlar(CIHAZ_ONEKI))
    },
    async cekmeceSeriKayitli() {
      return (await depo.ayarOku(CIHAZ_ONEKI + 'CekmeceComPort')) !== null
    },
  }
}
