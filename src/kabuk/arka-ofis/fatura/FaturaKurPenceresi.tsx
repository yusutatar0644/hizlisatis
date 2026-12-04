// Fatura kurunu değiştir (Hızlı Satış `FaturaKurDialog`, 768×640): kayıtlı faturanın genel ve satır
// kurları revizyon kilitli ayrı komutla değişir. Kaynak bağlı satırın kuru kilitlidir; gerekçe
// zorunludur. Yazım tek seferdir; yazıldıktan sonra Uygula kapanır. Kural
// `@/govde/arka-ofis/fatura/fatura-kur-komutu`, tel `@/tel/api/arka-ofis/fatura/fatura-kur`.
import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KasaAlan, TAMAM_IPTAL, paraCoz } from '@/bilesen'
import { t } from '@/metin'
import { ArkaOfisPenceresi, DogrulamaHatasi, FormAlani, useArkaOfisIsi } from '../ortak'
import { faturaKurTaslagi, faturaKurunuUygula, type FaturaKurTaslagi } from '@/govde/arka-ofis/fatura/fatura-kur-komutu'
import { faturaKurApi, paraAdlari } from '@/tel/api/arka-ofis/fatura/fatura-kur'
import { CokSatirliKutu } from './parcalar'
import { YAZIM_KOKLERI, qk } from '@/tel/api/arka-ofis/fatura/qk'

export interface FaturaKurOzellikleri {
  uid: string
  /** Kur değiştirildiyse true. */
  kapat: (degisti: boolean) => void
}

interface Yuklu {
  taslak: FaturaKurTaslagi
  adlar: Map<number, string>
}

/** Kanonik kur → kutu metni (ondalık virgül; C# `KurMetni`). */
const kurMetni = (kur: string) => kur.replace('.', ',')

export default function FaturaKurPenceresi({ uid, kapat }: FaturaKurOzellikleri) {
  const is = useArkaOfisIsi()
  const istemci = useQueryClient()
  const sorgu = useQuery({
    queryKey: qk.kurTaslagi(uid),
    queryFn: async (): Promise<Yuklu> => {
      const okuma = await faturaKurApi.getInvoice({ uid })
      if (!okuma.item) throw new Error('Fatura bulunamadı.')
      if (okuma.item.uid !== uid || (okuma.item.documentRevision ?? 0n) <= 0n) throw new Error('Fatura kimliği veya revizyonu okunamadı.')
      const taslak = faturaKurTaslagi(okuma.item)
      const adlar = await paraAdlari()
      const paralar = [...taslak.genel.map(k => k.paraKodu), ...taslak.satirlar.map(k => k.paraKodu)]
      if (paralar.some(p => !adlar.get(p)?.trim())) throw new DogrulamaHatasi(t('FaturaKur.ParaEksik'))
      return { taslak, adlar }
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  const [genel, setGenel] = useState<string[]>([])
  const [satirlar, setSatirlar] = useState<string[]>([])
  const [gerekce, setGerekce] = useState('')
  const [yazildi, setYazildi] = useState(false)
  const yazildiRef = useRef(false)
  const veri = sorgu.data

  const { bantGoster } = is
  useEffect(() => {
    if (!veri) return
    setGenel(veri.taslak.genel.map(k => kurMetni(k.kur)))
    setSatirlar(veri.taslak.satirlar.map(k => kurMetni(k.kur)))
  }, [veri])
  useEffect(() => {
    if (!sorgu.error) return
    const e = sorgu.error
    bantGoster(e.message, e.name === 'DogrulamaHatasi' ? 'uyari' : 'hata')
  }, [sorgu.error, bantGoster])

  const kurOku = (metin: string) => {
    const d = paraCoz(metin)
    if (d === null) throw new DogrulamaHatasi(t('FaturaKur.Gecersiz'))
    return d
  }

  const uygula = async () => {
    if (!veri || yazildiRef.current) return
    const ok = await is.tekYazim(async () => {
      const taslak: FaturaKurTaslagi = {
        ...veri.taslak,
        genel: veri.taslak.genel.map((k, i) => ({ ...k, kur: kurOku(genel[i] ?? '') })),
        satirlar: veri.taslak.satirlar.map((k, i) => (k.kilitli ? k : { ...k, kur: kurOku(satirlar[i] ?? '') })),
      }
      await faturaKurunuUygula(taslak, gerekce, () => {
        yazildiRef.current = true
        setYazildi(true)
        for (const kok of YAZIM_KOKLERI) void istemci.invalidateQueries({ queryKey: kok })
      }, faturaKurApi)
    })
    if (ok) kapat(true)
  }

  const kapatGuvenli = () => kapat(yazildiRef.current)

  return (
    <ArkaOfisPenceresi
      baslik={t('FaturaKur.Baslik')}
      kapat={kapatGuvenli}
      is={is}
      genislik={768}
      yukseklik={640}
      dugmeler={TAMAM_IPTAL}
      tamamMetni={t('FaturaKur.Uygula')}
      tamamEtkin={!!veri && !yazildi}
      kabul={() => void uygula()}
    >
      {veri && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span>{veri.taslak.fatura.docNum}</span>
          <span>{t('FaturaKur.Genel')}</span>
          {veri.taslak.genel.map((k, i) => (
            <FormAlani key={`g${k.paraKodu}`} etiket={t('FaturaKur.Para', veri.adlar.get(k.paraKodu) ?? '')}>
              <KasaAlan
                olcu="form"
                aria-label={t('FaturaKur.Para', veri.adlar.get(k.paraKodu) ?? '')}
                value={genel[i] ?? ''}
                disabled={k.paraKodu === 1}
                onChange={e => {
                  const v = e.target.value
                  setGenel(g => g.map((x, j) => (j === i ? v : x)))
                }}
              />
            </FormAlani>
          ))}
          <span>{t('FaturaKur.Satirlar')}</span>
          {veri.taslak.satirlar.map((s, i) => (
            <div key={s.lineUid} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span>{`${s.ad} · ${veri.adlar.get(s.paraKodu) ?? ''}`}</span>
              <KasaAlan
                olcu="form"
                aria-label={s.ad}
                value={satirlar[i] ?? ''}
                disabled={s.kilitli}
                onChange={e => {
                  const v = e.target.value
                  setSatirlar(g => g.map((x, j) => (j === i ? v : x)))
                }}
              />
            </div>
          ))}
          <FormAlani etiket={t('FaturaKur.Gerekce')} zorunlu alan="FaturaKur.Gerekce">
            <CokSatirliKutu
              aria-label={t('FaturaKur.Gerekce')}
              maxLength={500}
              value={gerekce}
              onChange={e => setGerekce(e.target.value)}
            />
          </FormAlani>
        </div>
      )}
    </ArkaOfisPenceresi>
  )
}
