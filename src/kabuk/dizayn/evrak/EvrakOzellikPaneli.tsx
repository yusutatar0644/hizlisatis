// EVRAK ÖZELLİK PANELİ (Hızlı Satış `EvrakOzellikNesneleri` + tasarımcının sağ paneli) — seçime uyan
// özellikler: öğe → türünün özellikleri; kalem tablosu → seçili kolon ya da tablonun kendisi; bant →
// bant yüksekliği; seçim yok → belge (sayfa ve kenarlar). Altında tablo seçiliyken kolon listesi,
// seçime göre not ve öğe düğmeleri (Resmi değiştir · Kopyala · Sil). Izgaranın her yazımı birleşik
// geri al adımıdır (`ozellikYaz`). Sayfa Boyutu'nda rulo seçimi tasarıma yazılmaz: pencere sorar.
import {
  EVRAK_SAYFA_SECENEKLERI,
  kolonOzeti,
  kolonSatiri,
  SIGDIR_SECENEKLERI,
  TABLO,
  type EvrakTasarimcisi,
} from '@/govde/dizayn/evrak-tasarimcisi'
import { ruloDestekleniyorMu } from '@/govde/evrak/rulo'
import { evrakAlanlari, kalemAlanlari, type EvrakElemani, type EvrakTasarim } from '@/govde/evrak/tasarim'
import { t } from '@/metin'
import { BolumBasligi, Dugme, Kutucuk, type Secenek } from '../ortak/kontroller'
import { buyuk, m as metin, td } from '../ortak/metin'
import { OzellikIzgarasi, type OzellikAlani, type OzellikGrubu } from '../ortak/OzellikIzgarasi'
import { HIZA_SECENEKLERI } from '../ortak/SatirEditoru'

/** Rulo sayfa seçimi (değerler gövdenin `sayfaTipi`'dir). */
export const RULO_SAYFALARI = ['rulo58', 'rulo80'] as const
export type RuloSayfasi = (typeof RULO_SAYFALARI)[number]

/** "Rulo 58 mm" / "Rulo 80 mm". */
export function ruloSayfaMetni(s: RuloSayfasi): string {
  return metin(s === 'rulo58' ? 'EvrakTasarim.Sayfa.Rulo58' : 'EvrakTasarim.Sayfa.Rulo80')
}

const EVRAK_HIZALARI: readonly Secenek<'sol' | 'orta' | 'sag'>[] = HIZA_SECENEKLERI.map((h) => ({
  deger: h.deger.toLowerCase() as 'sol' | 'orta' | 'sag',
  metin: h.metin,
}))

const kat = (anahtar: string) => metin('Category.' + anahtar)
const oz = (anahtar: string) => metin('EtiketTasarim.Oz.' + anahtar)

export interface EvrakOzellikPaneliOzellikleri {
  m: EvrakTasarimcisi
  saltOkunur: boolean
  /** Kolon başlığı boşken alan adı yerine başlık olduğu gibi gösterilir (makbuz). */
  baslikOlduguGibi: boolean
  /** Sayfa Boyutu'nda rulo seçildi (karar pencerenin). */
  ruloIste: (sayfa: RuloSayfasi) => void
  /** Seçili resim öğesinin resmini değiştirir. */
  resmiDegistir: () => void
}

function belgeGruplari(m: EvrakTasarimcisi, ruloIste: (s: RuloSayfasi) => void): OzellikGrubu[] {
  const t = m.tasarim
  const sayfalar: Secenek[] = [...EVRAK_SAYFA_SECENEKLERI]
  if (ruloDestekleniyorMu(m.tip)) for (const s of RULO_SAYFALARI) sayfalar.push({ deger: s, metin: ruloSayfaMetni(s) })
  const kenar = (anahtar: string, alan: 'kenarUstMm' | 'kenarAltMm' | 'kenarSolMm' | 'kenarSagMm'): OzellikAlani => ({
    tur: 'sayi',
    anahtar: 'belge.' + alan,
    etiket: td('EvrakTasarim.Oz.' + anahtar),
    deger: t[alan],
    min: 0,
    yaz: (v) => m.ozellikYaz('belge.' + alan, (x) => (x[alan] = v)),
  })
  return [
    {
      kategori: kat('EvrakSayfa'),
      alanlar: [
        {
          tur: 'secim',
          anahtar: 'belge.sayfaTipi',
          etiket: td('EvrakTasarim.Oz.SayfaBoyutu'),
          deger: t.sayfaTipi,
          secenekler: sayfalar,
          yaz: (v) => {
            if (v === 'rulo58' || v === 'rulo80') return ruloIste(v)
            m.ozellikYaz('belge.sayfaTipi', (x) => (x.sayfaTipi = v === 'A5' ? 'A5' : 'A4'))
          },
        },
        kenar('UstKenar', 'kenarUstMm'),
        kenar('AltKenar', 'kenarAltMm'),
        kenar('SolKenar', 'kenarSolMm'),
        kenar('SagKenar', 'kenarSagMm'),
      ],
    },
  ]
}

