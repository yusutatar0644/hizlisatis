// Satışın tamamlanması (G59/1–2, Y1): sunucuda doğrula, sepeti tahsilat
// damgasıyla kilitle, aynı `clientUid` ile kaydet. Ağ hatasında sonuç
// belirsizdir: sepet kilitli kalır, yeniden deneme aynı anahtarla gider ve
// sunucu ikinci fatura kesmez (sonucu da bu çağrı döndürür). Sunucunun kesin
// reddi damgayı kaldırır; sepet düzeltilebilir.
import { Code } from '@connectrpc/connect'
import { Para } from '@/govde/ortak/para'
import { AgHatasi } from '@/tel/api/istemci'
import { RpcHatasi } from '@/tel/api/connect'
import type { InvoiceInput } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { belgeOdemeleri, sunucuYontemi, tahsilatKalan } from './odeme'
import type { SatisSepeti } from './satis-sepeti'
import { belgeTuru, satisFaturasiKur } from './satis-faturasi'
import { seriEksikleri, seriEngelMesaji } from './seri'
import { toplam, yuvarla } from './sepet-hesap'
import {
  fisAlicisiBos,
  seceneklerKur,
  type FisAlicisi,
  type KayitSonucu,
  type MusteriOzeti,
  type OdemeSatiri,
  type SatisSecenekleri,
  type Sepet,
} from './tipler'

/** Kayıt çağrıları: `hizlisatis.SatisFaturasiServisi` / `IadeFaturasiServisi`. Tür 1021 ya da 1117. */
export interface SatisKayitSunucusu {
  /** Kayıt bekçilerini yazmadan çalıştırır; ret hata fırlatır. */
  dogrula(tur: number, fatura: InvoiceInput): Promise<void>
  /** Kaydeder; aynı `clientUid` ve içerikle tekrar aynı belgeyi döner. */
  olustur(tur: number, fatura: InvoiceInput): Promise<KayitSonucu>
  /** Satışla kapanan askıyı siler. */
  askiSil(uid: string, satisBelgeUid: string): Promise<void>
}

export interface SatisTamamlamaSonucu {
  readonly basarili: boolean
  readonly belgeNo: string
  readonly belgeUid: string
  /** Başarısızlık nedeni ya da başarıda uyarı. */
  readonly mesaj: string | null
  /** Sonuç bilinmiyor: sepet kilitli, aynı anahtarla yeniden denenmeli. */
  readonly belirsiz: boolean
}

export const CARISIZ_ALICI_ADI = 'Perakende Müşteri'
export const SALT_OKUNUR_SATIS_YOK = 'Ticari vade doldu — yalnız okuma. Yeni satış yapılamaz.'
export const CARISIZ_ODEME_HATASI = 'Carisiz satış peşindir — açık kalan tutar için müşteri seçin.'
export const HESAPSIZ_ODEME = 'Ödeme satırında kasa/banka hesabı seçilmedi.'
export const BELIRSIZ_SATIS =
  'Sunucuya ulaşılamadı; satışın sonucu belirsiz. Sepet kilitlendi — tahsilatı yeniden deneyin, aynı anahtarla gönderilir ve ikinci fatura kesilmez.'
export const ULASILAMADI_KAYDEDILMEDI = 'Sunucuya ulaşılamıyor; satış kaydedilmedi.'

export const AsamaMetni = {
  Dogrulama: 'Satış sunucuda doğrulanıyor…',
  Kayit: 'Satış kaydediliyor…',
} as const

export function noktala(mesaj: string): string {
  return mesaj.length === 0 || /[.!?]$/.test(mesaj) ? mesaj : `${mesaj}.`
}

/** Seçili müşteri yoksa carisiz satış (G19): UID boş, ad "Perakende Müşteri". */
export function cariCoz(secili: MusteriOzeti | null | undefined): { uid: string; ad: string } {
  return secili ? { uid: secili.uid, ad: secili.ad } : { uid: '', ad: CARISIZ_ALICI_ADI }
}

/** Carisiz satış peşindir: açık kalan tutar varsa hata. */
export function carisizOdemeHatasi(cariUid: string, toplamTutar: Para, odemeler: readonly OdemeSatiri[]): string | null {
  return cariUid.length === 0 && tahsilatKalan(toplamTutar, odemeler).pozitifMi() ? CARISIZ_ODEME_HATASI : null
}

const BELIRSIZ_KODLAR: readonly Code[] = [Code.DeadlineExceeded, Code.Unknown, Code.Canceled, Code.Unavailable]

/** Sonucu bilinmeyen hata mı: ağ kesintisi ya da yanıtsız kalan çağrı. */
export function belirsizHataMi(e: unknown): boolean {
  return e instanceof AgHatasi || (e instanceof RpcHatasi && BELIRSIZ_KODLAR.includes(e.kod))
}

function hataMetni(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'sunucu reddetti'
}

const hata = (mesaj: string, belirsiz = false): SatisTamamlamaSonucu => ({ basarili: false, belgeNo: '', belgeUid: '', mesaj, belirsiz })

export interface SatisTamamlayiciSecenekleri {
  readonly sunucu: SatisKayitSunucusu
  /** Ticari vade doldu (salt okunur). */
  readonly saltOkunur?: () => boolean
  readonly saat?: () => Date
  /** Mağazanın POS kanalı. */
  readonly kanalUid?: () => string
}

export class SatisTamamlayici {
  private readonly sunucu: SatisKayitSunucusu
  private readonly saltOkunur: () => boolean
  private readonly saat: () => Date
  private readonly kanalUid: () => string

