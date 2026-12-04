// ŞİFRE DEĞİŞTİR (Hızlı Satış `SifreDegistirDialog`, 440×400) — iki kip:
//   · zorunlu: sunucu şifre değişikliği istedi (varsayılan ya da sıfırlanmış şifre). İptal düğmesi
//     yoktur; alt şeritteki "Oturumu kapat" (ve Esc/×) girişe döndürür.
//   · isteğe bağlı: menüden ya da Profilim'den; iptal edilebilir.
// Denetim önce gövdede (`sifreDenetle`), karar sunucudadır: yanlış mevcut şifre bantta sunucunun
// mesajıyla görünür. Şifre bellekte kalmaz: başarıda da hatada da mevcut şifre kutusu boşalır.
import { KasaAlan, SetDugme, tostGoster } from '@/bilesen'
import { sifreDenetle, SIFRE_EN_AZ } from '@/govde/oturum/sifre-kurali'
import { FormAlani } from '@/kabuk/arka-ofis/ortak/FormAlani'
import { useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak/is-durumu'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { t } from '@/metin'
import { sifreDegistir } from '@/tel/api/oturum/oturum'
import { useRef, useState } from 'react'
import { HesapPenceresi } from './HesapPenceresi'

export interface SifreDegistirSecenegi {
  /** Sunucu şifre değişikliği istedi (girişte). */
  zorunlu?: boolean
  /** Kapanışta sonuç: true = şifre değişti. Verilmezse başarı tostla söylenir. */
  sonuc?: (degisti: boolean) => void
}

export default function SifreDegistirPenceresi({ kapat, secenek }: PencereOzellikleri<SifreDegistirSecenegi | undefined>) {
  const zorunlu = secenek?.zorunlu === true
  const is = useArkaOfisIsi()
  const [eski, setEski] = useState('')
  const [yeni, setYeni] = useState('')
  const [tekrar, setTekrar] = useState('')
  const eskiKutu = useRef<HTMLInputElement>(null)

  const bitir = (degisti: boolean) => {
    if (secenek?.sonuc) secenek.sonuc(degisti)
    else if (degisti) tostGoster({ mesaj: t('Sifre.Degisti'), onem: 'basari' })
    kapat()
  }

  const kaydet = () =>
    void (async () => {
      const hata = sifreDenetle(eski, yeni, tekrar)
      if (hata) {
        is.bantGoster(hata, 'uyari')
        return
      }
      const ok = await is.tekYazim(() => sifreDegistir(eski, yeni))
      setEski('')
      if (!ok) {
        eskiKutu.current?.focus()
        return
      }
      setYeni('')
      setTekrar('')
      bitir(true)
    })()

  return (
    <HesapPenceresi
      baslik={t('Sifre.Baslik')}
      aciklama={t(zorunlu ? 'Sifre.ZorunluAciklama' : 'Sifre.Aciklama')}
      kapat={() => bitir(false)}
      is={is}
      genislik={440}
      yukseklik={400}
      dugmeler={zorunlu ? { tamam: true } : { tamam: true, iptal: true }}
      tamamMetni={t('Sifre.Degistir')}
      kabul={kaydet}
      altIcerik={
        zorunlu ? (
          <SetDugme onClick={() => bitir(false)} disabled={is.mesgul}>
            {t('Sifre.OturumuKapat')}
          </SetDugme>
        ) : undefined
      }
    >
      <FormAlani etiket={t('Sifre.Eski')} zorunlu>
        <KasaAlan
          olcu="form"
          ref={eskiKutu}
          type="password"
          data-ilk-odak="1"
          value={eski}
          onChange={(e) => setEski(e.target.value)}
          ipucu={t(zorunlu ? 'Sifre.EskiIpucuZorunlu' : 'Sifre.EskiIpucu')}
          aria-label={t('Sifre.Eski')}
        />
      </FormAlani>
      <FormAlani etiket={t('Sifre.Yeni')} zorunlu>
        <KasaAlan olcu="form" type="password" value={yeni} onChange={(e) => setYeni(e.target.value)} ipucu={t('Sifre.YeniIpucu', SIFRE_EN_AZ)} aria-label={t('Sifre.Yeni')} />
      </FormAlani>
      <FormAlani etiket={t('Sifre.Tekrar')} zorunlu>
        <KasaAlan olcu="form" type="password" value={tekrar} onChange={(e) => setTekrar(e.target.value)} aria-label={t('Sifre.Tekrar')} />
      </FormAlani>
    </HesapPenceresi>
  )
}
