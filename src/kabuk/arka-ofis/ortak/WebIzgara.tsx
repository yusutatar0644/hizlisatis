// Web ızgarası (Hızlı Satış `WebIzgara`): setin ızgarasının (`Izgara`) çevresindeki çerçeve.
//
// - ARAÇ ÇUBUĞU (10,6 dolgu, alt kenar, Toolbar zemin, en az 32): solda seçime bağlı eylemler
//   ("Sil (N)", "Düzelt"); sağda "Dışa Aktar" menüsü (CSV · Excel), sütun seçici ve "Tablo
//   Özellikleri" (Tabloda Ara, yoğunluk, Reset).
// - IZGARA: Müşteri Seç ölçüsünde (rahat 38 satır, 15'lik yazı); onay kutulu seçim — satıra tıklamak
//   o satırı seçer, kutu çoklu seçer, başlıktaki kutu tümünü.
// - DURUM ÇUBUĞU (12,8 dolgu, üst kenar): "N kayıt · M seçili"; sunucu sayfalamasında sağda
//   « ‹ sayfa / son › » — toplam tek sayfaya sığıyorsa çizilmez.
// Çerçeve köşe 10, 1 px Border, Grid.Surface zemin.
import { Izgara, Simge, type IzgaraSutunu, type IzgaraYogunlugu } from '@/bilesen'
import type { RowData } from '@tanstack/react-table'
import { disaAktarimDosyasi, type DisaAktarimTablosu } from '@/govde/arka-ofis/ortak/disa-aktar'
import { t } from '@/metin'
import { useMemo, useState, type ReactNode } from 'react'
import './arka-ofis.css'
import { MenuDugmesi, type MenuOgesi } from './MenuDugmesi'

export interface WebIzgaraSutunu<T extends RowData> extends IzgaraSutunu<T> {
  /** Dışa aktarım ve Tabloda Ara metni; verilmezse sütun dışa aktarılmaz/aranmaz. */
  metin?: (satir: T) => string
  /** Başlangıçta gizli (sütun seçiciden açılır). */
  gizli?: boolean
  /** Dışa aktarımdaki başlık (başlık metin değilse). */
  baslikMetni?: string
}

export interface Sayfalama {
  sayfa: number
  toplam: number
  sayfaBoyu: number
  sayfaIstendi: (sayfa: number) => void
}

export interface WebIzgaraOzellikleri<T extends RowData> {
  veri: readonly T[]
  sutunlar: readonly WebIzgaraSutunu<T>[]
  satirKimligi: (satir: T) => string
  secili: string | null
  seciliDegisti: (kimlik: string | null, satir: T | null) => void
  etkinlestir?: (satir: T) => void
  /** Onay kutulu seçim; kapalıysa kutu sütunu çizilmez. Varsayılan açık. */
  secimli?: boolean
  /** Çoklu seçim (kutular); verilmezse ızgara kendisi tutar. */
  coklu?: ReadonlySet<string>
  cokluDegisti?: (kimlikler: Set<string>) => void
  /** Araç çubuğunun solu. */
  secimEylemleri?: ReactNode
  /** Dışa aktarım dosya adı (uzantısız). */
  dosyaAdi: string
  sayfalama?: Sayfalama
  bos?: ReactNode
  'aria-label'?: string
}

/** Dışa aktarım dosyasını kaydeder: köprüde dosya kanalı varsa onunla, yoksa tarayıcı indirmesiyle. */
export async function dosyaKaydet(ad: string, veri: Uint8Array, uzanti: string): Promise<boolean> {
  const kopru = (window.hizlipos as Partial<typeof window.hizlipos> | undefined)?.dosya
  if (kopru) return kopru.kaydet(`${ad}.${uzanti}`, veri, uzanti)
  const url = URL.createObjectURL(new Blob([veri as BlobPart]))
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = `${ad}.${uzanti}`
    a.click()
    return true
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
}

const YOGUNLUKLAR: Array<[IzgaraYogunlugu, 'WebIzgara.Sikisik' | 'WebIzgara.Normal' | 'WebIzgara.Genis']> = [
  ['sik', 'WebIzgara.Sikisik'],
  ['normal', 'WebIzgara.Normal'],
  ['rahat', 'WebIzgara.Genis'],
]

const trSayi = (n: number) => n.toLocaleString('tr-TR')

