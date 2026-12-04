// Sepetin sunucu fiyatlaması — fiyat listesi seçimi, müşteri listesi, miktar
// kademesi ve kur değişiminde BÜTÜN sepetin atomik yeniden fiyatlanması
// (G2, G10, G59/6, G59/10). HizliPOS yalnız çevrimiçidir (Y1): sunucuya
// ulaşılamazsa fiyat değişmez ve sonuç `AgHatasi`dır; yerel fiyata düşülmez.
import type { MessageInitShape } from '@bufbuild/protobuf'
import { Code } from '@connectrpc/connect'
import { Para } from '@/govde/ortak/para'
import { AgHatasi, YetkiHatasi } from '@/tel/api/istemci'
import { RpcHatasi } from '@/tel/api/connect'
import type {
  PriceResolverPosBasketResolveRequestSchema,
  PriceResolverPosBasketResolveResponse,
} from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import {
  fiyatBasarili,
  fiyatHata,
  fiyatTamam,
  fiyatTeklifiOku,
  FiyatHataTuru,
  ilkHataliSatir,
  SATIR_HATALARI,
  teklifSatiri,
  type FiyatTeklifi,
  type FiyatUygulamaSonucu,
  type SatirFiyati,
} from './fiyat-teklifi'
import type { KurTanimi } from './kur-tanimi'
import type { SatisSepeti, SepetKalemi } from './satis-sepeti'
import { kapsamDisi } from './sepet-hesap'
import type { UrunOzeti } from './tipler'

export type PosSepetIstegi = MessageInitShape<typeof PriceResolverPosBasketResolveRequestSchema>

/** Sunucunun sepet fiyat çözücüsü (`satispolitikalari.FiyatCozucuServisi/PosSepetiCoz`). */
export type FiyatSorgusu = (istek: PosSepetIstegi) => Promise<PriceResolverPosBasketResolveResponse>

/** Bütün sepetin teklif isteği: kapsam içi satırlar (ürünlü, kaynaksız). */
export function posSepetIstegi(sepet: SatisSepeti, listeUid: string | null | undefined): PosSepetIstegi {
  return {
    basketKey: sepet.sepetAnahtari,
    revision: BigInt(sepet.fiyatRevizyonu),
    priceListUid: listeUid ?? '',
    partnerUid: sepet.musteri?.uid ?? '',
    lines: sepet.kalemler
      .map((k) => k.satir())
      .filter((s) => !kapsamDisi(s))
      .map((s) => ({ key: s.kimlik, productUid: s.urunUid, quantity: s.miktar.metin() })),
  }
}

/** Tek satırın teklif isteği (ekleme ya da miktar kademesi). */
export function tekSatirIstegi(sepet: SatisSepeti, anahtar: string, urunUid: string, miktar: Para): PosSepetIstegi {
  return {
    basketKey: sepet.sepetAnahtari,
    revision: BigInt(sepet.fiyatRevizyonu),
    priceListUid: sepet.fiyatListesiUid ?? '',
    partnerUid: sepet.musteri?.uid ?? '',
    lines: [{ key: anahtar, productUid: urunUid, quantity: miktar.metin() }],
  }
}

/** Sunucu hatasının fiyat sonucu: yetki, ağ, diğer. */
export function fiyatSunucuHatasi(e: unknown): FiyatUygulamaSonucu {
  if (e instanceof AgHatasi) return fiyatHata(FiyatHataTuru.AgHatasi)
  if (e instanceof YetkiHatasi) return fiyatHata(FiyatHataTuru.YetkiYok, '', e.message)
  if (e instanceof RpcHatasi) return fiyatHata(e.kod === Code.PermissionDenied ? FiyatHataTuru.YetkiYok : FiyatHataTuru.Sunucu, e.neden, e.message)
  return fiyatHata(FiyatHataTuru.Sunucu, '', e instanceof Error ? e.message : String(e))
}

export interface SatirFiyatSonucu {
  readonly fiyat: SatirFiyati | null
  readonly sonuc: FiyatUygulamaSonucu
  readonly revizyon: number
}

