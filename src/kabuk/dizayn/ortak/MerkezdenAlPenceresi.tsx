// MERKEZDEN AL (Hızlı Satış `MerkezdenAlDialog`) — tasarımcının o anki türündeki merkez tasarımları
// listelenir (başlık, güncelleme). Satır seçilince tasarım `MerkezGetir` ile alınır ve tasarımcının
// KENDİ çizicisiyle örnek veriyle sağda önizlenir. "Al" pencereyi kapatır; tasarımı tasarımcı yeni ve
// kaydedilmemiş şablon olarak açar (kaydedilmemiş iş sorusu oradadır). Daha yeni düzen sürümü ya da
// bozuk tasarım önizleme yerinde nedeniyle yazar ve "Al" kapalı kalır. Hata pencereyi kapatmaz.
import { Diyalog, EylemDugmesi, KasaSimgeleri, MesgulKatmani, Simge } from '@/bilesen'
import { kunyeYeniMi, MERKEZ_BOZUK_MESAJI } from '@/govde/dizayn/merkez-denetimi'
import { YENI_SURUM_MESAJI } from '@/govde/ortak/sablon-surumu'
import { MesajBandi, type BantDurumu } from '@/kabuk/arka-ofis/ortak'
import { t } from '@/metin'
import { merkezHataMetni, merkezSablonlari, merkezSablonu, qk, type MerkezSablonu, type MerkezTasarimi } from '@/tel/api/dizayn/sablon'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { tarihSaat } from './metin'

/** Tasarımcının önizleyicisinin sonucu: görsel ya da alınamama nedeni. */
export type MerkezOnizlemesi = { gorsel: ReactNode } | { hata: string }

export interface MerkezdenAlOzellikleri {
  /** Tasarımcının o anki türü (tel `kind`). */
  tur: string
  /** Türün kullanıcı adı (başlıkta). */
  turAdi: string
  /** Tasarımcı ailesinin tanıdığı en yüksek düzen sürümü. */
  enYuksek: number
  /** Tasarım JSON'u → görsel ya da ret nedeni. */
  onizle: (tasarim: string) => MerkezOnizlemesi
  kapat: () => void
  al: (t: MerkezTasarimi) => void
}

type Onizleme = { tur: 'bos' } | { tur: 'yukleniyor' } | { tur: 'gorsel'; gorsel: ReactNode } | { tur: 'hata'; mesaj: string }