function tabloGruplari(m: EvrakTasarimcisi): OzellikGrubu[] {
  const tb = m.tasarim.tablo
  const sayi = (anahtar: string, alan: 'satirYukMm' | 'baslikYukMm' | 'satirFontPt' | 'baslikFontPt'): OzellikAlani => ({
    tur: 'sayi',
    anahtar: 'tablo.' + alan,
    etiket: td('EvrakTasarim.Oz.' + anahtar),
    deger: tb[alan],
    min: 0,
    yaz: (v) => m.ozellikYaz('tablo.' + alan, (x) => (x.tablo[alan] = v)),
  })
  return [
    {
      kategori: kat('EvrakTablo'),
      alanlar: [
        sayi('SatirYuk', 'satirYukMm'),
        sayi('BaslikYuk', 'baslikYukMm'),
        sayi('SatirYazi', 'satirFontPt'),
        sayi('BaslikYazi', 'baslikFontPt'),
        {
          tur: 'onay',
          anahtar: 'tablo.izgara',
          etiket: td('EvrakTasarim.Oz.SatirAyraci'),
          deger: tb.izgara,
          yaz: (v) => m.ozellikYaz('tablo.izgara', (x) => (x.tablo.izgara = v)),
        },
      ],
    },
  ]
}

function kolonGruplari(m: EvrakTasarimcisi): OzellikGrubu[] {
  const k = m.seciliKolon
  if (!k) return []
  const yaz = (alan: string, f: () => void) => m.ozellikYaz(`kolon.${k.id}.${alan}`, f)
  return [
    {
      kategori: kat('EvrakKolon'),
      alanlar: [
        {
          tur: 'secim',
          anahtar: 'kolon.alan',
          etiket: td('EvrakTasarim.Oz.KalemAlani'),
          deger: k.alan,
          secenekler: kalemAlanlari(m.tip).map((a) => ({ deger: a.key, metin: a.ad })),
          yaz: (v) => yaz('alan', () => (k.alan = v)),
        },
        { tur: 'metin', anahtar: 'kolon.baslik', etiket: td('EvrakTasarim.Oz.KolonBasligi'), deger: k.baslik, yaz: (v) => yaz('baslik', () => (k.baslik = v)) },
        { tur: 'sayi', anahtar: 'kolon.genislik', etiket: td('EvrakTasarim.Oz.KolonGenisligi'), deger: k.genislikMm, min: 1, yaz: (v) => yaz('genislik', () => (k.genislikMm = v)) },
        {
          tur: 'secim',
          anahtar: 'kolon.hiza',
          etiket: oz('Hiza'),
          deger: k.hiza,
          secenekler: EVRAK_HIZALARI,
          yaz: (v) => yaz('hiza', () => (k.hiza = v as 'sol' | 'orta' | 'sag')),
        },
      ],
    },
  ]
}

