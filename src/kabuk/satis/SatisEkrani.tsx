// SATIŞ EKRANI — HizliPOS'un kendi yerleşimi (Y10): barkod kutusu üst bandın ortasındadır (yuva yoksa
// sol yarının üstünde). Ekran iki eşit yarıdır. Sol: dikey kategori şeridi (altta Manuel), başlık (palet
// ve fiyat listesi seçimi), hızlı tuşlar, işlem düğmeleri (Fiyat Gör · Son Ürün · Kupon · Fiş Bul ·
// Askıdakiler · Tuş Takımı · Klavye). Sağ: sabit sekmeler, müşteri satırı, sepet tablosu ve seçili satırın
// işlemleri, toplam ve döviz, Nakit · Kredi Kartı · Müşteri Satış, Askı · İndirim · Yazdır · Temizle.
//
// Davranış `SatisDenetcisi`'ndedir; bu dosya çizer, komutları bağlar (`satisKomutlariniBagla`),
// kapanış bekçisini ve barkoda dönüşü verir. ODAK KURALI: imleç barkod kutusundadır;
// düğmeye basılınca ve her diyalog kapanınca oraya döner. Resim yoktur (Y10); yazarkasa, vardiya ve
// çevrimdışı kuyruk yoktur (Y1, Y10).
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BarkodKutusu, KasaDugme, Simge, sor, tostGoster } from '@/bilesen'
import {
  FIYAT_LISTESI_BASLANGICI_ANAHTARI,
  OdemeYontemi,
  fiyatListesiBaslangiciOku,
  fiyatListesiBaslangiciYaz,
  type MusteriOzeti,
  type Sepet,
  type SepetKalemi,
} from '@/govde/satis'
import { basildiMi, fisiYenidenBas, yazdirma, type BaskiAkisi } from '@/govde/yazdirma'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import { useUstBantYuvasi } from '@/kabuk/ana/ust-bant-yuvasi'
import { kapanisBekcisiBagla, odakDonusuBagla, satisKomutlariniBagla, sonlandirmaDurumuAyarla, type SatisIsleyicisi } from '@/kabuk/komut-calistirici'
import { useOturum, type OturumDurumu } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import { hizliTusVarsayilanPaletYaz } from '@/tel/api/ayar/hizli-tus'
import {
  AskiDialog,
  AskiyaAlDialog,
  FiyatListesiAyarDialog,
  IndirimDialog,
  IptalGerekceDialog,
  KayitBulunamadiPenceresi,
  KuponDialog,
  ManuelUrunDialog,
  MiktarDialog,
  MuhtelifUrun,
  MusteriSecDialog,
  PersonelSecDialog,
  SatilabilirSeriDialog,
  SatisDiyalogKatmani,
  SeriNoPaneli,
  UrunAraDialog,
  diyalogAc,
  diyalogAcikMi,
  diyaloglariKapat,
  hataSesiCal,
  yeniMusteriEkleyici,
} from './diyalog'
import { baglamFiyatlari } from './ekran/baglam-fiyati'
import { musteriEkraniYaz } from './ekran/musteri-ekrani-veri'
import { EkranKlavyesiDugmesi } from './diyalog/EkranKlavyesi'
import { HizliTusPaneli, IslemDugmesi, TusTakimiDugmesi } from './ekran/HizliTusPaneli'
import { FiyatListesiSecici, SepetPaneli, type SatirEylemleri } from './ekran/SepetPaneli'
import { sepetFisVerisi } from './ekran/sepet-fisi'
import FisBulDialog from './fis-bul/FisBulDialog'
import { SatisDenetcisi, hataMetni, type SatisKapilari, type SatisOrtami } from './satis-denetcisi'
import { satisOrtamiKur } from './satis-ortami'
import KdvIstisnaPaneli from './tahsilat/KdvIstisnaPaneli'
import TahsilatPaneli from './tahsilat/TahsilatPaneli'
import {
  fiyatListesiSecenekleriniOku,
  musteriSecimiOku,
  personelleriOku,
  satisAyarlariOku,
  satisHizliTuslariOku,
  satisKurlariOku,
  satisQk,
  tahsilatHesaplariOku,
  urunAramaListesiOku,
} from './tel/satis-tel'

