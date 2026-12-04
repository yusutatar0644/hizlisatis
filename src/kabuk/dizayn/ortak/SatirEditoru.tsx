// FİŞ SATIR EDİTÖRÜ (Hızlı Satış `FisSatirEditoru`) — satır tabanlı fiş modelinin ortak düzenleyicisi:
// solda satır ekleme araç kutusu, ortada üç bant (Üst Bilgi · Kalemler/Satırlar · Alt Bilgi), sağda
// seçili satırın özellikleri, Kolonlar satırının kolon listesi, değişken paleti, uyarılar ve canlı
// önizleme. Satış/iade/askı/değişim fişi tasarımcısı ve makbuz/evrak tasarımcılarının RULO kipi aynı
// editörü kullanır; durum gövdededir (`SatirTasarimcisi`), editör yalnız çizer ve olayı iletir (Y3).
// Önizleme satış fişinde eş aralıklı metin, rulo kipinde doğrudan baskının rasteridir.
import { Simge, type Onem, type SimgeAdi } from '@/bilesen'
import { type FisBantTuru, type FisHizalama, type FisSatir, type FisSatirTipi } from '@/govde/fis/cizim/fis-sablon'
import { odemeSatirli, ruloBasilabilirMm } from '@/govde/fis/cizim/rulo-belge'
import { ruloResimKaynagi } from '@/govde/fis/cizim/rulo-resim'
import { FIS_BANTLARI, SatirTasarimcisi, satirEtiketi, satirIsareti, type FisAlan } from '@/govde/dizayn/satir-tasarimcisi'
import { ResimHatasi } from '@/govde/ortak/sablon-resim'
import { t } from '@/metin'
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { AracDugmesi, BolumBasligi, Dugme, Kutu, Kutucuk, Secim, type Secenek } from './kontroller'
import { buyuk, td } from './metin'
import { OzellikIzgarasi, type OzellikAlani, type OzellikGrubu } from './OzellikIzgarasi'
import { resimDosyasiSec, resimKodla } from './resim-dosyasi'
import { RuloOnizleme } from './RuloOnizleme'
import { useTasarimci } from './tasarimci-kancasi'

const MONO = 'Consolas, Menlo, monospace'
const VARSAYILAN_DPI = 203

/** Hızlı Satış'ın hizalama açılır listesi (`FisOzellikNesneleri.Hizalar`): ekranda düz yazılı üç seçenek. */
export const HIZA_SECENEKLERI: readonly Secenek<FisHizalama>[] = [
  { deger: 'Sol', metin: 'Sol' },
  { deger: 'Orta', metin: 'Orta' },
  { deger: 'Sag', metin: 'Sağ' },
]

const BANT_ANAHTARI: Record<FisBantTuru, string> = { ust: 'Ust', kalemler: 'Kalemler', alt: 'Alt' }

/** Satır tipinin araç kutusu simgesi (`FisSatirEditoru.TipSimgesi`). */
export function tipSimgesi(tip: FisSatirTipi): SimgeAdi {
  switch (tip) {
    case 'Ayrac':
      return 'BorderHorizontal'
    case 'Bosluk':
      return 'Minus'
    case 'Barkod':
      return 'Barcode'
    case 'Kolonlar':
      return 'TableColumn'
    case 'VergiKirilimi':
      return 'Percent'
    case 'OdemeDokumu':
      return 'CashMultiple'
    case 'Resim':
      return 'ImageOutline'
    case 'Karekod':
      return 'Qrcode'
    default:
      return 'FormatText'
  }
}

function hizaSimgesi(h: FisHizalama): SimgeAdi {
  return h === 'Orta' ? 'FormatAlignCenter' : h === 'Sag' ? 'FormatAlignRight' : 'FormatAlignLeft'
}

/** Satır başına küçük simge düğmesi (subtle, 14'lük simge, 4 dolgu); tehlikede yalnız simge kırmızı. */
function KucukDugme({ simge, ipucu, tik, etkin = true, tehlike }: { simge: SimgeAdi; ipucu: string; tik: () => void; etkin?: boolean; tehlike?: boolean }) {
  return (
    <button
      type="button"
      className="tb-dugme"
      data-tur="sade"
      title={ipucu}
      aria-label={ipucu}
      disabled={!etkin}
      onClick={(e) => {
        e.stopPropagation()
        tik()
      }}
      style={{ padding: 4, minWidth: 0, minHeight: 0, color: tehlike ? 'var(--tb-danger)' : undefined }}
    >
      <Simge ad={simge} boyut={14} />
    </button>
  )
}