/**
 * Sepet fiyatlayıcısı. İşlemler sırayla yürür: bir sepetin teklifi uygulanmadan
 * ikinci istek başlamaz (eşzamanlı okutma iki teklifi karıştırmaz).
 */
export class SepetFiyatlayici {
  private sira: Promise<unknown> = Promise.resolve()
  private mesgulDegeri: SatisSepeti | null = null
  private readonly mesgulDinleyiciler = new Set<() => void>()

  readonly sorgu: FiyatSorgusu

  constructor(sorgu: FiyatSorgusu) {
    this.sorgu = sorgu
  }

  /** Bütün sepet yeniden fiyatlanırken o sepet (ekran bekleme göstergesi). */
  get mesgulSepet(): SatisSepeti | null {
    return this.mesgulDegeri
  }

  mesgulDinle(d: () => void): () => void {
    this.mesgulDinleyiciler.add(d)
    return () => this.mesgulDinleyiciler.delete(d)
  }

  private mesgulYaz(s: SatisSepeti | null): void {
    if (this.mesgulDegeri === s) return
    this.mesgulDegeri = s
    for (const d of [...this.mesgulDinleyiciler]) d()
  }

  private sirayla<T>(is: () => Promise<T>): Promise<T> {
    const sonuc = this.sira.then(is, is)
    this.sira = sonuc.catch(() => undefined)
    return sonuc
  }

  /**
   * Ürün ekler. Standart ve müşterisiz sepette ürünün sunucunun çözdüğü kasa
   * fiyatı kullanılır; aksi birleşme hedefinin toplam miktarıyla sunucuya sorulur.
   */
  ekle(
    sepet: SatisSepeti,
    u: UrunOzeti,
    miktar: Para,
    lot?: string,
    skt?: string,
    seriNo?: string,
  ): Promise<{ kalem: SepetKalemi | null; sonuc: FiyatUygulamaSonucu }> {
    return this.sirayla(async () => {
      if (sepet.anlikFiyatYeterli) return { kalem: sepet.urunEkle(u, miktar, lot, skt, seriNo), sonuc: fiyatTamam(1) }
      const hedef = seriNo === undefined ? sepet.fiyatliBirlesmeHedefi(u.uid, lot) : null
      const toplamMiktar = (hedef?.miktar ?? Para.SIFIR).topla(miktar)
      const r = await this.satirFiyati(sepet, hedef?.kimlik ?? 'yeni', u.uid, toplamMiktar)
      if (r.fiyat === null) return { kalem: null, sonuc: r.sonuc }
      const k = sepet.fiyatliEkle(u, miktar, r.fiyat, lot, skt, hedef?.kimlik ?? null, r.revizyon, seriNo)
      return k === null ? { kalem: null, sonuc: fiyatHata(FiyatHataTuru.Bayat) } : { kalem: k, sonuc: fiyatTamam(1) }
    })
  }

  /** Miktar değişiminin fiyatı (kademe). Fiyat gerekmiyorsa `fiyat` null ve sonuç başarılıdır. */
  miktarFiyati(sepet: SatisSepeti, kimlik: string, yeniMiktar: Para): Promise<SatirFiyatSonucu> {
    return this.sirayla(async () => {
      const k = sepet.bul(kimlik)
      if (!k) return { fiyat: null, sonuc: fiyatHata(FiyatHataTuru.Bayat), revizyon: sepet.fiyatRevizyonu }
      if (sepet.anlikFiyatYeterli || kapsamDisi(k.satir()) || !yeniMiktar.pozitifMi()) return { fiyat: null, sonuc: fiyatTamam(), revizyon: sepet.fiyatRevizyonu }
      if (sepet.fiyatKilitli) return { fiyat: null, sonuc: fiyatHata(FiyatHataTuru.Kilitli), revizyon: sepet.fiyatRevizyonu }
      return this.satirFiyati(sepet, k.kimlik, k.urunUid, yeniMiktar)
    })
  }

