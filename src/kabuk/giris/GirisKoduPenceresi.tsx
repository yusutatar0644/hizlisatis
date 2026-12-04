// GİRİŞ KODU (G70 "girişte kod"; Hızlı Satış `GirisKoduDialog`, 460×430): parola doğrulandı,
// oturum açılmadı. Kod doğrulanınca oturum açılır. "Geri" parola adımına döner; bilet
// geçersizleşirse (süre, tüketim) pencere kapanır ve giriş penceresi nedeni söyler.
// Kod ve bilet hiçbir yere yazılmaz (G68); güvenilir cihaz belirtecini ana süreç saklar.
import { KasaAlan, OnayKutusu, SetDugme } from '@/bilesen'
import { dakikaYuvarla, EPOSTA_NEDEN, ikinciAdimiYenile, kodTemizle, KOD_UZUNLUGU, type IkinciAdim, type KodGonderimi } from '@/govde/oturum/eposta'
import type { GirisYaniti } from '@/govde/oturum/giris-akisi'
import { nedenKodu } from '@/govde/oturum/hata-sinifi'
import { FormAlani } from '@/kabuk/arka-ofis/ortak/FormAlani'
import { useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak/is-durumu'
import { HesapPenceresi } from '@/kabuk/hesap/HesapPenceresi'
import { t } from '@/metin'
import { girisKoduDogrula, girisKoduYenidenGonder } from '@/tel/api/oturum/oturum'
import { useRef, useState } from 'react'
import { useGeriSayim } from './geri-sayim-kanca'

export interface GirisKoduOzellikleri {
  adim: IkinciAdim
  /** Kod doğrulandıysa oturumu açılmış yanıt; vazgeçildiyse ya da bilet düştüyse null. */
  bitti: (sonuc: GirisYaniti | null, biletGecersiz: boolean) => void
}

function aciklama(a: IkinciAdim): string {
  const dk = dakikaYuvarla(a.kodSuresiSn)
  return a.maskeliEposta.length > 0 ? t('GirisKodu.Aciklama', a.maskeliEposta, dk) : t('GirisKodu.AciklamaAdressiz', dk)
}

export function GirisKoduPenceresi({ adim: ilkAdim, bitti }: GirisKoduOzellikleri) {
  const is = useArkaOfisIsi()
  const [adim, setAdim] = useState(ilkAdim)
  const [kod, setKod] = useState('')
  const [hatirla, setHatirla] = useState(false)
  const sayim = useGeriSayim(ilkAdim.yenidenGonderSn)
  const kodKutu = useRef<HTMLInputElement>(null)
  const kapandi = useRef(false)

  const kapan = (s: GirisYaniti | null, biletGecersiz: boolean) => {
    if (kapandi.current) return
    kapandi.current = true
    bitti(s, biletGecersiz)
  }

  /** Tek seferlik yazım; son hata neden kodu için tutulur, bandı iş durumu yazar. */
  const izliYazim = async (yap: () => Promise<void>): Promise<{ ok: boolean; hata: unknown }> => {
    let hata: unknown = null
    const ok = await is.tekYazim(async () => {
      try {
        await yap()
      } catch (e) {
        hata = e
        throw e
      }
    })
    return { ok, hata }
  }

  /** Bilet geçersizse parola adımına dönülür. */
  const biletDustuMu = (hata: unknown): boolean => {
    if (nedenKodu(hata) !== EPOSTA_NEDEN.GirisBiletiGecersiz) return false
    kapan(null, true)
    return true
  }

  const yenidenGonder = async () => {
    if (sayim.kalan > 0) return
    const kutu: { g?: KodGonderimi } = {}
    const { ok, hata } = await izliYazim(async () => {
      kutu.g = await girisKoduYenidenGonder(adim.bilet)
    })
    if (!ok || !kutu.g) {
      biletDustuMu(hata)
      return
    }
    const yeni = ikinciAdimiYenile(adim, kutu.g)
    setAdim(yeni)
    is.bantGoster(t('GirisKodu.YenidenGonderildi'), 'bilgi')
    sayim.baslat(yeni.yenidenGonderSn)
    setKod('')
    kodKutu.current?.focus()
  }

  const dogrula = async () => {
    const temiz = kodTemizle(kod)
    if (temiz === null) {
      is.alanUyarisi(t('Eposta.KodEksik', KOD_UZUNLUGU), 'kod')
      kodKutu.current?.focus()
      return
    }
    const kutu: { y?: GirisYaniti } = {}
    const { ok, hata } = await izliYazim(async () => {
      kutu.y = await girisKoduDogrula(adim.bilet, temiz, hatirla && adim.cihazHatirlanabilir)
    })
    setKod('')
    if (!ok || !kutu.y) {
      if (!biletDustuMu(hata)) kodKutu.current?.focus()
      return
    }
    kapan(kutu.y, false)
  }

  return (
    <HesapPenceresi
      baslik={t('GirisKodu.Baslik')}
      aciklama={aciklama(adim)}
      kapat={() => kapan(null, false)}
      is={is}
      genislik={460}
      yukseklik={430}
      dugmeler={{ tamam: true, iptal: true }}
      tamamMetni={t('Eposta.Dogrula')}
      iptalMetni={t('GirisKodu.Geri')}
      kabul={() => void dogrula()}
    >
      <FormAlani etiket={t('Eposta.Kod')} zorunlu ipucu={t('Eposta.KodIpucu', KOD_UZUNLUGU)} alan="kod">
        <KasaAlan
          olcu="form"
          ref={kodKutu}
          data-ilk-odak="1"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={KOD_UZUNLUGU}
          value={kod}
          ipucu="000000"
          aria-label={t('Eposta.Kod')}
          style={{ fontSize: 20, letterSpacing: 6 }}
          onChange={(e) => {
            setKod(e.target.value)
            is.alanDegisti('kod')
          }}
        />
      </FormAlani>
      {adim.cihazHatirlanabilir && (
        <OnayKutusu isaretli={hatirla} degisti={setHatirla} title={t('GirisKodu.HatirlaIpucu')}>
          {t('GirisKodu.Hatirla')}
        </OnayKutusu>
      )}
      <SetDugme style={{ alignSelf: 'flex-start', minWidth: 180 }} disabled={sayim.kalan > 0 || is.mesgul} onClick={() => void yenidenGonder()}>
        {sayim.kalan > 0 ? t('Eposta.YenidenGonderSayac', sayim.kalan) : t('Eposta.YenidenGonder')}
      </SetDugme>
    </HesapPenceresi>
  )
}
