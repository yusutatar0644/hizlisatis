// PROFİLİM (Hızlı Satış `ProfilDialog`, 480×470): oturum sahibinin kendi kartı. Kullanıcı adı,
// rol ve son giriş salt görünür; ad soyad (zorunlu) ve cep telefonu yazılır. E-posta burada
// yazılmaz (G70): doğrulanmamış adres "Doğrula", doğrulanmış adres "Değiştir" ile kod akışına
// girer. Alt şeritten şifre değiştirilir. Kart TanStack Query ile iner (G33).
import { KasaAlan, SetDugme, type Onem } from '@/bilesen'
import { rolAdi } from '@/govde/ayar/kullanici'
import { profilGirdisi, sonGirisMetni } from '@/govde/oturum/profil'
import { FormAlani } from '@/kabuk/arka-ofis/ortak/FormAlani'
import { useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak/is-durumu'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { EpostaDogrulamaPenceresi } from '@/kabuk/giris/EpostaDogrulamaPenceresi'
import { hataYakala } from '@/kabuk/hata/hata-yakalayici'
import { useOturum } from '@/kabuk/oturum/baglam'
import { oturumQk } from '@/kabuk/oturum/oturum-qk'
import { t } from '@/metin'
import { profilGetir, profilGuncelle, type ProfilKarti } from '@/tel/api/oturum/oturum'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { HesapPenceresi } from './HesapPenceresi'
import SifreDegistirPenceresi from './SifreDegistirPenceresi'

const ROZET_RENGI: Record<'basari' | 'uyari', string> = { basari: 'var(--tb-success)', uyari: 'var(--tb-warning)' }

function Deger({ metin }: { metin: string }) {
  return <div style={{ minHeight: 24, display: 'flex', alignItems: 'center', color: 'var(--tb-text-primary)', overflowWrap: 'anywhere' }}>{metin}</div>
}

export default function ProfilPenceresi({ kapat }: PencereOzellikleri) {
  const oturum = useOturum()
  const qc = useQueryClient()
  const is = useArkaOfisIsi()
  const sorgu = useQuery({ queryKey: oturumQk.profil(), queryFn: profilGetir, staleTime: 0, retry: false })
  const [kart, setKart] = useState<ProfilKarti | null>(null)
  const [adSoyad, setAdSoyad] = useState('')
  const [cepTel, setCepTel] = useState('')
  const [alt, setAlt] = useState<'eposta' | 'sifre' | null>(null)
  const adKutu = useRef<HTMLInputElement>(null)
  const bantGoster = is.bantGoster

  // İlk yükleme: kart forma bir kez dolar (sonraki tazeleme yazılmamış değişikliği ezmez).
  useEffect(() => {
    if (!sorgu.data || kart) return
    setKart(sorgu.data)
    setAdSoyad(sorgu.data.adSoyad)
    setCepTel(sorgu.data.cepTel)
    queueMicrotask(() => adKutu.current?.focus())
  }, [sorgu.data, kart])

  useEffect(() => {
    if (sorgu.error) bantGoster(sorgu.error instanceof Error ? sorgu.error.message : String(sorgu.error), 'hata' as Onem)
  }, [sorgu.error, bantGoster])

  const kaydet = () =>
    void (async () => {
      if (!kart) return
      let girdi
      try {
        girdi = profilGirdisi(adSoyad, cepTel)
      } catch (e) {
        // Girdi doğrulaması: bildirilmez (Y7), bantta uyarıdır.
        bantGoster(e instanceof Error ? e.message : String(e), 'uyari')
        return
      }
      const kutu: { k?: ProfilKarti } = {}
      const ok = await is.tekYazim(async () => {
        kutu.k = await profilGuncelle(girdi)
      })
      if (!ok || !kutu.k) return
      qc.setQueryData(oturumQk.profil(), kutu.k)
      void oturum.tazele().catch((e: unknown) => hataYakala(e, 'ProfilPenceresi.kaydet'))
      kapat()
    })()

  const eposta = kart?.eposta ?? ''
  const dogrulandi = kart?.epostaDogrulandi ?? false
  const dogrula = eposta.length > 0 && !dogrulandi
  const rozet: 'basari' | 'uyari' = dogrulandi ? 'basari' : 'uyari'

  return (
    <>
      <HesapPenceresi
        baslik={t('Profil.Baslik')}
        aciklama={t('Profil.Aciklama')}
        kapat={kapat}
        is={{ ...is, mesgul: is.mesgul || sorgu.isLoading }}
        genislik={480}
        yukseklik={470}
        dugmeler={{ tamam: true, iptal: true }}
        tamamMetni={t('tb.Common.Save')}
        kabul={kaydet}
        altIcerik={
          <SetDugme onClick={() => setAlt('sifre')} disabled={is.mesgul}>
            {t('Cmd.SifreDegistir')}
          </SetDugme>
        }
      >
        <FormAlani etiket={t('Giris.Kullanici')}>
          <Deger metin={kart?.kullaniciAdi ?? ''} />
        </FormAlani>
        <FormAlani etiket={t('Kullanici.Rol')}>
          <Deger metin={kart ? rolAdi(kart.rolTipi) : ''} />
        </FormAlani>
        <FormAlani etiket={t('Profil.SonGiris')}>
          <Deger metin={kart ? sonGirisMetni(kart.sonGiris) : ''} />
        </FormAlani>
        <FormAlani etiket={t('Kullanici.AdSoyad')} zorunlu>
          <KasaAlan olcu="form" ref={adKutu} value={adSoyad} onChange={(e) => setAdSoyad(e.target.value)} aria-label={t('Kullanici.AdSoyad')} data-ilk-odak="1" />
        </FormAlani>
        <FormAlani etiket={t('Musteri.Email')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span data-profil-eposta="" style={{ color: 'var(--tb-text-primary)', overflowWrap: 'anywhere' }}>
              {kart ? (eposta.length > 0 ? eposta : '—') : ''}
            </span>
            {eposta.length > 0 && (
              <span data-profil-dogrulama={rozet} style={{ fontSize: 12, color: ROZET_RENGI[rozet] }}>
                {t(dogrulandi ? 'Eposta.Dogrulandi.Rozet' : 'Eposta.Dogrulanmadi.Rozet')}
              </span>
            )}
            <span style={{ flex: 1 }} />
            <SetDugme onClick={() => setAlt('eposta')} disabled={!kart || is.mesgul} style={{ minWidth: 96 }}>
              {t(dogrula ? 'Eposta.Dogrula' : 'Eposta.Degistir')}
            </SetDugme>
          </div>
        </FormAlani>
        <FormAlani etiket={t('Kullanici.CepTel')}>
          <KasaAlan olcu="form" value={cepTel} onChange={(e) => setCepTel(e.target.value)} aria-label={t('Kullanici.CepTel')} />
        </FormAlani>
      </HesapPenceresi>
      {alt === 'eposta' && kart && (
        <EpostaDogrulamaPenceresi
          adim="onerilen"
          degisiklik={!dogrula}
          kartEposta={kart.eposta}
          maskeliEposta=""
          bitti={(s, d) => {
            setAlt(null)
            if (s !== 'dogrulandi') return
            const yeniAdres = d?.kullanici?.eposta || kart.eposta
            setKart({ ...kart, eposta: yeniAdres, epostaDogrulandi: true })
            bantGoster(t('Eposta.Dogrulandi'), 'basari')
            void oturum.tazele().catch((e: unknown) => hataYakala(e, 'ProfilPenceresi.eposta'))
          }}
        />
      )}
      {alt === 'sifre' && (
        <SifreDegistirPenceresi
          kapat={() => setAlt(null)}
          secenek={{
            sonuc: (degisti) => {
              if (degisti) bantGoster(t('Sifre.Degisti'), 'basari')
            },
          }}
        />
      )}
    </>
  )
}