  /**
   * Fiyat listesi değişiminde bütün sepeti yeniden fiyatlar. `onay` verilirse
   * teklif kasiyere sorulur; vazgeçilirse sepet değişmez.
   */
  yenidenFiyatla(
    sepet: SatisSepeti,
    listeUid: string | null | undefined,
    listeAdi: string | null | undefined,
    onay?: (t: FiyatTeklifi) => Promise<boolean>,
  ): Promise<FiyatUygulamaSonucu> {
    return this.sirayla(async () => {
      this.mesgulYaz(sepet)
      try {
        if (sepet.fiyatKilitli) return fiyatHata(FiyatHataTuru.Kilitli)
        if (sepet.iade) return fiyatHata(FiyatHataTuru.IadeKapali)
        const kapsamIci = sepet.kalemler.filter((k) => !kapsamDisi(k.satir())).length
        if (kapsamIci === 0) {
          if (sepet.bos) sepet.fiyatSeciminiYaz(listeUid, listeAdi)
          else
            sepet.fiyatlariUygula(
              {
                sepetAnahtari: sepet.sepetAnahtari,
                revizyon: sepet.fiyatRevizyonu,
                listeUid: listeUid ?? '',
                listeAdi: listeAdi ?? '',
                uygulanabilir: true,
                neden: '',
                mesaj: '',
                satirlar: [],
                listedenSayisi: 0,
                temeldenSayisi: 0,
              },
              listeUid,
            )
          return fiyatTamam(0, sepet.kalemler.length)
        }
        let teklif: FiyatTeklifi
        try {
          teklif = fiyatTeklifiOku(await this.sorgu(posSepetIstegi(sepet, listeUid)))
        } catch (e) {
          return fiyatSunucuHatasi(e)
        }
        if (!teklif.uygulanabilir) return sepet.fiyatlariUygula(teklif, listeUid)
        if (onay && !(await onay(teklif))) return fiyatHata(FiyatHataTuru.Vazgecildi)
        return sepet.fiyatlariUygula(teklif, listeUid)
      } finally {
        this.mesgulYaz(null)
      }
    })
  }

  /**
   * Kur değişiminde bütün sepeti yeniden fiyatlar (G59/10): ürünlü satırlar
   * sunucudan, dövizli muhtelif satırlar yeni satış kuruyla, tek yazımda.
   * İade ya da yalnız muhtelif sepet sunucusuz çevrilir. Tahsilat sürüyorsa
   * `Kilitli` döner ve sepet değişmez.
   */
  kurlaYenidenFiyatla(sepet: SatisSepeti, kurlar: KurTanimi): Promise<FiyatUygulamaSonucu> {
    return this.sirayla(async () => {
      this.mesgulYaz(sepet)
      try {
        if (sepet.bos) return fiyatTamam()
        if (sepet.icerikKilitli) return fiyatHata(FiyatHataTuru.Kilitli)
        const kapsamIci = sepet.kalemler.filter((k) => !kapsamDisi(k.satir())).length
        if (sepet.iade || kapsamIci === 0) return sepet.dovizliSatirlariKurla(kurlar)
        let teklif: FiyatTeklifi
        try {
          teklif = fiyatTeklifiOku(await this.sorgu(posSepetIstegi(sepet, sepet.fiyatListesiUid)))
        } catch (e) {
          return fiyatSunucuHatasi(e)
        }
        return sepet.fiyatlariUygula(teklif, sepet.fiyatListesiUid, kurlar)
      } finally {
        this.mesgulYaz(null)
      }
    })
  }

