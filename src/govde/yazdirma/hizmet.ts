// Yazdırma hizmeti: kabuğun ve satış ekranının TEK KAPISI. Fiş, rulo makbuz, A4
// evrak, PDF ve çekmece buradan geçer. Köprü ve ayar kaynağı enjekte edilir;
// gövde Electron bilmez (Y3). Yazdırma hatası satışı ve kaydı etkilemez: hiçbir
// yöntem fırlatmaz, sonucu `BaskiAkisi`/`BaskiSonucu` olarak döner; çağıran
// gösterir. Kendiliğinden başka yola geçilmez (üç seçenekli soru, bkz. baski.ts).
import { kickBaytlari } from '@/govde/donanim/donanim'
import type { HizliPosKoprusu } from '@/kopru-tipi'
import type { TuvalUretici } from '../fis/cizim/cizim'
import { fisYuksekligi, fisRasteri, ruloBelgeEngeli } from '../fis/cizim/fis'
import { fisCiz, kagitMm, type FisCiktisi, type FisVerisi } from '../fis/cizim/fis-sablon'
import { ruloBelgeCiz, type RuloBelgeSablonu, type RuloBelgeVerisi } from '../fis/cizim/rulo-belge'
import { ruloResimleriniHazirla } from '../fis/cizim/rulo-resim'
import { kodla } from '../fis/kodlayici'
import { ruloSistemHtml } from '../fis/rulo-baski'
import { depodanAyarKaynagi, type AyarKaynagi, type YazdirmaKasaAyarlari } from './ayarlar'
import {
  BaskiEngeli,
  baskiAkisi,
  baskiSinifla,
  kopruHataMetni,
  tamamSonucu,
  type BaskiAkisi,
  type BaskiSecimi,
  type BaskiSonucu,
} from './baski'
import { escposMetinKodla } from './escpos-metin'
import { genislikEngeli, profilHatasi, profilHedefi, profilSistemYazicisi, type YaziciProfili } from './profil'
import type { FisBasimTuru } from './sablon'
import { testCiktisi } from './test-ciktisi'

export type YazdirmaKopru = Pick<HizliPosKoprusu['yazici'], 'listele' | 'hamGonder' | 'htmlBas' | 'pdfUret' | 'pdfKaydet'>
export type SeriKopru = Pick<HizliPosKoprusu['seri'], 'yaz'>

export interface YazdirmaBagimliliklari {
  yazici: YazdirmaKopru
  seri: SeriKopru
  ayarlar: AyarKaynagi
  sablonlar: { sablon(tur: FisBasimTuru, genislikMm: number): Promise<import('../fis/cizim/fis-sablon').FisSablon> }
  /** Üç seçenekli soru; verilmezse "Vazgeç" sayılır. Kabuk `soruAyarla` ile kurar. */
  soru?: (s: BaskiSonucu) => Promise<BaskiSecimi>
  /** Raster çiziminin tuvali (testte sahtesi; varsayılan platform tuvali). */
  tuval?: TuvalUretici
  simdi?: () => Date
}

export interface CekmeceSonucu {
  yol: 'seri' | 'yazici' | 'yok'
  /** Açılamadıysa Türkçe neden. */
  hata?: string
}

export interface IslemSonucu {
  tamam: boolean
  hata?: string
}

export interface FisSecenegi {
  /** Sunucudaki tasarım yerine bu şablon (örn. tasarımcı önizlemesi). */
  sablon?: import('../fis/cizim/fis-sablon').FisSablon
}