function elemanGruplari(m: EvrakTasarimcisi, e: EvrakElemani): OzellikGrubu[] {
  const yaz = (alan: string, f: () => void) => m.ozellikYaz(`eleman.${e.id}.${alan}`, f)
  const sayi = (anahtar: string, deger: number, f: (v: number) => void, min?: number): OzellikAlani => ({
    tur: 'sayi',
    anahtar: 'eleman.' + anahtar,
    etiket: oz(anahtar),
    deger,
    min,
    yaz: (v) => yaz(anahtar, () => f(v)),
  })
  const renk = (anahtar: string, deger: string, f: (v: string) => void, bosOlabilir = false): OzellikAlani => ({
    tur: 'renk',
    anahtar: 'eleman.' + anahtar,
    etiket: oz(anahtar),
    deger,
    bosOlabilir,
    yaz: (v) => yaz(anahtar, () => f(v)),
  })
  const konum: OzellikGrubu = {
    kategori: kat('EtiketKonum'),
    alanlar: [
      sayi('X', e.x, (v) => (e.x = v)),
      sayi('Y', e.y, (v) => (e.y = v)),
      sayi('Genislik', e.w, (v) => (e.w = v), 0.2),
      sayi('Yukseklik', e.h, (v) => (e.h = v), 0.2),
    ],
  }
  const icerik: OzellikAlani[] = []
  let gorunum: OzellikAlani[] = []
  switch (e.tur) {
    case 'alan':
    case 'metin':
      if (e.tur === 'alan') {
        const el = e
        icerik.push(
          {
            tur: 'secim',
            anahtar: 'eleman.BelgeAlani',
            etiket: td('EvrakTasarim.Oz.BelgeAlani'),
            deger: el.alan,
            secenekler: evrakAlanlari(m.tip).map((a) => ({ deger: a.key, metin: a.ad })),
            yaz: (v) => yaz('alan', () => (el.alan = v)),
          },
          { tur: 'metin', anahtar: 'eleman.OnEk', etiket: oz('OnEk'), deger: el.onEk, yaz: (v) => yaz('onEk', () => (el.onEk = v)) },
          { tur: 'metin', anahtar: 'eleman.SonEk', etiket: oz('SonEk'), deger: el.sonEk, yaz: (v) => yaz('sonEk', () => (el.sonEk = v)) },
        )
      } else {
        const el = e
        icerik.push({ tur: 'metin', anahtar: 'eleman.Metin', etiket: oz('Metin'), deger: el.metin, yaz: (v) => yaz('metin', () => (el.metin = v)) })
      }
      gorunum = [
        sayi('YaziPt', e.fontPt, (v) => (e.fontPt = v), 1),
        { tur: 'secim', anahtar: 'eleman.Hiza', etiket: oz('Hiza'), deger: e.hiza, secenekler: EVRAK_HIZALARI, yaz: (v) => yaz('hiza', () => (e.hiza = v as 'sol' | 'orta' | 'sag')) },
        { tur: 'onay', anahtar: 'eleman.Kalin', etiket: oz('Kalin'), deger: e.kalin, yaz: (v) => yaz('kalin', () => (e.kalin = v)) },
        { tur: 'onay', anahtar: 'eleman.Italik', etiket: oz('Italik'), deger: e.italik, yaz: (v) => yaz('italik', () => (e.italik = v)) },
        renk('Renk', e.renk, (v) => (e.renk = v)),
      ]
      break
    case 'kutu':
      gorunum = [
        sayi('CizgiMm', e.kalinlikMm, (v) => (e.kalinlikMm = v), 0),
        sayi('KoseMm', e.koseMm, (v) => (e.koseMm = v), 0),
        renk('CizgiRengi', e.renk, (v) => (e.renk = v)),
        renk('Dolgu', e.dolgu, (v) => (e.dolgu = v), true),
      ]
      break
    case 'cizgi':
      gorunum = [renk('Renk', e.renk, (v) => (e.renk = v))]
      break
    case 'resim':
      gorunum = [
        {
          tur: 'secim',
          anahtar: 'eleman.Sigdir',
          etiket: oz('Sigdir'),
          deger: e.sigdir === 'uzat' ? 'uzat' : 'oran',
          secenekler: SIGDIR_SECENEKLERI,
          yaz: (v) => yaz('sigdir', () => (e.sigdir = v === 'uzat' ? 'uzat' : 'oran')),
        },
      ]
      break
    case 'barkod':
      // Barkod öğesi bu tasarımcının araç kutusunda yoktur (Hızlı Satış'ta da ızgarası yoktur).
      return []
  }
  const gruplar: OzellikGrubu[] = []
  if (icerik.length > 0) gruplar.push({ kategori: kat('EtiketIcerik'), alanlar: icerik })
  gruplar.push(konum)
  if (gorunum.length > 0) gruplar.push({ kategori: kat('EtiketGorunum'), alanlar: gorunum })
  return gruplar
}

function bantGruplari(m: EvrakTasarimcisi, bant: 'baslik' | 'toplam' | 'dipnot'): OzellikGrubu[] {
  const b = m.tasarim.bantlar[bant]
  return [
    {
      kategori: kat('EvrakBant'),
      alanlar: [
        {
          tur: 'sayi',
          anahtar: 'bant.' + bant,
          etiket: td('EvrakTasarim.Oz.BantYuksekligi'),
          deger: b.yukMm,
          min: 1,
          yaz: (v) => m.ozellikYaz('bant.' + bant, (x: EvrakTasarim) => (x.bantlar[bant].yukMm = v)),
        },
      ],
    },
  ]
}