export function MerkezdenAlPenceresi({ tur, turAdi, enYuksek, onizle, kapat, al }: MerkezdenAlOzellikleri) {
  const liste = useQuery({ queryKey: qk.merkez(tur), queryFn: () => merkezSablonlari(tur), staleTime: 0, retry: false })
  const sablonlar: MerkezSablonu[] = liste.data ?? []
  const [band, setBand] = useState<BantDurumu | null>(null)
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [baslik, setBaslik] = useState<string | null>(null)
  const [onizleme, setOnizleme] = useState<Onizleme>({ tur: 'bos' })
  const [secilen, setSecilen] = useState<MerkezTasarimi | null>(null)
  const [getiriyor, setGetiriyor] = useState(false)
  const sira = useRef(0)
  const listeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (liste.error) setBand({ mesaj: merkezHataMetni(liste.error), onem: 'hata' })
  }, [liste.error])

  const temizle = (b: string | null) => {
    setSecilen(null)
    setBaslik(b)
    setOnizleme(b === null ? { tur: 'bos' } : { tur: 'yukleniyor' })
  }

  const reddet = (mesaj: string) => {
    setSecilen(null)
    setOnizleme({ tur: 'hata', mesaj })
  }

  const sec = async (kunye: MerkezSablonu): Promise<void> => {
    const s = ++sira.current
    setSeciliUid(kunye.uid)
    temizle(kunye.baslik)
    if (kunyeYeniMi(kunye, enYuksek)) return reddet(YENI_SURUM_MESAJI)
    let tasarim: MerkezTasarimi
    setGetiriyor(true)
    try {
      tasarim = await merkezSablonu(kunye.uid)
    } catch (e) {
      if (s === sira.current) reddet(merkezHataMetni(e))
      return
    } finally {
      setGetiriyor(false)
    }
    if (s !== sira.current) return
    if (tasarim.sablon.tur.length > 0 && tasarim.sablon.tur !== tur) return reddet(MERKEZ_BOZUK_MESAJI)
    if (kunyeYeniMi(tasarim.sablon, enYuksek)) return reddet(YENI_SURUM_MESAJI)
    let o: MerkezOnizlemesi
    try {
      o = onizle(tasarim.tasarim)
    } catch {
      o = { hata: MERKEZ_BOZUK_MESAJI }
    }
    if ('hata' in o) return reddet(o.hata)
    // Künyenin başlığı listedekidir (Getir yanıtında boş gelebilir).
    setSecilen({ tasarim: tasarim.tasarim, sablon: { ...kunye, duzenSurumu: Math.max(kunye.duzenSurumu, tasarim.sablon.duzenSurumu) } })
    setOnizleme({ tur: 'gorsel', gorsel: o.gorsel })
  }

  const yenile = async () => {
    setBand(null)
    sira.current++
    setSeciliUid(null)
    temizle(null)
    await liste.refetch()
  }

  const kabulEt = () => {
    if (!secilen) return
    al(secilen)
    kapat()
  }

  const tus = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      kapat()
    } else if (e.key === 'Enter' && secilen) {
      e.preventDefault()
      e.stopPropagation()
      kabulEt()
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && sablonlar.length > 0 && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault()
      const i = sablonlar.findIndex((x) => x.uid === seciliUid)
      const yeni = e.key === 'ArrowDown' ? Math.min(sablonlar.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1)
      if (yeni !== i) void sec(sablonlar[yeni]!)
    }
  }

  useEffect(() => {
    if (sablonlar.length > 0) listeRef.current?.focus()
  }, [sablonlar.length])

  const kart = { borderRadius: 10, border: '1px solid var(--tb-border)', overflow: 'hidden', background: 'var(--tb-grid-surface)', minHeight: 0 } as const

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('MerkezSablon.Baslik', turAdi)}
      aciklama={t('MerkezSablon.Aciklama')}
      genislik={1040}
      yukseklik={700}
      enAzGenislik={820}
      enAzYukseklik={520}
      altSerit={false}
      kaydir={false}
      vazgec={kapat}
    >
      <div data-merkezden-al onKeyDown={tus} style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
        <MesajBandi bant={band} kapat={() => setBand(null)} style={{ marginBottom: 10 }} />
        <div style={{ display: 'grid', gridTemplateColumns: '5fr 6fr', gap: 12, flex: '1 1 auto', minHeight: 0 }}>
          <div style={{ ...kart, display: 'flex', flexDirection: 'column' }}>
            {sablonlar.length > 0 ? (
              <div ref={listeRef} tabIndex={0} role="listbox" style={{ flex: '1 1 auto', overflow: 'auto', outline: 'none', fontSize: 15 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '260px 150px', background: 'var(--tb-grid-header)', fontSize: 12, fontWeight: 600, borderBottom: '1px solid var(--tb-divider)' }}>
                  <div style={{ padding: '8px 10px' }}>{t('MerkezSablon.Kolon.Baslik')}</div>
                  <div style={{ padding: '8px 10px' }}>{t('MerkezSablon.Kolon.Guncelleme')}</div>
                </div>
                {sablonlar.map((s) => {
                  const secili = s.uid === seciliUid
                  return (
                    <div
                      key={s.uid}
                      role="option"
                      aria-selected={secili}
                      data-merkez-satiri={s.uid}
                      onClick={() => void sec(s)}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '260px 150px',
                        minHeight: 44,
                        alignItems: 'center',
                        borderBottom: '1px solid var(--tb-divider)',
                        cursor: 'pointer',
                        background: secili ? 'var(--tb-grid-row-selected)' : undefined,
                      }}
                    >
                      <div style={{ padding: '0 10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.baslik}</div>
                      <div style={{ padding: '0 10px' }}>{tarihSaat(s.guncellenme)}</div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div style={{ margin: 'auto', padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <Simge ad="CloudOutline" boyut={40} style={{ color: 'var(--tb-text-placeholder)' }} />
                <div style={{ color: 'var(--tb-text-secondary)', textAlign: 'center' }}>{t('MerkezSablon.Bos')}</div>
              </div>
            )}
          </div>
          <div style={{ ...kart, background: 'var(--tb-surface-sunken)', display: 'flex', flexDirection: 'column', padding: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {baslik === null ? t('MerkezSablon.Onizleme') : t('MerkezSablon.OnizlemeBaslik', baslik)}
            </div>
            <div data-merkez-onizleme style={{ flex: '1 1 auto', overflow: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {onizleme.tur === 'bos' && <div style={{ margin: '24px 8px 0', textAlign: 'center', color: 'var(--tb-text-secondary)' }}>{t('MerkezSablon.OnizlemeBos')}</div>}
              {onizleme.tur === 'hata' && (
                <div data-merkez-ret style={{ margin: '24px 8px 0', maxWidth: 420, textAlign: 'center', fontSize: 14, color: 'var(--tb-danger)' }}>
                  {onizleme.mesaj}
                </div>
              )}
              {onizleme.tur === 'gorsel' && onizleme.gorsel}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', margin: '10px 4px 0', fontSize: 12, color: 'var(--tb-text-secondary)' }}>
          <div style={{ flex: '1 1 auto' }}>{t('MerkezSablon.SonucSayisi', sablonlar.length)}</div>
          <div>{t('MerkezSablon.KlavyeIpucu')}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <EylemDugmesi simge="Refresh" metin={t('MerkezSablon.Yenile')} onClick={() => void yenile()} />
          <div style={{ flex: '1 1 auto' }} />
          <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('MerkezSablon.Vazgec')} onClick={kapat} />
          <EylemDugmesi simge={KasaSimgeleri.Sec} metin={t('MerkezSablon.Al')} tur="onay" disabled={!secilen} onClick={kabulEt} />
        </div>
        <MesgulKatmani gorunur={liste.isFetching || getiriyor} />
      </div>
    </Diyalog>
  )
}