  alici: FisAlicisi | null = null
  aciklama = ''
  personelUid = ''
  posOturumUid = ''
  /** Aşama bildirimi (ekrandaki ilerleme metni). */
  asamaDegisti: ((metin: string) => void) | null = null

  constructor(s: SatisTamamlayiciSecenekleri) {
    this.sunucu = s.sunucu
    this.saltOkunur = s.saltOkunur ?? (() => false)
    this.saat = s.saat ?? (() => new Date())
    this.kanalUid = s.kanalUid ?? (() => '')
  }

  private asama(m: string): void {
    this.asamaDegisti?.(m)
  }

  /** Satış seçenekleri: cari, kesim anı, kanal, alıcı, açıklama, personel. */
  seceneklerKur(cari: { uid: string; ad: string }, an: Date): SatisSecenekleri {
    return seceneklerKur({
      musteriUid: cari.uid,
      musteriAd: cari.ad,
      posOturumUid: this.posOturumUid,
      kesimAni: an.toISOString(),
      kanalUid: this.kanalUid(),
      alici: this.alici && !fisAlicisiBos(this.alici) ? this.alici : undefined,
      aciklama: this.aciklama,
      personelUid: this.personelUid || undefined,
    })
  }

  /** Ön doğrulama: null = geçti; ret ya da ağ hatası metni. */
  private async onDogrula(tur: number, girdi: InvoiceInput): Promise<string | null> {
    this.asama(AsamaMetni.Dogrulama)
    try {
      await this.sunucu.dogrula(tur, girdi)
      return null
    } catch (e) {
      if (belirsizHataMi(e)) {
        return girdi.lines.some((l) => l.srcInvoiceLineUid) ? 'Kaynağa bağlı iade sunucuda doğrulanamadı.' : ULASILAMADI_KAYDEDILMEDI
      }
      return noktala(hataMetni(e))
    }
  }

  /**
   * Sepeti satar. Tahsilat damgası varsa (önceki deneme) ödemeler ve anahtar
   * damgadan alınır; doğrulama tekrarlanmaz.
   */
  async tamamla(sepet: SatisSepeti, odemelerGirdi: readonly OdemeSatiri[], clientUidGirdi: string): Promise<SatisTamamlamaSonucu> {
    if (!clientUidGirdi.trim()) throw new Error('clientUid boş olamaz.')
    if (sepet.bos) return hata('Sepet boş.')
    const damga = sepet.tahsilat
    const odemeler = damga ? damga.odemeler : odemelerGirdi
    const clientUid = damga ? damga.anahtar : clientUidGirdi
    if (this.saltOkunur() && !damga) return hata(SALT_OKUNUR_SATIS_YOK)
    const cari = damga ? { uid: damga.secenekler.musteriUid, ad: damga.secenekler.musteriAd } : cariCoz(sepet.musteri)
    if (odemeler.some((o) => o.tutar.pozitifMi() && sunucuYontemi(o.yontem) !== null && !o.hesapUid)) return hata(HESAPSIZ_ODEME)
    const goruntu = sepet.goruntu()
    const toplamTutar = yuvarla(toplam(goruntu))
    if (!damga) {
      const serisiz = seriEksikleri(goruntu.satirlar)
      if (serisiz.length > 0) return hata(seriEngelMesaji(serisiz))
      const odemeHatasi = carisizOdemeHatasi(cari.uid, toplamTutar, odemeler)
      if (odemeHatasi) return hata(odemeHatasi)
    }
    const an = damga?.secenekler.kesimAni ? new Date(damga.secenekler.kesimAni) : this.saat()
    const secenekler = damga?.secenekler ?? this.seceneklerKur(cari, an)
    const tur = belgeTuru(goruntu.iade)
    const girdi = satisFaturasiKur(goruntu, belgeOdemeleri(toplamTutar, odemeler), secenekler, clientUid)

    if (!damga) {
      const ret = await this.onDogrula(tur, girdi)
      if (ret) return hata(ret)
      sepet.tahsilatiDamgala({ anahtar: clientUid, odemeler: [...odemeler], secenekler })
    }

    let kayit: KayitSonucu
    if (damga?.fatura) {
      kayit = damga.fatura
    } else {
      this.asama(AsamaMetni.Kayit)
      try {
        kayit = await this.sunucu.olustur(tur, girdi)
      } catch (e) {
        if (belirsizHataMi(e)) return hata(BELIRSIZ_SATIS, true)
        sepet.tahsilatDamgasiniKaldir()
        return hata(`Satış kaydedilemedi: ${noktala(hataMetni(e))}`)
      }
    }

    const uyari = await this.askiyiKapat(goruntu, kayit.uid)
    sepet.temizle()
    sepet.kaliciKaydiYaz()
    return { basarili: true, belgeNo: kayit.belgeNo, belgeUid: kayit.uid, mesaj: uyari, belirsiz: false }
  }

  /** Satışla kapanan askı silinir; silinemezse satış geçerlidir, uyarı döner. */
  private async askiyiKapat(goruntu: Sepet, belgeUid: string): Promise<string | null> {
    if (!goruntu.askiUid) return null
    try {
      await this.sunucu.askiSil(goruntu.askiUid, belgeUid)
      return null
    } catch (e) {
      return `Satış kaydedildi ama askı kaydı silinemedi: ${noktala(hataMetni(e))} Askı listesinden silin.`
    }
  }
}