export function EvrakOzellikPaneli({ m, saltOkunur, baslikOlduguGibi, ruloIste, resmiDegistir }: EvrakOzellikPaneliOzellikleri) {
  const e = m.secili
  const bant = m.seciliBant
  const tabloMu = bant === TABLO
  const kolon = m.seciliKolon

  let baslik: string
  let gruplar: OzellikGrubu[]
  if (e) {
    baslik = t('EvrakTasarim.ElemanOzellikleri')
    gruplar = elemanGruplari(m, e)
  } else if (tabloMu && kolon) {
    baslik = t('EvrakTasarim.KolonOzellikleri')
    gruplar = kolonGruplari(m)
  } else if (tabloMu) {
    baslik = t('EvrakTasarim.Bant.tablo')
    gruplar = tabloGruplari(m)
  } else if (bant !== null) {
    baslik = t('EvrakTasarim.BantOzellikleri', td('EvrakTasarim.BantAdi.' + bant))
    gruplar = bantGruplari(m, bant)
  } else {
    baslik = t('EvrakTasarim.BelgeOzellikleri')
    gruplar = belgeGruplari(m, ruloIste)
  }
  const not = e || tabloMu ? '' : bant !== null ? t('EvrakTasarim.BantNotu') : t('EvrakTasarim.BelgeNotu')
  const tasiyor = m.kolonlarTasiyor

  return (
    <div
      data-evrak-ozellikleri
      style={{ width: 330, flex: 'none', paddingLeft: 10, marginLeft: 8, borderLeft: '1px solid var(--tb-border)', display: 'flex', flexDirection: 'column', minHeight: 0, boxSizing: 'border-box' }}
    >
      <BolumBasligi style={{ marginBottom: 6 }}>{buyuk(baslik)}</BolumBasligi>
      <div style={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto' }}>
        {gruplar.length > 0 && <OzellikIzgarasi key={(e?.id ?? '') + (kolon?.id ?? '') + String(bant)} gruplar={gruplar} disabled={saltOkunur} />}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {tabloMu && (
          <div data-kolonlar style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ fontSize: 12, fontWeight: 600 }}>{t('EvrakTasarim.Kolonlar')}</div>
              <div data-kolon-ozeti style={{ marginLeft: 'auto', fontSize: 10, fontWeight: tasiyor ? 700 : 400, opacity: tasiyor ? 1 : 0.7 }}>
                {kolonOzeti(m.tasarim)}
              </div>
            </div>
            {tasiyor && <div style={{ padding: '4px 8px', borderRadius: 6, fontSize: 10, color: 'var(--tb-danger)' }}>{t('EvrakTasarim.KolonTasiyor')}</div>}
            <div role="listbox" style={{ maxHeight: 220, overflow: 'auto', border: '1px solid var(--tb-border)', borderRadius: 3 }}>
              {m.tasarim.tablo.kolonlar.map((k) => (
                <div
                  key={k.id}
                  role="option"
                  aria-selected={k.id === m.seciliKolonId}
                  data-kolon={k.id}
                  onClick={() => !saltOkunur && m.kolonSec(k.id)}
                  style={{ padding: '5px 8px', fontSize: 12, cursor: 'pointer', background: k.id === m.seciliKolonId ? 'var(--tb-grid-row-selected)' : undefined }}
                >
                  {kolonSatiri(m.tip, k, baslikOlduguGibi)}
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <Dugme simge="ChevronUp" ipucu={t('EvrakTasarim.KolonSola')} disabled={saltOkunur || !kolon} tik={() => kolon && m.kolonTasi(kolon.id, -1)} />
              <Dugme simge="ChevronDown" ipucu={t('EvrakTasarim.KolonSaga')} disabled={saltOkunur || !kolon} tik={() => kolon && m.kolonTasi(kolon.id, 1)} />
              <Dugme simge="TrashCanOutline" tur="tehlike" ipucu={t('EvrakTasarim.KolonSil')} disabled={saltOkunur || !kolon} tik={() => kolon && m.kolonSil(kolon.id)} />
              <Dugme simge="Plus" metin={t('EvrakTasarim.KolonEkle')} disabled={saltOkunur} tik={() => m.kolonEkle()} />
            </div>
          </div>
        )}
        {not && (
          <Kutucuk>
            <div data-not style={{ fontSize: 11, opacity: 0.8 }}>
              {not}
            </div>
          </Kutucuk>
        )}
        {e && bant !== null && bant !== TABLO && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {e.tur === 'resim' && <Dugme simge="ImageEditOutline" metin={t('EvrakTasarim.ResmiDegistir')} disabled={saltOkunur} tik={resmiDegistir} />}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <Dugme simge="ContentCopy" metin={t('EvrakTasarim.Kopyala')} disabled={saltOkunur} tik={() => m.elemanKopyala(bant, e.id)} style={{ justifyContent: 'center' }} />
              <Dugme simge="TrashCanOutline" metin={t('EvrakTasarim.Sil')} tur="tehlike" disabled={saltOkunur} tik={() => m.elemanSil(bant, e.id)} style={{ justifyContent: 'center' }} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