  private async satirFiyati(sepet: SatisSepeti, anahtar: string, urunUid: string, miktar: Para): Promise<SatirFiyatSonucu> {
    const revizyon = sepet.fiyatRevizyonu
    let teklif: FiyatTeklifi
    try {
      teklif = fiyatTeklifiOku(await this.sorgu(tekSatirIstegi(sepet, anahtar, urunUid, miktar)))
    } catch (e) {
      return { fiyat: null, sonuc: fiyatSunucuHatasi(e), revizyon }
    }
    if (teklif.sepetAnahtari !== sepet.sepetAnahtari || teklif.revizyon !== revizyon || teklif.listeUid !== (sepet.fiyatListesiUid ?? ''))
      return { fiyat: null, sonuc: fiyatHata(FiyatHataTuru.Bayat), revizyon }
    if (!teklif.uygulanabilir) {
      const ilk = ilkHataliSatir(teklif)
      return {
        fiyat: null,
        sonuc:
          teklif.neden === SATIR_HATALARI || teklif.neden === ''
            ? fiyatHata(FiyatHataTuru.SatirCozulemedi, ilk?.neden ?? '', ilk?.mesaj ?? teklif.mesaj)
            : fiyatHata(FiyatHataTuru.ListeGecersiz, teklif.neden, teklif.mesaj),
        revizyon,
      }
    }
    const s = teklifSatiri(teklif, anahtar)
    if (!s || s.fiyat === null || s.neden.length > 0 || !s.fiyat.pozitifMi())
      return { fiyat: null, sonuc: fiyatHata(FiyatHataTuru.SatirCozulemedi, s?.neden ?? '', s?.mesaj ?? ''), revizyon }
    return { fiyat: { fiyat: s.fiyat, kaynak: s.kaynak, oneri: s.oneri }, sonuc: fiyatTamam(1), revizyon }
  }
}

/**
 * Kur değişimini bekleyen sepetler. Değişim anında tahsilatı süren ya da
 * sunucuya ulaşamayan sepet işaretli kalır; kilit açılınca ya da bağlantı
 * dönünce aynı kurla yeniden denenir.
 */
export class KurYenilemesi {
  private readonly bekleyen = new Set<string>()

  get bekliyor(): boolean {
    return this.bekleyen.size > 0
  }

  bekliyorMu(sepet: SatisSepeti): boolean {
    return this.bekleyen.has(sepet.sepetAnahtari)
  }

  /** Yeni kur imzasını sepetlere işaretler; boş sepet doğrudan damgalanır. */
  isaretle(sepetler: readonly SatisSepeti[], imza: string, damgasiziDamgala = false): void {
    if (!imza) throw new Error('Kur imzası boş.')
    for (const s of sepetler) {
      if (s.bos) {
        s.kurImzasiniYaz(imza)
        this.bekleyen.delete(s.sepetAnahtari)
        continue
      }
      if (s.kurImzasi === imza) continue
      if (s.kurImzasi === undefined && damgasiziDamgala) {
        s.kurImzasiniYaz(imza)
        continue
      }
      this.bekleyen.add(s.sepetAnahtari)
    }
  }

  /** Ağ hatası, kilit ve bayat teklif yeniden denenir; kalıcı ret işareti düşürür. */
  static tekrarlanir(tur: FiyatHataTuru): boolean {
    return tur === FiyatHataTuru.AgHatasi || tur === FiyatHataTuru.Kilitli || tur === FiyatHataTuru.Bayat
  }

  async uygula(sepetler: readonly SatisSepeti[], kurlar: KurTanimi, fiyatlayici: SepetFiyatlayici): Promise<{ sepet: SatisSepeti; sonuc: FiyatUygulamaSonucu }[]> {
    const anahtarlar = new Set(sepetler.map((s) => s.sepetAnahtari))
    for (const a of [...this.bekleyen]) if (!anahtarlar.has(a)) this.bekleyen.delete(a)
    const sonuclar: { sepet: SatisSepeti; sonuc: FiyatUygulamaSonucu }[] = []
    for (const sepet of [...sepetler]) {
      if (!this.bekleyen.has(sepet.sepetAnahtari)) continue
      if (sepet.bos) {
        sepet.kurImzasiniYaz(kurlar.satisImzasi())
        this.bekleyen.delete(sepet.sepetAnahtari)
        continue
      }
      const sonuc = await fiyatlayici.kurlaYenidenFiyatla(sepet, kurlar)
      if (fiyatBasarili(sonuc)) sepet.kurImzasiniYaz(kurlar.satisImzasi())
      if (fiyatBasarili(sonuc) || !KurYenilemesi.tekrarlanir(sonuc.tur)) this.bekleyen.delete(sepet.sepetAnahtari)
      sonuclar.push({ sepet, sonuc })
    }
    return sonuclar
  }
}