export function WebIzgara<T extends RowData>({
  veri,
  sutunlar,
  satirKimligi,
  secili,
  seciliDegisti,
  etkinlestir,
  secimli = true,
  coklu: dCoklu,
  cokluDegisti,
  secimEylemleri,
  dosyaAdi,
  sayfalama,
  bos,
  'aria-label': ariaEtiketi,
}: WebIzgaraOzellikleri<T>) {
  const [iCoklu, setICoklu] = useState<Set<string>>(new Set())
  const coklu = dCoklu ?? iCoklu
  const cokluYaz = (s: Set<string>) => (cokluDegisti ? cokluDegisti(s) : setICoklu(s))
  const [gizli, setGizli] = useState<Set<string>>(() => new Set(sutunlar.filter(s => s.gizli).map(s => s.kimlik)))
  const [yogunluk, setYogunluk] = useState<IzgaraYogunlugu>('rahat')
  const [araAcik, setAraAcik] = useState(false)
  const [aranan, setAranan] = useState('')

  const gorunenSutunlar = sutunlar.filter(s => !gizli.has(s.kimlik))
  const suzulmus = useMemo(() => {
    const a = aranan.trim().toLocaleLowerCase('tr-TR')
    if (!araAcik || !a) return veri
    return veri.filter(r => gorunenSutunlar.some(s => s.metin?.(r).toLocaleLowerCase('tr-TR').includes(a)))
  }, [veri, aranan, araAcik, gorunenSutunlar])

  const tumSecili = suzulmus.length > 0 && suzulmus.every(r => coklu.has(satirKimligi(r)))
  const kutuSutunu: WebIzgaraSutunu<T> = {
    kimlik: '__secim',
    genislik: 40,
    boyutlanir: false,
    hiza: 'orta',
    baslik: (
      <input
        type="checkbox"
        className="ao-izgara-kutu"
        aria-label="Tümünü seç"
        checked={tumSecili}
        onChange={() => cokluYaz(tumSecili ? new Set() : new Set(suzulmus.map(satirKimligi)))}
      />
    ),
    deger: r => {
      const k = satirKimligi(r)
      return (
        <input
          type="checkbox"
          className="ao-izgara-kutu"
          aria-label="Seç"
          checked={coklu.has(k)}
          onClick={e => e.stopPropagation()}
          onChange={() => {
            const y = new Set(coklu)
            if (y.has(k)) y.delete(k)
            else y.add(k)
            cokluYaz(y)
          }}
        />
      )
    },
  }
  const izgaraSutunlari = secimli ? [kutuSutunu, ...gorunenSutunlar] : gorunenSutunlar

  const disaAktar = async (excel: boolean) => {
    const disa = gorunenSutunlar.filter(s => s.metin)
    const tablo: DisaAktarimTablosu = {
      basliklar: disa.map(s => s.baslikMetni ?? (typeof s.baslik === 'string' ? s.baslik : s.kimlik)),
      satirlar: suzulmus.map(r => disa.map(s => s.metin!(r))),
    }
    const d = disaAktarimDosyasi(tablo, excel)
    await dosyaKaydet(dosyaAdi, d.veri, d.uzanti)
  }

  const sutunMenusu = (): MenuOgesi[] =>
    sutunlar
      .filter(s => s.baslikMetni || typeof s.baslik === 'string')
      .map(s => ({
        metin: s.baslikMetni ?? String(s.baslik),
        isaretli: !gizli.has(s.kimlik),
        acikKalsin: true,
        tik: () =>
          setGizli(g => {
            const y = new Set(g)
            if (y.has(s.kimlik)) y.delete(s.kimlik)
            else y.add(s.kimlik)
            return y
          }),
      }))

  const ozellikMenusu = (): MenuOgesi[] => [
    { tur: 'baslik', metin: t('WebIzgara.TabloOzellikleri') },
    { tur: 'ayrac' },
    { metin: t('WebIzgara.TablodaAra'), simge: 'Magnify', isaretli: araAcik, tik: () => setAraAcik(a => !a) },
    { tur: 'ayrac' },
    { tur: 'baslik', metin: t('WebIzgara.Yogunluk') },
    ...YOGUNLUKLAR.map(([y, a]): MenuOgesi => ({ metin: t(a), simge: 'ViewSequentialOutline', isaretli: yogunluk === y, tik: () => setYogunluk(y) })),
    { tur: 'ayrac' },
    {
      metin: t('WebIzgara.Reset'),
      simge: 'Restore',
      tik: () => {
        setYogunluk('rahat')
        setGizli(new Set(sutunlar.filter(s => s.gizli).map(s => s.kimlik)))
        setAraAcik(false)
        setAranan('')
      },
    },
  ]

  const satirSayisi = sayfalama && sayfalama.sayfaBoyu > 0 ? sayfalama.toplam : suzulmus.length
  const seciliSayisi = coklu.size > 0 ? coklu.size : secili ? 1 : 0
  const sonSayfa = sayfalama && sayfalama.sayfaBoyu > 0 ? Math.max(1, Math.ceil(sayfalama.toplam / sayfalama.sayfaBoyu)) : 1
  const sayfaGit = (h: number) => {
    if (!sayfalama) return
    const hedef = Math.min(Math.max(1, h), sonSayfa)
    if (hedef !== sayfalama.sayfa) sayfalama.sayfaIstendi(hedef)
  }
  const sayfaDugmesi = (metin: string, ipucu: string, hedef: number, etkin: boolean) => (
    <button type="button" className="tb-dugme" title={ipucu} aria-label={ipucu} disabled={!etkin} onClick={() => sayfaGit(hedef)} style={{ padding: '1px 6px', minWidth: 0, fontSize: 12 }}>
      {metin}
    </button>
  )

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: '1 1 auto',
        minHeight: 0,
        borderRadius: 10,
        border: '1px solid var(--tb-border)',
        overflow: 'hidden',
        background: 'var(--tb-grid-surface)',
      }}
    >
      <div style={{ flex: 'none', padding: '6px 10px', borderBottom: '1px solid var(--tb-border)', background: 'var(--tb-toolbar)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', minHeight: 32, alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>{secimEylemleri}</div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <MenuDugmesi
              icerik={
                <>
                  <Simge ad="Download" boyut={14} />
                  <span>{t('WebIzgara.DisaAktar')}</span>
                </>
              }
              style={{ padding: '4px 10px' }}
              ogeler={[
                { metin: t('WebIzgara.Csv'), tik: () => void disaAktar(false) },
                { metin: t('WebIzgara.Excel'), tik: () => void disaAktar(true) },
              ]}
            />
            <MenuDugmesi icerik={<Simge ad="ViewColumnOutline" boyut={16} />} title={t('WebIzgara.SutunSecici')} style={{ width: 32, height: 32, padding: 0, justifyContent: 'center' }} ogeler={sutunMenusu} />
            <MenuDugmesi icerik={<Simge ad="TuneVariant" boyut={16} />} title={t('WebIzgara.TabloOzellikleri')} style={{ width: 32, height: 32, padding: 0, justifyContent: 'center' }} ogeler={ozellikMenusu} />
          </div>
        </div>
        {araAcik && (
          <input
            className="tb-girdi"
            autoFocus
            value={aranan}
            placeholder={t('WebIzgara.TablodaAra')}
            onChange={e => setAranan(e.target.value)}
            style={{ marginTop: 6, width: '100%', height: 28, padding: '0 8px', border: '1px solid var(--tb-control-border)', borderRadius: 3, background: 'var(--tb-input)', color: 'inherit' }}
          />
        )}
      </div>
      <Izgara
        veri={suzulmus}
        sutunlar={izgaraSutunlari}
        satirKimligi={satirKimligi}
        secili={secili}
        seciliDegisti={seciliDegisti}
        etkinlestir={etkinlestir}
        yogunluk={yogunluk}
        yaziBoyu={15}
        kutulu={secimli}
        bos={bos}
        aria-label={ariaEtiketi}
        style={{ flex: '1 1 auto', minHeight: 0, border: 0, borderRadius: 0 }}
      />
      <div style={{ flex: 'none', padding: '8px 12px', borderTop: '1px solid var(--tb-border)', background: 'var(--tb-toolbar)', display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center' }}>
        <div data-izgara-durum="" style={{ fontSize: 13, color: 'var(--tb-text-secondary)' }}>
          <b style={{ fontWeight: 600 }}>{trSayi(satirSayisi)}</b> {t('WebIzgara.Kayit')}
          {seciliSayisi > 0 && (
            <>
              {' · '}
              <b style={{ fontWeight: 600 }}>{trSayi(seciliSayisi)}</b> {t('WebIzgara.Secili')}
            </>
          )}
        </div>
        {sayfalama && sayfalama.sayfaBoyu > 0 && sayfalama.toplam > sayfalama.sayfaBoyu && (
          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            {sayfaDugmesi('«', t('WebIzgara.IlkSayfa'), 1, sayfalama.sayfa > 1)}
            {sayfaDugmesi('‹', t('WebIzgara.OncekiSayfa'), sayfalama.sayfa - 1, sayfalama.sayfa > 1)}
            <span style={{ fontSize: 12, margin: '0 4px' }}>
              {trSayi(sayfalama.sayfa)} / {trSayi(sonSayfa)}
            </span>
            {sayfaDugmesi('›', t('WebIzgara.SonrakiSayfa'), sayfalama.sayfa + 1, sayfalama.sayfa < sonSayfa)}
            {sayfaDugmesi('»', t('WebIzgara.SonSayfa'), sonSayfa, sayfalama.sayfa < sonSayfa)}
          </div>
        )}
      </div>
    </div>
  )
}
