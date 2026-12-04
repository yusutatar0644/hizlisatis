// E-POSTA DOĞRULAMA (G70; Hızlı Satış `EpostaDogrulamaDialog`, 480×470) — dört kip:
//   · e-posta girişi (kartta adres yok): ertelenmez, yalnız "Oturumu kapat";
//   · doğrulama zorunlu: yalnız "Oturumu kapat";
//   · doğrulama önerisi (Standart seviyede doğrulanmamış sistem yöneticisi): "Sonra";
//   · profilden adres değişikliği: "İptal".
// Akış: adres → "Kodu gönder" → altı haneli kod → "Doğrula". Adres karta ancak kod doğrulanınca
// yazılır. Yeniden gönderim sunucunun verdiği süre kadar bekler. Hata nedeni sabit koddan okunur
// (G35); kod hiçbir yere yazılmaz (G68).
import { KasaAlan, SetDugme } from '@/bilesen'
import { epostaBicimiGecerli, epostaBorclu, gidenEposta, kodTemizle, dakikaYuvarla, KOD_UZUNLUGU, type EpostaAdimi, type KodGonderimi } from '@/govde/oturum/eposta'
import { epostaKilitli, epostaVarsayilanSonuc, type EpostaPencereSonucu } from '@/govde/oturum/giris-akisi'
import { FormAlani } from '@/kabuk/arka-ofis/ortak/FormAlani'
import { useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak/is-durumu'
import { HesapPenceresi } from '@/kabuk/hesap/HesapPenceresi'
import { t } from '@/metin'
import { epostaDogrula, epostaKoduGonder, type EpostaDogrulamaSonucu } from '@/tel/api/oturum/oturum'
import { useRef, useState } from 'react'
import { useGeriSayim } from './geri-sayim-kanca'

export interface EpostaDogrulamaOzellikleri {
  /** Sunucunun istediği adım; `degisiklik` ise yok sayılır. */
  adim: EpostaAdimi
  /** Profilden adres değişikliği (vazgeçilebilir). */
  degisiklik?: boolean
  /** Karttaki adres (doğrulamada kutuya hazır gelir). */
  kartEposta: string
  /** Sunucunun maskeli adresi (zorunlu doğrulama açıklaması). */
  maskeliEposta: string
  /** Pencere kapandı: nasıl kapandığı ve doğrulandıysa sunucunun sonucu. */
  bitti: (sonuc: EpostaPencereSonucu, dogrulama?: EpostaDogrulamaSonucu) => void
}

function aciklama(adim: EpostaAdimi, degisiklik: boolean, maskeli: string): string {
  if (degisiklik) return t('Eposta.DegistirAciklama')
  if (adim === 'giris') return t('Eposta.GirisAciklama')
  if (adim === 'onerilen') return t('Eposta.OneriAciklama')
  return maskeli.length > 0 ? t('Eposta.ZorunluAciklamaAdresli', maskeli) : t('Eposta.ZorunluAciklama')
}

export function EpostaDogrulamaPenceresi({ adim, degisiklik = false, kartEposta, maskeliEposta, bitti }: EpostaDogrulamaOzellikleri) {
  const kilitli = epostaKilitli(adim, degisiklik)
  const is = useArkaOfisIsi()
  // Doğrulamada karttaki adres hazır gelir; girişte ve değişiklikte kutu boştur.
  const [eposta, setEposta] = useState(() => (!degisiklik && adim !== 'giris' ? kartEposta : ''))
  const [kod, setKod] = useState('')
  const [durum, setDurum] = useState('')
  const [gonderildi, setGonderildi] = useState(false)
  const sayim = useGeriSayim()
  const epostaKutu = useRef<HTMLInputElement>(null)
  const kodKutu = useRef<HTMLInputElement>(null)
  const kapandi = useRef(false)

  const kapan = (s: EpostaPencereSonucu, d?: EpostaDogrulamaSonucu) => {
    if (kapandi.current) return
    kapandi.current = true
    bitti(s, d)
  }

  const gonder = async () => {
    if (sayim.kalan > 0) return
    const adres = eposta.trim()
    if (!epostaBicimiGecerli(adres)) {
      is.alanUyarisi(t('Eposta.AdresGecersiz'), 'eposta')
      epostaKutu.current?.focus()
      return
    }
    const kutu: { g?: KodGonderimi } = {}
    const ok = await is.tekYazim(async () => {
      kutu.g = await epostaKoduGonder(gidenEposta(adres, kartEposta, degisiklik))
    })
    const gonderim = kutu.g
    if (!ok || !gonderim) return
    setGonderildi(true)
    is.bantGoster(gonderim.maskeliEposta.length > 0 ? t('Eposta.Gonderildi', gonderim.maskeliEposta) : t('Eposta.GonderildiAdressiz'), 'bilgi')
    setDurum(gonderim.sureSn > 0 ? t('Eposta.KodSuresi', dakikaYuvarla(gonderim.sureSn)) : '')
    sayim.baslat(gonderim.yenidenGonderSn)
    setKod('')
    kodKutu.current?.focus()
  }

  const dogrula = async () => {
    if (kodTemizle(kod) === null) {
      is.alanUyarisi(t('Eposta.KodEksik', KOD_UZUNLUGU), 'kod')
      kodKutu.current?.focus()
      return
    }
    const kutu: { s?: EpostaDogrulamaSonucu } = {}
    const ok = await is.tekYazim(async () => {
      kutu.s = await epostaDogrula(kodTemizle(kod)!)
    })
    setKod('')
    const sonuc = kutu.s
    if (!ok || !sonuc) {
      kodKutu.current?.focus()
      return
    }
    // Adım kapanmadıysa (adres girildi ama seviye ayrıca kod istiyor) pencere açık kalır.
    if (!degisiklik && epostaBorclu(sonuc.adim)) {
      is.bantGoster(t('Eposta.HalaGerekli'), 'uyari')
      return
    }
    kapan('dogrulandi', sonuc)
  }

  const gonderMetni = sayim.kalan > 0 ? t('Eposta.YenidenGonderSayac', sayim.kalan) : t(gonderildi ? 'Eposta.YenidenGonder' : 'Eposta.KoduGonder')
  const epostaDolu = eposta.trim().length > 0

  return (
    <HesapPenceresi
      baslik={t(degisiklik ? 'Eposta.DegistirBaslik' : 'Eposta.Baslik')}
      aciklama={aciklama(adim, degisiklik, maskeliEposta)}
      kapat={() => kapan(epostaVarsayilanSonuc(adim, degisiklik))}
      is={is}
      genislik={480}
      yukseklik={470}
      dugmeler={kilitli ? { tamam: true } : { tamam: true, iptal: true }}
      tamamMetni={t('Eposta.Dogrula')}
      iptalMetni={kilitli ? undefined : degisiklik ? t('tb.Common.Cancel') : t('Eposta.Sonra')}
      kabul={() => void dogrula()}
      altIcerik={
        kilitli ? (
          <SetDugme onClick={() => kapan('oturumKapat')} disabled={is.mesgul}>
            {t('Sifre.OturumuKapat')}
          </SetDugme>
        ) : undefined
      }
    >
      <FormAlani etiket={t('Musteri.Email')} zorunlu ipucu={t('Eposta.AdresIpucu')} alan="eposta">
        <KasaAlan
          olcu="form"
          ref={epostaKutu}
          type="email"
          data-ilk-odak={epostaDolu ? undefined : '1'}
          value={eposta}
          ipucu="ad@firma.com"
          aria-label={t('Musteri.Email')}
          onChange={(e) => {
            setEposta(e.target.value)
            is.alanDegisti('eposta')
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            void gonder()
          }}
        />
      </FormAlani>
      <SetDugme data-ilk-odak={epostaDolu ? '1' : undefined} style={{ alignSelf: 'flex-start', minWidth: 180 }} disabled={sayim.kalan > 0 || is.mesgul} onClick={() => void gonder()}>
        {gonderMetni}
      </SetDugme>
      {durum && <div style={{ fontSize: 12, opacity: 0.75, overflowWrap: 'anywhere' }}>{durum}</div>}
      <FormAlani etiket={t('Eposta.Kod')} zorunlu ipucu={t('Eposta.KodIpucu', KOD_UZUNLUGU)} alan="kod">
        <KasaAlan
          olcu="form"
          ref={kodKutu}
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
    </HesapPenceresi>
  )
}