export interface SatisEkraniOzellikleri {
  /** Sunucu ve depo bağları; verilmezse gerçeği kurulur (testler sahtesini verir). */
  ortam?: SatisOrtami
}

const BOS_ABONE = () => () => {}

function useDenetci(ortamVerilen: SatisOrtami | undefined, oturum: OturumDurumu, kapilar: SatisKapilari): SatisDenetcisi | null {
  const [d, setD] = useState<SatisDenetcisi | null>(null)
  const oturumRef = useRef(oturum)
  oturumRef.current = oturum
  useEffect(() => {
    const yeni = new SatisDenetcisi(ortamVerilen ?? satisOrtamiKur(), oturumRef.current, kapilar)
    setD(yeni)
    return () => {
      yeni.kapat()
      diyaloglariKapat()
    }
    // Denetçi ekranın ömrü boyunca tektir; oturum değişimi `oturumYaz` ile iletilir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    d?.oturumYaz(oturum)
  }, [d, oturum])
  return d
}

export default function SatisEkrani({ ortam }: SatisEkraniOzellikleri = {}) {
  const oturum = useOturum()
  const qc = useQueryClient()
  const barkod = useRef<HTMLInputElement>(null)
  const kok = useRef<HTMLDivElement>(null)
  const yuva = useUstBantYuvasi()
  const [barkodMetni, setBarkodMetni] = useState('')
  const [paletUid, setPaletUid] = useState<string | null>(null)

  /** ODAK KURALI: açık diyalog yoksa imleç barkod kutusuna döner (diyalog kapanışı bir çizim sonra biter). */
  const odakla = useCallback(() => {
    setTimeout(() => {
      if (diyalogAcikMi() || (typeof document !== 'undefined' && document.querySelector('[data-diyalog-katmani]'))) return
      barkod.current?.focus()
    }, 0)
  }, [])

  const kapilar = useMemo<SatisKapilari>(
    () => ({
      uyar: (mesaj, onem, eylem) => {
        tostGoster({ mesaj, onem, eylem })
      },
      sor: (baslik, soru) => sor(baslik, soru, 'uyari'),
      bulunamadi: async (arama) => {
        hataSesiCal()
        await diyalogAc(KayitBulunamadiPenceresi, { arama })
      },
      gerekce: async (baslik, aciklama, sebepler, sebepZorunlu, hizli) => (await diyalogAc(IptalGerekceDialog, { baslik, aciklama, sebepler, sebepZorunlu, hizli }))?.gerekce ?? null,
      seriSec: async (urun, liste) => (await diyalogAc(SatilabilirSeriDialog, { urunAdi: urun.ad, liste: [...liste] }))?.map((s) => s.seriNo) ?? null,
      barkodaDon: odakla,
    }),
    [odakla],
  )

  const d = useDenetci(ortam, oturum, kapilar)
  useSyncExternalStore(d?.dinle ?? BOS_ABONE, () => d?.surum ?? -1)

  // ─────────── sunucu okumaları (G33) ───────────

  const hesaplar = useQuery({ queryKey: satisQk.hesaplar(), queryFn: tahsilatHesaplariOku, staleTime: 60_000 })
  const kurlar = useQuery({ queryKey: satisQk.kurlar(), queryFn: satisKurlariOku, staleTime: 60_000, refetchInterval: 5 * 60_000 })
  const ayarlar = useQuery({ queryKey: satisQk.ayarlar(), queryFn: satisAyarlariOku, staleTime: 60_000 })
  const fiyatListeleri = useQuery({ queryKey: satisQk.fiyatListeleri(), queryFn: fiyatListesiSecenekleriniOku, staleTime: 60_000 })
  const hizliTus = useQuery({ queryKey: satisQk.hizliTus(), queryFn: satisHizliTuslariOku, staleTime: 60_000 })

  useEffect(() => {
    if (!d || !hesaplar.data) return
    d.hesaplar = hesaplar.data
    d.degisti()
  }, [d, hesaplar.data])
  useEffect(() => {
    if (d && kurlar.data) d.kurlariYaz(kurlar.data)
  }, [d, kurlar.data])
  useEffect(() => {
    if (!d || !ayarlar.data) return
    d.barkodAyarlari = ayarlar.data.barkod
    d.tahsilatFormAyari = ayarlar.data.tahsilatFormu
    d.degisti()
  }, [d, ayarlar.data])
  useEffect(() => {
    if (!d || !fiyatListeleri.data) return
    d.fiyatListeleri = fiyatListeleri.data
    d.degisti()
  }, [d, fiyatListeleri.data])
  useEffect(() => {
    if (!d) return
    let iptal = false
    void Promise.resolve(d.ortam.depo && 'ayarOku' in d.ortam.depo ? (d.ortam.depo as { ayarOku(a: string): Promise<string | null> }).ayarOku(FIYAT_LISTESI_BASLANGICI_ANAHTARI) : null)
      .then((ham) => {
        if (iptal) return
        d.fiyatListesiBaslangici = fiyatListesiBaslangiciOku(ham)
        d.degisti()
      })
      .catch(() => undefined)
    return () => {
      iptal = true
    }
  }, [d])

  const sepet = d?.sepet ?? null
  const baglamAnahtari = sepet && !sepet.anlikFiyatYeterli ? { listeUid: sepet.fiyatListesiUid ?? '', cariUid: sepet.musteri?.uid ?? '' } : null
  const tusUrunleri = useMemo(() => (hizliTus.data?.tuslar ?? []).flatMap((x) => (x.urun ? [x.urun.uid] : [])), [hizliTus.data])
  const tusFiyatlari = useQuery({
    queryKey: [...satisQk.kok, 'baglam-fiyat', baglamAnahtari?.listeUid ?? '', baglamAnahtari?.cariUid ?? '', tusUrunleri.join(',')],
    queryFn: () => baglamFiyatlari(d!.ortam.fiyatSorgusu, baglamAnahtari!, tusUrunleri),
    enabled: d !== null && baglamAnahtari !== null && tusUrunleri.length > 0,
    staleTime: 30_000,
  })

  // ─────────── kancalar ───────────

  const kasiyerAd = oturum.kullanici.adSoyad || oturum.kullanici.kullaniciAdi

  const baskiSonucunuSoyle = useCallback(
    (akis: BaskiAkisi, basariMesaji: boolean) => {
      if (basildiMi(akis)) {
        if (basariMesaji) d?.uyar(t('Satis.FisBasildi'), 'bilgi')
        return
      }
      if (akis.son.mesaj) d?.uyar(t('Satis.FisHatasi', akis.son.mesaj), 'hata')
    },
    [d],
  )

  const askiFisiBas = useCallback(
    async (goruntu: Sepet, no: string, aciklama: string, musteriAd: string, telefon: string) => {
      try {
        const veri = sepetFisVerisi(goruntu, { kasiyerAd, musteriAd, musteriTelefon: telefon, askiNo: no, askiAciklama: aciklama, an: new Date() })
        baskiSonucunuSoyle(await yazdirma().fisBas(veri, 'aski'), false)
      } catch (e) {
        d?.uyar(t('Satis.FisHatasi', hataMetni(e)), 'hata')
      }
    },
    [d, kasiyerAd, baskiSonucunuSoyle],
  )

  const musterileriOku = useCallback(() => qc.fetchQuery({ queryKey: satisQk.musteriler(), queryFn: musteriSecimiOku, staleTime: 30_000 }), [qc])

  useEffect(() => {
    if (!d) return
    d.tahsilatPaneli = TahsilatPaneli
    d.kdvIstisnaPaneli = KdvIstisnaPaneli
    d.seriPaneli = SeriNoPaneli
    d.fisBas = async (sonuc) => {
      try {
        baskiSonucunuSoyle(await fisiYenidenBas(sonuc.belgeUid, kasiyerAd, oturum.kullanici.magazaUid), false)
      } catch (e) {
        d.uyar(t('Satis.FisHatasi', hataMetni(e)), 'hata')
      }
    }
    d.askiListesiIstendi = async () => {
      const r = await diyalogAc(AskiDialog, {
        fisYazdir: (detay) => askiFisiBas(detay.sepet, detay.no, detay.baslik, detay.musteri?.unvan ?? detay.ad, detay.telefon),
      })
      if (r) await d.askiyiYukle(r.secilen.uid, r.secilen.no, r.secilen.acikMi, r.tahsilat, true)
      else odakla()
    }
    d.askiyaAlIstendi = askiyaAl
    d.fisBulIstendi = async (no) => {
      const satirlar = await diyalogAc(FisBulDialog, { baslangicNo: no })
      if (satirlar) for (const s of satirlar) d.sepet.kalemEkle(s)
      odakla()
    }
    // askiyaAl aşağıda tanımlıdır ve yalnız d'ye bağlıdır.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, kasiyerAd, oturum.kullanici.magazaUid, askiFisiBas, baskiSonucunuSoyle, odakla])

  // ─────────── komutlar ───────────

  async function askiyaAl(): Promise<void> {
    if (!d) return
    await d.askiyaAl(
      async (s) => {
        let musteriler: readonly MusteriOzeti[] = []
        try {
          musteriler = await musterileriOku()
        } catch {
          musteriler = []
        }
        let yazdirOnDeger = false
        try {
          yazdirOnDeger = (await yazdirma().otomatikAyarlari()).askiFisiYazdir
        } catch {
          yazdirOnDeger = false
        }
        return d.panelAc(s, AskiyaAlDialog, { musteri: '', yazdirOnDeger, musteriler, sepetToplami: s.toplam, bagliMusteri: s.musteri })
      },
      (goruntu, no, aciklama) => askiFisiBas(goruntu, no, aciklama, d.sepet.musteri?.ad ?? '', d.sepet.musteri?.telefon ?? ''),
    )
  }

  const kilitli = () => !d || d.kilitliyseUyar() || d.sepetKilidindeyseUyar()

  async function urunAra(fiyatGor: boolean): Promise<void> {
    if (!d) return
    if (!fiyatGor && kilitli()) return
    const ilkArama = fiyatGor ? barkodMetni.trim() : ''
    if (fiyatGor) setBarkodMetni('')
    let urunler
    try {
      urunler = await qc.fetchQuery({ queryKey: satisQk.urunler(), queryFn: urunAramaListesiOku, staleTime: 60_000 })
    } catch (e) {
      d.uyar(hataMetni(e), 'hata')
      return
    }
    const s = d.sepet
    const listeFiyatlari = s.anlikFiyatYeterli
      ? undefined
      : (liste: readonly { uid: string }[]) => baglamFiyatlari(d.ortam.fiyatSorgusu, { listeUid: s.fiyatListesiUid ?? '', cariUid: s.musteri?.uid ?? '' }, liste.map((u) => u.uid))
    const r = await diyalogAc(UrunAraDialog, { urunler, fiyatGor, ilkArama, listeFiyatlari })
    if (r && !fiyatGor) await d.urunEkle(r.secilen)
    odakla()
  }

  async function manuelUrun(muhtelif: boolean): Promise<void> {
    if (!d || kilitli()) return
    const dovizAcik = oturum.modulAcik(FIRMA_MODULU.Doviz)
    const satir = await diyalogAc(ManuelUrunDialog, {
      baslangicAd: muhtelif ? MuhtelifUrun : '',
      dovizKodlari: dovizAcik ? d.kurlar.kodlar : [],
      kurlar: d.kurlar.tanim,
    })
    if (satir) {
      const k = d.sepet.kalemEkle(satir)
      d.odagaGetir(k)
    }
    odakla()
  }

  const indirimSor = (altYazi: string, mevcutTip: Parameters<typeof IndirimDialog>[0]['secenek']['mevcutTip'], mevcutDeger: SepetKalemi['indirimDeger']) =>
    diyalogAc(IndirimDialog, { altYazi, mevcutTip, mevcutDeger })

  async function satirPersoneli(k: SepetKalemi): Promise<void> {
    if (!d || d.sepetKilidindeyseUyar()) return
    let personeller
    try {
      personeller = await qc.fetchQuery({ queryKey: satisQk.personeller(), queryFn: personelleriOku, staleTime: 60_000 })
    } catch (e) {
      d.uyar(t('Tahsilat.FisBilgileri.PersonelHatasi') + ' ' + hataMetni(e))
      return
    }
    const r = await diyalogAc(PersonelSecDialog, { personeller })
    if (r && d.sepet.bul(k.kimlik)) {
      if (r.temizlendi) d.sepet.kalemPersoneli(k.kimlik, undefined, undefined)
      else if (r.secilen) d.sepet.kalemPersoneli(k.kimlik, r.secilen.uid, r.secilen.ad)
    }
    odakla()
  }

  async function kupon(): Promise<void> {
    if (!d || kilitli() || d.bosUyar()) return
    const kod = await diyalogAc(KuponDialog, { mevcutKod: d.sepet.kuponKod, uygulananKampanya: d.sepet.goruntu().promosyon?.ad ?? '' })
    if (kod !== null) d.kuponYaz(kod)
    else odakla()
  }

  async function yazdir(): Promise<void> {
    if (!d || d.bosUyar()) return
    const s = d.sepet
    try {
      const veri = sepetFisVerisi(s.goruntu(), { kasiyerAd, musteriAd: s.musteri?.ad, musteriKodu: s.musteri?.kod, musteriTelefon: s.musteri?.telefon, an: new Date() })
      const akis = await yazdirma().fisBas(veri, s.iade ? 'iade' : 'satis')
      // Kasiyer açıkça Yazdır dedi: cihazda fiş yazıcısı yoksa (mesajsız sonuç) sessiz kalınmaz.
      // Otomatik baskılar (satış sonrası, askı) bu durumda bilerek sessizdir.
      if (akis.eslemeYok) d.uyar(t('FisTasarim.YaziciYok'), 'uyari')
      else baskiSonucunuSoyle(akis, true)
    } catch (e) {
      d.uyar(t('Satis.FisHatasi', hataMetni(e)), 'hata')
    }
  }

  async function fiyatListesiAyari(): Promise<void> {
    if (!d) return
    const r = await diyalogAc(FiyatListesiAyarDialog, { mevcut: d.fiyatListesiBaslangici, listeler: d.fiyatListeleri.listeler })
    if (r) {
      try {
        await window.hizlipos.depo.ayarYaz(FIYAT_LISTESI_BASLANGICI_ANAHTARI, fiyatListesiBaslangiciYaz(r))
        d.fiyatListesiBaslangici = r
        d.degisti()
      } catch (e) {
        d.uyar(hataMetni(e), 'hata')
      }
    }
    odakla()
  }

  async function paletSec(uid: string): Promise<void> {
    setPaletUid(uid)
    odakla()
    try {
      await hizliTusVarsayilanPaletYaz(uid)
    } catch {
      d?.uyar(t('Satis.PaletKaydedilemedi'))
    }
  }

  const miktarSor = (ad: string, mevcut: SepetKalemi['miktar']) => diyalogAc(MiktarDialog, { urunAdi: ad, mevcut })

  const isleyiciler = {
    'satis.barkodOdak': () => {
      barkod.current?.focus()
      barkod.current?.select()
    },
    'satis.fiyatGor': () => urunAra(true),
    'satis.urunAra': () => urunAra(false),
    'satis.manuelUrun': () => manuelUrun(false),
    'satis.indirim': () => d?.indirim(null, indirimSor),
    'satis.sonUrunTekrar': () => d?.sonUrunTekrar(),
    'satis.nakit': async () => {
      await d?.tahsilat(OdemeYontemi.Nakit)
    },
    'satis.kart': async () => {
      await d?.tahsilat(OdemeYontemi.Kart)
    },
    'satis.musteri': () =>
      d?.musteriyeSatis(async (s) => {
        let musteriler: readonly MusteriOzeti[]
        try {
          musteriler = await musterileriOku()
        } catch (e) {
          d.uyar(hataMetni(e), 'hata')
          return null
        }
        const r = await d.panelAc(s, MusteriSecDialog, { musteriler, perakendeSecilebilir: false, musteriEkle: yeniMusteriEkleyici() })
        return r?.secilen ?? null
      }),
    'satis.musteriDegistir': () =>
      d?.musteriDegistir(async (s) => {
        let musteriler: readonly MusteriOzeti[]
        try {
          musteriler = await musterileriOku()
        } catch (e) {
          d.uyar(hataMetni(e), 'hata')
          return null
        }
        const r = await d.panelAc(s, MusteriSecDialog, { musteriler, perakendeSecilebilir: true, musteriEkle: yeniMusteriEkleyici() })
        if (!r) return null
        return { musteri: r.perakende ? null : (r.secilen ?? null) }
      }),
    'satis.iade': () => d?.iade(),
    'satis.askiyaAl': () => askiyaAl(),
    'satis.askidanCagir': () => d?.askidanCagir(''),
    'satis.kupon': () => kupon(),
    'satis.yazdir': () => yazdir(),
    'satis.satirSil': () => d?.satirSil(null),
    'satis.miktar': () => d?.miktar(null, miktarSor),
    'satis.temizle': () => d?.temizle(),
    'satis.fisBul': () => d?.fisBul(''),
  } satisfies Record<string, () => unknown>
  const isleyiciRef = useRef(isleyiciler)
  isleyiciRef.current = isleyiciler

  useEffect(() => {
    if (!d) return
    const bag: Record<string, SatisIsleyicisi> = {}
    for (const id of Object.keys(isleyiciRef.current) as (keyof typeof isleyiciler)[]) {
      bag[id] = { calistir: async () => void (await isleyiciRef.current[id]()) }
    }
    bag['satis.kupon'].etkin = () => d.oturum.modulAcik(FIRMA_MODULU.Promosyon)
    bag['satis.satirSil'].etkin = () => d.odakKalem !== null && d.oturum.yetkili('pos.delete')
    bag['satis.miktar'].etkin = () => d.odakKalem !== null
    const cozBag = satisKomutlariniBagla(bag)
    const cozBekci = kapanisBekcisiBagla(() => d.kapanisDurumu())
    const cozOdak = odakDonusuBagla(odakla)
    return () => {
      cozBag()
      cozBekci()
      cozOdak()
      sonlandirmaDurumuAyarla(false)
    }
    // isleyiciler ref'ten okunur; bağ denetçi başına bir kezdir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, odakla])

  // ─────────── sonlandırma, kurtarma ───────────

  const surum = d?.surum ?? -1
  useEffect(() => {
    if (!d) return
    sonlandirmaDurumuAyarla(d.kume.islem !== null)
  }, [d, surum])

  useEffect(() => {
    if (!d) return
    void d.kurtarmaSor()
    odakla()
  }, [d, odakla])

  // ─────────── müşteri ekranı ───────────
  // Seri müşteri göstergesine satışta yazılmaz: Hızlı Satış da yalnız Terazi Ayarları'ndaki
  // deneme düğmesiyle yazar. Varsayılan port çekmeceyle aynı (COM3) olduğundan her sepet
  // değişiminde porta yazmak bağlı olmayan cihaza da bayt gönderirdi.

  useEffect(() => {
    if (!d) return
    const kopru = typeof window !== 'undefined' ? window.hizlipos : undefined
    const gonder = () => {
      void kopru?.pencere?.musteriEkraniGonder(musteriEkraniYaz(d.musteriEkrani.durum)).catch(() => undefined)
    }
    gonder()
    return d.musteriEkrani.dinle(gonder)
  }, [d])

  // ─────────── klavye ve barkod ───────────

  const barkodGonder = () => {
    const deger = barkodMetni
    setBarkodMetni('')
    void d?.barkodIsle(deger)
    barkod.current?.focus()
  }

  const barkodTusu = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault()
      barkodGonder()
      return
    }
    if (e.key === ' ' && barkodMetni.length === 0) {
      e.preventDefault()
      void manuelUrun(true)
    }
  }

  /** ↑/↓ satır odağı: yalnız satış ekranının kendi elemanlarında (portaldaki diyaloglar hariç). */
  const kokTusu = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!d || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    if (!(e.target instanceof Node) || !kok.current?.contains(e.target)) return
    if (d.sepet.kalemler.length === 0) return
    e.preventDefault()
    d.odakKaydir(e.key === 'ArrowUp' ? -1 : 1)
  }

  /** Düğmeye fareyle/dokunarak basılınca imleç bırakışta barkoda döner (kutular hariç). */
  const kokBirakis = (e: React.PointerEvent<HTMLDivElement>) => {
    const h = e.target as HTMLElement
    if (h.closest('input, textarea, select, [role="combobox"], [role="listbox"]')) return
    odakla()
  }

  if (!d || !sepet) return <div data-satis-alani="" style={{ flex: 1, minHeight: 0, minWidth: 0, position: 'relative' }} />

  const dovizAcik = oturum.modulAcik(FIRMA_MODULU.Doviz)
  const engel = d.kume.engel()
  const sonlandirmaKapali = engel !== null && engel.sepet !== sepet && !d.kume.korunuyor(sepet)
  const panel = d.panel()

  const satirEylemleri: SatirEylemleri = {
    miktar: (k) => void d.miktar(k, miktarSor),
    personel: (k) => void satirPersoneli(k),
    indirim: (k) => void d.indirim(k, indirimSor),
    sil: (k) => void d.satirSil(k),
    sec: (k) => d.odagaGetir(k, true),
  }

  const komut = (id: keyof typeof isleyiciler) => () => void isleyiciRef.current[id]()

  const barkodKutusu = (
    <BarkodKutusu
      ref={barkod}
      data-barkod-kutusu=""
      ipucu={t('Ekran.BarkodIpucu')}
      value={barkodMetni}
      onChange={(e) => setBarkodMetni(e.target.value)}
      onKeyDown={barkodTusu}
      style={{ height: 48, borderRadius: 24 }}
      solIcerik={
        <span style={{ margin: '0 8px 0 16px', color: 'var(--color-kasa-mavi)', display: 'flex', pointerEvents: 'none' }}>
          <Simge ad="BarcodeScan" boyut={22} />
        </span>
      }
      sagIcerik={
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, marginRight: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--color-kasa-metin-soluk)' }}>F1</span>
          <KasaDugme kip="acikYuzey" onClick={() => void urunAra(false)} title={t('Satis.UrunAraIpucu')} aria-label={t('Satis.UrunAraIpucu')} style={{ width: 36, height: 36, borderRadius: 18 }}>
            <Simge ad="Magnify" boyut={20} />
          </KasaDugme>
        </span>
      }
    />
  )

  const islemDugmeleri = (
    <>
      <IslemDugmesi simge="EyeOutline" metin={t('Ekran.FiyatGor')} ipucu={t('Cmd.Satis.FiyatGor') + ' (F2)'} tikla={komut('satis.fiyatGor')} veri="fiyatGor" />
      <IslemDugmesi simge="Repeat" metin={t('Ekran.SonUrun')} ipucu={t('Cmd.Satis.SonUrunTekrar') + ' (F4)'} tikla={komut('satis.sonUrunTekrar')} veri="sonUrun" />
      {oturum.modulAcik(FIRMA_MODULU.Promosyon) && <IslemDugmesi simge="TicketPercentOutline" metin={t('Ekran.Kupon')} ipucu={t('Cmd.Satis.Kupon') + ' (F10)'} tikla={komut('satis.kupon')} veri="kupon" />}
      <IslemDugmesi simge="Magnify" metin={t('Satis.FisBul')} ipucu={t('Cmd.Satis.FisBul') + ' (Ctrl+F8)'} tikla={komut('satis.fisBul')} veri="fisBul" />
      <IslemDugmesi simge="Pause" metin={t('Ekran.Askidakiler')} ipucu={t('Cmd.Satis.AskidanCagir') + ' (Shift+F9)'} tikla={komut('satis.askidanCagir')} veri="askidakiler" />
      <TusTakimiDugmesi
        yaz={(tus) => {
          setBarkodMetni((m) => m + tus)
          barkod.current?.focus()
        }}
        sil={() => {
          setBarkodMetni((m) => m.slice(0, -1))
          barkod.current?.focus()
        }}
        gonder={barkodGonder}
      />
      <EkranKlavyesiDugmesi uyar={(neden) => d.uyar(neden)} />
    </>
  )

  return (
    <div
      ref={kok}
      data-satis-alani=""
      onKeyDown={kokTusu}
      onPointerUp={kokBirakis}
      style={{ flex: 1, minHeight: 0, minWidth: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}
    >
      {yuva ? createPortal(barkodKutusu, yuva) : <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--color-kasa-kenar)' }}>{barkodKutusu}</div>}
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
        <HizliTusPaneli
          veri={hizliTus.data}
          sepet={sepet}
          paletUid={paletUid ?? hizliTus.data?.varsayilanPaletUid ?? ''}
          paletSec={(uid) => void paletSec(uid)}
          tusaBasildi={(x) => {
            if (!x.urun) {
              if (!d.kilitliyseUyar()) d.uyar(t('HizliTus.FiyatYok', x.ad))
              return
            }
            void d.urunEkle(x.urun)
          }}
          baglamFiyatlari={tusFiyatlari.data}
          manuel={() => void manuelUrun(false)}
          sagUst={<FiyatListesiSecici denetci={d} ayarAc={() => void fiyatListesiAyari()} />}
          alt={islemDugmeleri}
        />
        <SepetPaneli
          d={d}
          dovizAcik={dovizAcik}
          sonlandirmaKapali={sonlandirmaKapali}
          eylemler={{
            satir: satirEylemleri,
            musteriDegistir: komut('satis.musteriDegistir'),
            fisBul: () => void d.fisBul(''),
            nakit: komut('satis.nakit'),
            kart: komut('satis.kart'),
            musteriSatis: komut('satis.musteri'),
            askiyaAl: () => void askiyaAl(),
            indirim: komut('satis.indirim'),
            yazdir: () => void yazdir(),
            temizle: () => {
              if (!sepet.bos) void d.temizle()
            },
          }}
        />
      </div>

      {/* SEPET İÇİ PANEL: yalnız etkin sepetinki çizilir; sepet değişince gizlenir, kapanmaz. */}
      {panel && <panel.Bilesen key={panel.kimlik} secenek={panel.secenek} bitir={panel.bitir} />}
      <SatisDiyalogKatmani />
    </div>
  )
}