export interface SatirEditoruOzellikleri {
  m: SatirTasarimcisi
  /** Kullanıcıya mesaj (pencerenin bandı). */
  bildir: (mesaj: string, onem: Onem) => void
  /** Sağ panelin en üstündeki alan (rulo kipinin yazıcı bölümü). */
  ustAlan?: ReactNode
  /** Şablon yokken ortada görünen metin. */
  bosMetin?: string
  /** Düzenleme kapalı (daha yeni sürümün şablonu). */
  saltOkunur?: boolean
  /** Rulo önizlemesinin dpi'si ve "örnek dpi" notu; verilmezse 203 örnek. */
  onizlemeDpi?: () => { dpi: number; ornek: boolean }
  /** Resim dosyası kaynağı (test); verilmezse sistemin dosya seçicisi açılır. */
  resimDosyasi?: () => Promise<Blob | null>
}

export function SatirEditoru({ m, bildir, ustAlan, bosMetin, saltOkunur = false, onizlemeDpi, resimDosyasi }: SatirEditoruOzellikleri) {
  useTasarimci(m)
  const odak = useRef<FisAlan>('Sol')
  const bildirRef = useRef(bildir)
  bildirRef.current = bildir
  useEffect(() => {
    m.reddedildi = (g) => bildirRef.current(g, 'uyari')
    return () => {
      m.reddedildi = null
    }
  }, [m])

  const sablon = m.sablon
  const satir = m.seciliSatir
  const secimAnahtari = m.secim ? `${m.secim.bant}:${m.secim.satir}` : ''
  useEffect(() => {
    odak.current = 'Sol'
  }, [secimAnahtari])

  const mm = sablon?.genislikMm ?? 80
  const sutunNotu = t(m.ruloMu ? 'FisTasarim.SutunNotuRulo' : 'FisTasarim.SutunNotu', m.sutun, mm, ruloBasilabilirMm(mm))
  const cikti = useMemo(() => m.onizleme(), [m, sablon])

  const yerTutucuEkle = (belirtec: string) => {
    if (m.yerTutucuEkle(belirtec, odak.current)) return
    if (!m.seciliSatir) bildir(t('FisTasarim.OnceMetinSatiri'), 'bilgi')
  }

  const seciliSatiriSil = () => {
    const s = m.secim
    if (s) m.satirSil(s.bant, s.satir)
  }

  const resimSec = async () => {
    let dosya: Blob | null
    try {
      dosya = await (resimDosyasi ?? resimDosyasiSec)()
    } catch {
      return
    }
    if (!dosya) return
    try {
      const diger = m.digerResimler().reduce((a, r) => a + r.length, 0)
      const r = await resimKodla(dosya, diger)
      m.resimAyarla(r.veri)
    } catch (e) {
      bildir(e instanceof ResimHatasi ? e.message : String(e), 'uyari')
    }
  }

  // ── Uyarılar ──
  const uyarilar: string[] = []
  for (const h of m.hatalar()) uyarilar.push(t('FisTasarim.Uyari.Hata', h))
  const bilinmeyen = m.bilinmeyenler()
  if (bilinmeyen.length > 0) uyarilar.push(t('FisTasarim.Uyari.Bilinmeyen', bilinmeyen.join('; ')))
  const kirpilan = m.kirpilanlar()
  if (kirpilan.length > 0) uyarilar.push(t('FisTasarim.Uyari.Kirpilan', kirpilan.join(', ')))

  // ── Not ──
  let not = ''
  if (!satir) not = t('FisTasarim.Not.SecimYok')
  else
    switch (satir.tip) {
      case 'Barkod':
      case 'Ayrac':
      case 'Bosluk':
      case 'Kolonlar':
      case 'VergiKirilimi':
      case 'OdemeDokumu':
      case 'Karekod':
        not = td('FisTasarim.Not.' + satir.tip)
        break
      case 'Resim':
        not = !satir.resim
          ? t('FisTasarim.Not.ResimYok')
          : ruloResimKaynagi(satir.resim) === null
            ? t('FisTasarim.Not.ResimOkunamadi')
            : t('FisTasarim.Not.Resim')
        break
      case 'Metin':
        not = satir.sag.length > 0 ? t('FisTasarim.Not.SolKirpilir') : ''
        break
    }

  const metinMi = satir?.tip === 'Metin' || satir?.tip === 'Karekod'
  const kolonlarMi = satir?.tip === 'Kolonlar'

  const sinir: CSSProperties = { borderColor: 'var(--tb-border)', borderStyle: 'solid', borderWidth: 0 }

  return (
    <div data-satir-editoru style={{ display: 'flex', flex: '1 1 auto', minHeight: 0, minWidth: 0 }}>
      {/* ── Sol: satır ekle ── */}
      <div style={{ ...sinir, width: 170, flex: 'none', padding: '0 8px 0 0', marginRight: 8, borderRightWidth: 1, display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: '1 1 auto', minHeight: 0, overflow: 'auto' }}>
          <BolumBasligi style={{ margin: '0 0 4px 4px' }}>{buyuk(t('FisTasarim.SatirEkle'))}</BolumBasligi>
          {m.araclar.map((tip) => (
            <AracDugmesi key={tip} simge={tipSimgesi(tip)} metin={td('FisTasarim.Arac.' + tip)} tik={() => m.aracEkle(tip)} disabled={!sablon || saltOkunur} />
          ))}
          <Kutucuk style={{ marginTop: 8 }}>
            <div style={{ fontSize: 10, opacity: 0.75 }}>{t('FisTasarim.AracIpucu')}</div>
          </Kutucuk>
        </div>
        <Kutucuk>
          <div data-sutun-notu style={{ fontSize: 10, opacity: 0.75 }}>
            {sutunNotu}
          </div>
        </Kutucuk>
      </div>

      {/* ── Orta: bant şeritleri ── */}
      <div style={{ flex: '1 1 auto', minWidth: 0, overflow: 'auto', background: 'var(--tb-surface-sunken)' }}>
        {sablon ? (
          <div style={{ padding: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 680, margin: '0 auto', pointerEvents: saltOkunur ? 'none' : undefined }}>
              {FIS_BANTLARI.map((bant) => (
                <BantKarti key={bant} m={m} bant={bant} />
              ))}
            </div>
          </div>
        ) : (
          <Kutucuk style={{ margin: '64px auto 24px', maxWidth: 420, background: 'var(--tb-surface)' }}>
            <div style={{ fontSize: 13, textAlign: 'center' }}>{bosMetin ?? t('FisTasarim.TasarimYok')}</div>
          </Kutucuk>
        )}
      </div>

      {/* ── Sağ: özellikler + kolonlar + palet + uyarılar + önizleme ── */}
      <div style={{ ...sinir, width: 380, flex: 'none', padding: '0 0 0 10px', marginLeft: 8, borderLeftWidth: 1, overflow: 'auto', boxSizing: 'border-box' }}>
        <div style={{ marginRight: 14, display: 'flex', flexDirection: 'column' }}>
          {ustAlan && <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{ustAlan}</div>}
          <BolumBasligi style={{ marginBottom: 6 }}>{buyuk(t(satir ? 'FisTasarim.SatirOzellikleri' : 'FisTasarim.SatirSeciliDegil'))}</BolumBasligi>
          {not.length > 0 && (
            <Kutucuk style={{ marginBottom: 8 }}>
              <div data-not style={{ fontSize: 11 }}>
                {not}
              </div>
            </Kutucuk>
          )}
          {satir && <SatirOzellikleri key={secimAnahtari + satir.tip} m={m} satir={satir} saltOkunur={saltOkunur} odak={(a) => (odak.current = a)} />}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            {kolonlarMi && satir && <KolonBolumu m={m} satir={satir} saltOkunur={saltOkunur} />}
            {satir?.tip === 'Resim' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <Dugme simge="ImageOutline" metin={t('FisTasarim.ResimSec')} tik={() => void resimSec()} disabled={saltOkunur} style={{ justifyContent: 'center' }} />
                <Dugme simge="ImageRemoveOutline" metin={t('FisTasarim.ResimKaldir')} tik={() => m.resimKaldir()} disabled={saltOkunur} style={{ justifyContent: 'center' }} />
              </div>
            )}
            {(metinMi || kolonlarMi) && (
              <div data-palet style={{ display: 'flex', flexDirection: 'column', gap: 2, opacity: saltOkunur ? 0.6 : 1 }}>
                <div style={{ fontSize: 11, fontWeight: 600 }}>{t('FisTasarim.Degiskenler')}</div>
                <div style={{ fontSize: 10, opacity: 0.7 }}>{t('FisTasarim.DegiskenlerIpucu')}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: 4 }}>
                  {m.palet().map((p) => (
                    <button
                      key={p.belirtec}
                      type="button"
                      className="tb-dugme"
                      data-tur="sade"
                      disabled={saltOkunur}
                      title={'[' + p.belirtec + ']'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => yerTutucuEkle(p.belirtec)}
                      style={{ fontSize: 10, padding: '2px 6px', minHeight: 0, margin: '0 4px 4px 0' }}
                    >
                      {p.etiket}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {(metinMi || kolonlarMi) && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <Dugme
                  simge="ContentCopy"
                  metin={t('FisTasarim.Kopyala')}
                  disabled={saltOkunur}
                  tik={() => {
                    const s = m.secim
                    if (s) m.satirKopyala(s.bant, s.satir)
                  }}
                  style={{ justifyContent: 'center' }}
                />
                <Dugme simge="TrashCanOutline" metin={t('FisTasarim.SatirSilKisa')} tur="tehlike" tik={seciliSatiriSil} disabled={saltOkunur} style={{ justifyContent: 'center' }} />
              </div>
            )}
            {satir && !metinMi && !kolonlarMi && (
              <Dugme simge="TrashCanOutline" metin={t('FisTasarim.SatiriSil')} tur="tehlike" tik={seciliSatiriSil} disabled={saltOkunur} style={{ justifyContent: 'center', width: '100%' }} />
            )}
          </div>
          {uyarilar.length > 0 && (
            <Kutucuk style={{ marginTop: 8 }}>
              <div data-uyari style={{ fontSize: 11, color: 'var(--tb-warning)', whiteSpace: 'pre-wrap' }}>
                {uyarilar.join('\n')}
              </div>
            </Kutucuk>
          )}
          <OnizlemeBolumu m={m} cikti={cikti} onizlemeDpi={onizlemeDpi} />
        </div>
      </div>
    </div>
  )
}

function BantKarti({ m, bant }: { m: SatirTasarimcisi; bant: FisBantTuru }) {
  const satirlar = m.satirlar(bant)
  const ad = bant === 'kalemler' ? (m.ruloMu ? 'FisTasarim.Bant.Satirlar' : 'FisTasarim.Bant.Kalemler') : 'FisTasarim.Bant.' + BANT_ANAHTARI[bant]
  const notAnahtari =
    bant === 'kalemler' && m.ruloTuru
      ? odemeSatirli(m.ruloTuru)
        ? 'FisTasarim.BantNotu.OdemeSatiri'
        : 'FisTasarim.BantNotu.Kalem'
      : 'FisTasarim.BantNotu.' + BANT_ANAHTARI[bant]
  return (
    <div data-bant={bant} style={{ borderRadius: 10, border: '1px solid var(--tb-border)', overflow: 'hidden', background: 'var(--tb-surface)' }}>
      <div style={{ display: 'flex', alignItems: 'center', padding: '4px 10px', borderBottom: '1px solid var(--tb-border)', background: 'var(--tb-surface-sunken)' }}>
        <div style={{ flex: '1 1 auto', fontSize: 10, fontWeight: 700, opacity: 0.7 }}>{buyuk(td(ad)) + ' · ' + td(notAnahtari)}</div>
        <button
          type="button"
          className="tb-dugme"
          data-tur="sade"
          title={t('FisTasarim.BanttaMetinEkle')}
          onClick={() => m.satirEkle(bant, 'Metin')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 6px', minHeight: 0 }}
        >
          <Simge ad="Plus" boyut={12} />
          <span style={{ fontSize: 11 }}>{t('FisTasarim.Arac.Metin')}</span>
        </button>
      </div>
      <div>
        {satirlar.length === 0 && <div style={{ fontSize: 11, opacity: 0.7, textAlign: 'center', margin: '14px 12px' }}>{t('FisTasarim.BantBos')}</div>}
        {satirlar.map((s, i) => {
          const secili = m.secim?.bant === bant && m.secim.satir === i
          return (
            <div
              key={i}
              data-fis-satiri
              onMouseDown={() => m.sec(bant, i)}
              style={{
                display: 'grid',
                gridTemplateColumns: '24px 1fr auto auto',
                columnGap: 6,
                alignItems: 'center',
                padding: '5px 10px',
                borderTop: '1px solid var(--tb-border)',
                cursor: 'pointer',
                background: secili ? 'var(--tb-accent-subtle)' : 'transparent',
              }}
            >
              <div style={{ fontSize: 10, opacity: 0.6, textAlign: 'center' }}>{satirIsareti(s, i)}</div>
              <div
                className="fis-satir"
                style={{
                  fontFamily: MONO,
                  fontSize: 12,
                  fontWeight: s.kalin ? 700 : 400,
                  opacity: s.tip === 'Metin' || s.tip === 'Kolonlar' ? 1 : 0.65,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {satirEtiketi(s)}
              </div>
              <div>{s.tip === 'Metin' && s.sag.length === 0 ? <Simge ad={hizaSimgesi(s.hizalama)} boyut={12} style={{ opacity: 0.6 }} /> : null}</div>
              <div style={{ display: 'flex', gap: 2 }} onMouseDown={(e) => e.stopPropagation()}>
                <KucukDugme simge="ArrowUp" ipucu={t('FisTasarim.Yukari')} tik={() => m.satirTasi(bant, i, -1)} etkin={i > 0} />
                <KucukDugme simge="ArrowDown" ipucu={t('FisTasarim.Asagi')} tik={() => m.satirTasi(bant, i, 1)} etkin={i < satirlar.length - 1} />
                <KucukDugme simge="TrashCanOutline" ipucu={t('FisTasarim.SatiriSil')} tik={() => m.satirSil(bant, i)} tehlike />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Seçili satırın özellik ızgarası (`FisOzellikNesneleri`): kategori İçerik / Görünüm. */
function SatirOzellikleri({ m, satir, saltOkunur, odak }: { m: SatirTasarimcisi; satir: FisSatir; saltOkunur: boolean; odak: (a: FisAlan) => void }) {
  const icerik = t('Category.FisIcerik')
  const gorunum = t('Category.FisGorunum')
  const ip = (a: string) => td('FisTasarim.Oz.' + a + '.Ipucu')
  const yaz = (f: (s: FisSatir) => FisSatir) => {
    m.satirGuncelle(f)
  }
  const hiza = (ipucu: boolean): OzellikAlani => ({
    tur: 'secim',
    anahtar: 'Hizalama',
    etiket: t('FisTasarim.Oz.Hizalama'),
    ipucu: ipucu ? ip('Hizalama') : undefined,
    deger: satir.hizalama,
    secenekler: HIZA_SECENEKLERI,
    yaz: (v) => yaz((x) => ({ ...x, hizalama: v as FisHizalama })),
  })
  const kalin: OzellikAlani = { tur: 'onay', anahtar: 'Kalin', etiket: t('FisTasarim.Oz.Kalin'), deger: satir.kalin, yaz: (v) => yaz((x) => ({ ...x, kalin: v })) }
  const ciftBoy: OzellikAlani = {
    tur: 'onay',
    anahtar: 'CiftBoy',
    etiket: t('FisTasarim.Oz.CiftBoy'),
    ipucu: ip('CiftBoy'),
    deger: satir.buyuk,
    yaz: (v) => yaz((x) => ({ ...x, buyuk: v })),
  }
  const gizle: OzellikAlani = {
    tur: 'onay',
    anahtar: 'BosIseGizle',
    etiket: t('FisTasarim.Oz.BosIseGizle'),
    ipucu: ip('BosIseGizle'),
    deger: satir.bosIseGizle === true,
    yaz: (v) => yaz((x) => ({ ...x, bosIseGizle: v })),
  }
  const tamSayi = (anahtar: 'GenislikMm' | 'YukseklikMm' | 'BoyutMm', alan: 'genislikMm' | 'yukseklikMm' | 'boyutMm'): OzellikAlani => ({
    tur: 'sayi',
    anahtar,
    etiket: td('FisTasarim.Oz.' + anahtar),
    ipucu: ip(anahtar),
    deger: satir[alan] ?? 0,
    tamSayi: true,
    yaz: (v) => yaz((x) => ({ ...x, [alan]: v })),
  })

  let gruplar: OzellikGrubu[]
  switch (satir.tip) {
    case 'Metin':
      gruplar = [
        {
          kategori: icerik,
          alanlar: [
            { tur: 'metin', anahtar: 'Sol', etiket: t('FisTasarim.Oz.Sol'), ipucu: ip('Sol'), deger: satir.sol, mono: true, odak: () => odak('Sol'), yaz: (v) => yaz((x) => ({ ...x, sol: v })) },
            { tur: 'metin', anahtar: 'Sag', etiket: t('FisTasarim.Oz.Sag'), ipucu: ip('Sag'), deger: satir.sag, mono: true, odak: () => odak('Sag'), yaz: (v) => yaz((x) => ({ ...x, sag: v })) },
          ],
        },
        { kategori: gorunum, alanlar: [hiza(true), kalin, ciftBoy, gizle] },
      ]
      break
    case 'Kolonlar':
      gruplar = [{ kategori: gorunum, alanlar: [kalin, ciftBoy, gizle] }]
      break
    case 'VergiKirilimi':
    case 'OdemeDokumu':
      gruplar = [{ kategori: gorunum, alanlar: [kalin, ciftBoy] }]
      break
    case 'Barkod':
      gruplar = [
        {
          kategori: icerik,
          alanlar: [{ tur: 'metin', anahtar: 'Deger', etiket: t('FisTasarim.Oz.Deger'), ipucu: ip('Deger'), deger: satir.sol, mono: true, yaz: (v) => yaz((x) => ({ ...x, sol: v })) }],
        },
      ]
      break
    case 'Resim':
      gruplar = [{ kategori: gorunum, alanlar: [tamSayi('GenislikMm', 'genislikMm'), tamSayi('YukseklikMm', 'yukseklikMm'), hiza(false)] }]
      break
    case 'Karekod':
      gruplar = [
        {
          kategori: icerik,
          alanlar: [
            {
              tur: 'metin',
              anahtar: 'KarekodIcerik',
              etiket: t('FisTasarim.Oz.KarekodIcerik'),
              ipucu: ip('KarekodIcerik'),
              deger: satir.sol,
              mono: true,
              odak: () => odak('Sol'),
              yaz: (v) => yaz((x) => ({ ...x, sol: v })),
            },
          ],
        },
        { kategori: gorunum, alanlar: [tamSayi('BoyutMm', 'boyutMm'), hiza(false)] },
      ]
      break
    default:
      return null
  }
  return <OzellikIzgarasi gruplar={gruplar} disabled={saltOkunur} aciklama />
}

/** Kolonlar satırının kolon listesi: metin, genişlik (1–48), hiza; toplam genişlik göstergesi. */
function KolonBolumu({ m, satir, saltOkunur }: { m: SatirTasarimcisi; satir: FisSatir; saltOkunur: boolean }) {
  const kolonlar = satir.kolonlar ?? []
  const toplam = SatirTasarimcisi.kolonToplami(satir)
  const sinir = m.kolonSiniri(satir)
  const asim = toplam > sinir
  return (
    <div data-kolonlar style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8, opacity: saltOkunur ? 0.6 : 1, pointerEvents: saltOkunur ? 'none' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <div style={{ flex: '1 1 auto', fontSize: 12, fontWeight: 600 }}>{t('FisTasarim.Kolonlar')}</div>
        <div data-kolon-ozeti style={{ fontSize: 10, fontWeight: asim ? 700 : 400, opacity: asim ? 1 : 0.7, color: asim ? 'var(--tb-danger)' : undefined }}>
          {t('FisTasarim.KolonOzeti', toplam, sinir)}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {kolonlar.map((k, i) => {
          const kolon = k ?? { metin: '', genislik: 1, hizalama: 'Sol' as FisHizalama }
          const secili = m.seciliKolon === i
          return (
            <div
              key={i}
              onMouseDown={() => {
                if (m.seciliKolon !== i) m.kolonSec(i)
              }}
              style={{ padding: 6, borderRadius: 6, border: `1px solid ${secili ? 'var(--tb-accent)' : 'var(--tb-border)'}`, display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 4 }}
            >
              <div style={{ gridColumn: '1 / span 3' }}>
                <Kutu
                  deger={kolon.metin}
                  yerTutucu={t('FisTasarim.KolonMetni')}
                  mono
                  odak={() => {
                    if (m.seciliKolon !== i) m.kolonSec(i)
                  }}
                  degisti={(v) => {
                    if (kolon.metin !== v) m.kolonGuncelle(i, (c) => ({ ...c, metin: v }))
                  }}
                />
              </div>
              <input
                type="number"
                className="tb-kutu"
                min={1}
                max={48}
                step={1}
                title={t('FisTasarim.KolonGenislik')}
                aria-label={t('FisTasarim.KolonGenislik')}
                value={kolon.genislik}
                onChange={(e) => {
                  const w = Math.trunc(Number(e.target.value))
                  if (!Number.isFinite(w) || w < 1 || w > 48 || w === kolon.genislik) return
                  m.kolonGuncelle(i, (c) => ({ ...c, genislik: w }))
                }}
                style={{ width: 96, height: 26, boxSizing: 'border-box', fontSize: 12, padding: '0 6px' }}
              />
              <Secim
                deger={kolon.hizalama}
                secenekler={HIZA_SECENEKLERI}
                genislik={80}
                aria-label={t('FisTasarim.Oz.Hizalama')}
                degisti={(h) => {
                  if (kolon.hizalama !== h) m.kolonGuncelle(i, (c) => ({ ...c, hizalama: h }))
                }}
              />
              <div style={{ display: 'flex', gridColumn: 3 }}>
                <KucukDugme simge="ChevronLeft" ipucu={t('FisTasarim.KolonSola')} tik={() => m.kolonTasi(i, -1)} etkin={i > 0} />
                <KucukDugme simge="ChevronRight" ipucu={t('FisTasarim.KolonSaga')} tik={() => m.kolonTasi(i, 1)} etkin={i < kolonlar.length - 1} />
                <KucukDugme simge="TrashCanOutline" ipucu={t('FisTasarim.KolonSil')} tik={() => m.kolonSil(i)} etkin={kolonlar.length > 1} tehlike />
              </div>
            </div>
          )
        })}
      </div>
      <Dugme simge="Plus" metin={t('FisTasarim.KolonEkle')} tik={() => m.kolonEkle()} style={{ alignSelf: 'flex-start' }} />
    </div>
  )
}

function OnizlemeBolumu({ m, cikti, onizlemeDpi }: { m: SatirTasarimcisi; cikti: ReturnType<SatirTasarimcisi['onizleme']>; onizlemeDpi?: () => { dpi: number; ornek: boolean } }) {
  const baslikStil: CSSProperties = { fontSize: 10, fontWeight: 700, opacity: 0.7, margin: '12px 0 6px', whiteSpace: 'pre-wrap' }
  if (m.ruloMu) {
    const { dpi, ornek } = onizlemeDpi?.() ?? { dpi: VARSAYILAN_DPI, ornek: true }
    return (
      <>
        <div style={baslikStil}>{buyuk(t('FisTasarim.OnizlemeRulo', dpi)) + (ornek ? '\n' + t('FisTasarim.OnizlemeOrnekDpi') : '')}</div>
        {m.sablon && <RuloOnizleme cikti={cikti} dpi={dpi} />}
      </>
    )
  }
  const satirlar = cikti.satirlar
  return (
    <>
      <div style={baslikStil}>{buyuk(t('FisTasarim.Onizleme'))}</div>
      <div
        data-fis-onizleme
        style={{ background: '#fff', padding: 12, boxShadow: '0 2px 8px 0 #00000040', width: Math.ceil(m.sutun * 10 * 0.62) + 24, boxSizing: 'border-box', alignSelf: 'center' }}
      >
        {satirlar.length === 0 ? (
          <div style={{ fontFamily: MONO, fontSize: 10, lineHeight: '13.5px', color: '#000', whiteSpace: 'pre' }}>{t('FisTasarim.OnizlemeBos')}</div>
        ) : (
          satirlar.map((l, i) => (
            <div
              key={i}
              style={{
                fontFamily: MONO,
                fontSize: l.buyuk ? 13 : 10,
                lineHeight: l.buyuk ? '17px' : '13.5px',
                fontWeight: l.kalin ? 700 : 400,
                color: '#000',
                whiteSpace: 'pre',
                textAlign: l.barkod ? 'center' : 'left',
              }}
            >
              {l.metin.length === 0 ? ' ' : l.metin}
            </div>
          ))
        )}
      </div>
    </>
  )
}