export function yazdirmaHizmeti(bag: YazdirmaBagimliliklari) {
  let soru = bag.soru
  const simdi = bag.simdi ?? (() => new Date())

  /** Çıktının baytları (Windows çizimi hariç): engeller BaskiEngeli fırlatır, gönderim yoktur. */
  async function baytlar(cikti: FisCiktisi, profil: YaziciProfili): Promise<Uint8Array> {
    try {
      if (cikti.satirlar.some((s) => s.resim)) await ruloResimleriniHazirla(cikti.satirlar)
      if (profil.dil === 'EscPosMetin') {
        const engel = ruloBelgeEngeli(cikti, 203)
        if (engel) throw new BaskiEngeli(engel)
        return escposMetinKodla(cikti)
      }
      const dpiEngeli = ruloBelgeEngeli(cikti, profil.dpi)
      if (dpiEngeli) throw new BaskiEngeli(dpiEngeli)
      const r = fisRasteri(cikti.satirlar, cikti.kagitMm, profil.dpi, bag.tuval ? { tuval: bag.tuval } : {})
      const genislik = genislikEngeli(cikti.kagitMm, r.genislik, profil)
      if (genislik) throw new BaskiEngeli(genislik)
      return kodla('escpos', r, { ortam: 'fis' })
    } catch (e) {
      if (e instanceof BaskiEngeli) throw e
      throw new BaskiEngeli('Görüntü hazırlanamadı: ' + (e instanceof Error ? e.message : String(e)), e)
    }
  }

  async function sistemYazicisi(profil: YaziciProfili, kasa: YazdirmaKasaAyarlari): Promise<string> {
    const ad = profilSistemYazicisi(profil, kasa)
    if (ad) return ad
    const liste = await bag.yazici.listele()
    const secilen = liste.find((y) => y.varsayilan) ?? liste[0]
    if (!secilen) throw new Error('Sistemde yazıcı bulunamadı.')
    return secilen.ad
  }

  /** Sistem yazdırması: fişin/rulonun HTML görüntüsü, kâğıt genişliğinde sessiz basım. */
  async function sistemBas(cikti: FisCiktisi, baslik: string, profil: YaziciProfili, kasa: YazdirmaKasaAyarlari): Promise<string> {
    if (cikti.satirlar.some((s) => s.resim)) await ruloResimleriniHazirla(cikti.satirlar)
    let html: string
    try {
      html = ruloSistemHtml(cikti, baslik)
    } catch (e) {
      throw new BaskiEngeli(e instanceof Error ? e.message : String(e), e)
    }
    const yazici = await sistemYazicisi(profil, kasa)
    const yukseklikMm = fisYuksekligi(cikti.satirlar, cikti.kagitMm, 203) / 8 + 6
    await bag.yazici.htmlBas(
      yazici,
      html,
      JSON.stringify({ sayfa: { genislikMikron: cikti.kagitMm * 1000, yukseklikMikron: Math.ceil(yukseklikMm * 1000) }, kenarsiz: true }),
    )
    return yazici
  }

  /** Tek doğrudan deneme (fırlatmaz). `hedef` null ise çağıran önce karar vermiştir. */
  async function dogrudanDene(cikti: FisCiktisi, baslik: string, profil: YaziciProfili, kasa: YazdirmaKasaAyarlari): Promise<BaskiSonucu> {
    const hedef = profilHedefi(profil, kasa)
    if (profil.dil === 'WindowsCizimi') {
      try {
        return tamamSonucu(await sistemBas(cikti, baslik, profil, kasa))
      } catch (e) {
        return baskiSinifla(e, hedef ?? '')
      }
    }
    if (!hedef) return { tur: 'yaziciYok', mesaj: '', yaziciAdi: '', ayrinti: '' }
    let veri: Uint8Array
    try {
      veri = await baytlar(cikti, profil)
    } catch (e) {
      return baskiSinifla(e, hedef)
    }
    try {
      await bag.yazici.hamGonder(hedef, veri)
      return tamamSonucu(hedef)
    } catch (e) {
      return baskiSinifla(e, hedef)
    }
  }

  async function ciktiBas(cikti: FisCiktisi, baslik: string, rulo: boolean): Promise<BaskiAkisi> {
    const [profil, kasa] = await Promise.all([bag.ayarlar.profil(), bag.ayarlar.kasa()])
    let sistemHatasi: string | undefined
    const sistem = async (): Promise<boolean> => {
      try {
        await sistemBas(cikti, baslik, profil, kasa)
        return true
      } catch (e) {
        sistemHatasi = e instanceof BaskiEngeli ? e.message : kopruHataMetni(e)
        return false
      }
    }
    if (profil.dil !== 'WindowsCizimi' && !profilHedefi(profil, kasa)) {
      // Bu cihazda Fiş / Rulo yazıcısı yok: rulo belge sistem yazdırmasıyla basılır, satış fişi basılmaz.
      const yok: BaskiSonucu = { tur: 'yaziciYok', mesaj: '', yaziciAdi: '', ayrinti: '' }
      if (!rulo) return { son: yok, sistemeGecildi: false, sistemBasarili: false, eslemeYok: true }
      const ok = await sistem()
      return { son: yok, sistemeGecildi: true, sistemBasarili: ok, eslemeYok: true, ...(sistemHatasi ? { sistemHatasi } : {}) }
    }
    const akis = await baskiAkisi(
      () => dogrudanDene(cikti, baslik, profil, kasa),
      async (s) => (soru ? soru(s) : 'vazgec'),
      sistem,
    )
    return sistemHatasi ? { ...akis, sistemHatasi } : akis
  }

  return {
    /** Çağıranın verdiği sorucuyu (üç seçenekli soru katmanı) kurar. */
    soruAyarla(s: ((x: BaskiSonucu) => Promise<BaskiSecimi>) | undefined): void {
      soru = s
    },

    /** Otomatik basma ayarları: satıştan sonra fiş bas / askı fişi yazdır / değişim fişi bas (kutuların ön değerleri). */
    async otomatikAyarlari(): Promise<{ fisOtomatikBas: boolean; askiFisiYazdir: boolean }> {
      const k = await bag.ayarlar.kasa()
      return { fisOtomatikBas: k.fisOtomatikBas, askiFisiYazdir: k.askiFisiYazdir }
    },

    /** Fiş basar: şablon + veri → profilin diliyle (ESC/POS metin, grafik ya da Windows çizimi). */
    async fisBas(veri: FisVerisi, tur: FisBasimTuru, secenek: FisSecenegi = {}): Promise<BaskiAkisi> {
      const kasa = await bag.ayarlar.kasa()
      const sablon = secenek.sablon ?? (await bag.sablonlar.sablon(tur, kasa.fisGenislikMm))
      return ciktiBas(fisCiz(sablon, veri), 'Fiş ' + (veri.fis.FIS_NO ?? ''), false)
    },

    /** Çizilmiş fişi basar (fişi yeniden bas: `faturaFisiHazirla` çıktısıyla). */
    async fisCiktisiBas(satirlar: FisCiktisi['satirlar'], genislikMm: number, baslik = 'Fiş'): Promise<BaskiAkisi> {
      const k = kagitMm(genislikMm)
      return ciktiBas({ kagitMm: k, sutun: k <= 58 ? 32 : 48, ruloBelge: false, satirlar }, baslik, false)
    },

    /** Rulo tahsilat/ödeme makbuzu ya da rulo evrak: Fiş / Rulo yazıcısına; yazıcı yoksa sistem yazdırmasıyla. */
    async ruloMakbuzBas(sablon: RuloBelgeSablonu, veri: RuloBelgeVerisi, baslik: string): Promise<BaskiAkisi> {
      return ciktiBas(ruloBelgeCiz(sablon, veri), baslik, true)
    },

    /** Hazır rulo çıktısını basar. */
    ruloCiktisiBas(cikti: FisCiktisi, baslik: string): Promise<BaskiAkisi> {
      return ciktiBas(cikti, baslik, true)
    },

    /** A4 evrak/ekstre HTML'ini sistem yazıcısına sessizce basar. */
    async a4Bas(html: string): Promise<IslemSonucu> {
      try {
        const [profil, kasa] = await Promise.all([bag.ayarlar.profil(), bag.ayarlar.kasa()])
        await bag.yazici.htmlBas(await sistemYazicisi(profil, kasa), html, JSON.stringify({ sayfa: 'A4' }))
        return { tamam: true }
      } catch (e) {
        return { tamam: false, hata: kopruHataMetni(e) }
      }
    },

    /** HTML'i A4 PDF'e çevirip kullanıcının seçtiği yere kaydeder; true = kaydedildi, false = vazgeçildi. */
    async pdfKaydet(onerilenAd: string, html: string, yatay = false): Promise<boolean> {
      const pdf = await bag.yazici.pdfUret(html, JSON.stringify({ sayfa: 'A4', yatay }))
      return bag.yazici.pdfKaydet(onerilenAd, pdf)
    },

    /**
     * Para çekmecesini açar. Seri çekmece portu kayıtlıysa seri porttan (kick baytları);
     * kayıt yoksa Fiş / Rulo yazıcısına aynı baytlar gider. Hata satışı durdurmaz.
     */
    async cekmeceAc(): Promise<CekmeceSonucu> {
      try {
        const c = await bag.ayarlar.cihaz()
        const kick = kickBaytlari(c.CekmeceKickHex)
        if (await bag.ayarlar.cekmeceSeriKayitli()) {
          await bag.seri.yaz(c.CekmeceComPort, 9600, kick)
          return { yol: 'seri' }
        }
        const [profil, kasa] = await Promise.all([bag.ayarlar.profil(), bag.ayarlar.kasa()])
        const hedef = profil.dil === 'WindowsCizimi' ? null : profilHedefi(profil, kasa)
        const windows = profil.dil === 'WindowsCizimi' ? profilSistemYazicisi(profil, kasa) : null
        const h = hedef ?? (windows ? `windows:${windows}` : null)
        if (!h) return { yol: 'yok' }
        await bag.yazici.hamGonder(h, kick)
        return { yol: 'yazici' }
      } catch (e) {
        return { yol: 'yok', hata: kopruHataMetni(e) }
      }
    },

    /** "Test bas": KUTULARDAKİ (kaydedilmemiş) profille deneme fişi; satış ya da ticari kayıt doğmaz. */
    async denemeBas(profil: YaziciProfili): Promise<BaskiSonucu> {
      const hata = profilHatasi(profil)
      if (hata) return { tur: 'engellendi', mesaj: hata, yaziciAdi: '', ayrinti: hata }
      const kasa = await bag.ayarlar.kasa()
      const cikti = testCiktisi(profil, kasa, kasa.fisGenislikMm, simdi())
      const s = await dogrudanDene(cikti, 'Yazıcı testi', profil, kasa)
      if (s.tur === 'yaziciYok') {
        return { tur: 'baglanamadi', mesaj: 'Bu yazıcı için bağlantı türü seçilmemiş (Yazıcı Ayarları).', yaziciAdi: '', ayrinti: '' }
      }
      return s
    },
  }
}

export type YazdirmaHizmeti = ReturnType<typeof yazdirmaHizmeti>

/** Köprüden ayar kaynağı kuran kısayol (varsayılan bağlamada kullanılır). */
export { depodanAyarKaynagi }
