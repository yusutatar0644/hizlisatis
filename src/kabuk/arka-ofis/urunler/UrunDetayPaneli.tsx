// ÜRÜN DETAYI PANELİ (Hızlı Satış `UrunDetayPaneli`) — Ürünler listesinin içinde açılan detay: beş sekme
// (Genel · Fiyatlar · Birimler · Barkodlar · Hareketler). Başlık (rozet, ad + durum hapı, kod) listenin
// başlık şeridine çizilir (`UrunDetayBasligi`); Düzenle ve Listeye Dön düğmeleri listenindir.
// Galeri sekmesi ve resim işleri bu programda yoktur (Y10).
//
// Birim ve barkod yazımları sunucuya anında gider; ardından birimler yeniden okunur ve liste tazelenir
// (`degisti`). Birimi barkodlarıyla silmek iki adımlıdır: ilk tık soruyu düğmeye yazar, ikinci tık siler.
import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { EylemDugmesi, KasaAlan, KasaSecim, KasaSimgeleri, SekmeSeridi, Simge, type SecimSecenegi } from '@/bilesen'
import * as bicim from '@/govde/ortak/bicim'
import { t } from '@/metin'
import { TarihAraligiKutusu, WebIzgara, type ArkaOfisIsi, type TarihAraligi, type WebIzgaraSutunu } from '@/kabuk/arka-ofis/ortak'
import { bugunYerel, onAyar } from '@/govde/arka-ofis/ortak/tarih-araligi'
import { Para } from '@/govde/ortak/para'
import {
  barkodIstegi,
  barkodSatirlari,
  barkodSilIstegi,
  birimIstegi,
  carpimMetni,
  digerBirimler,
  grupBul,
  gruplar as birimGruplari,
  hareketYuru,
  miktarMetni,
  type BarkodSatiri,
  type UrunBirimGrubu,
  type UrunHareketi,
} from '@/govde/arka-ofis/urunler/birim-kurallari'
import { dovizAdi } from '@/govde/arka-ofis/urunler/liste'
import {
  birimGuncelle,
  birimler as birimleriOku,
  birimSil,
  fiyatKatmanlari,
  firmaBirimleri,
  stokDefteri,
  urunGenel,
  yardimciBarkodEkle,
  yardimciBarkodlar,
  yardimciBarkodSil,
} from '@/tel/api/arka-ofis/urunler/api'
import { qk } from '@/tel/api/arka-ofis/urunler/qk'
import type { UrunGenelBilgisi, UrunListeSatiri } from '@/tel/api/arka-ofis/urunler/modeller'
import { MONO, useSorguBandi } from './parcalar'

const IKINCIL = 'var(--tb-text-secondary)'

/** Liste başlık şeridine çizilen detay başlığı (44'lük rozet, ad + durum hapı, kod). */
export function UrunDetayBasligi({ urun }: { urun: UrunListeSatiri }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
      <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--tb-accent-subtle)', display: 'grid', placeItems: 'center', flex: 'none' }}>
        <Simge ad="PackageVariantClosed" boyut={22} style={{ color: 'var(--tb-accent)' }} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span data-detay-ad="" style={{ fontSize: 20, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {urun.ad}
          </span>
          <span
            style={{
              borderRadius: 6,
              padding: '3px 8px',
              fontSize: 12,
              fontWeight: 600,
              background: urun.aktif ? 'var(--tb-accent-subtle)' : 'var(--tb-surface-sunken)',
              color: urun.aktif ? 'var(--tb-accent)' : IKINCIL,
              flex: 'none',
            }}
          >
            {t(urun.aktif ? 'UrunDetayPaneli.Aktif' : 'UrunDetayPaneli.Pasif')}
          </span>
        </div>
        <div style={{ fontSize: 13, fontFamily: MONO, color: IKINCIL }}>{urun.kod}</div>
      </div>
    </div>
  )
}

// ── Çizim yardımcıları ──────────────────────────────────────────────────

function Kart({ baslik, not, children }: { baslik: string; not?: string; children: ReactNode }) {
  return (
    <div style={{ borderRadius: 12, border: '1px solid var(--tb-border)', padding: 20, background: 'var(--tb-surface-raised)' }}>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 16, fontWeight: 600 }}>{baslik}</div>
        {not && <div style={{ fontSize: 12, color: IKINCIL, marginTop: 2 }}>{not}</div>}
      </div>
      {children}
    </div>
  )
}

function Alan({ etiket, deger, mono, genis }: { etiket: string; deger: string; mono?: boolean; genis?: boolean }) {
  const bos = deger.trim().length === 0
  return (
    <div data-genel-alan={etiket} style={{ margin: '0 32px 16px 0', gridColumn: genis ? '1 / span 4' : undefined, minWidth: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 500, color: IKINCIL }}>{etiket}</div>
      <div style={{ fontSize: 16, marginTop: 3, overflowWrap: 'anywhere', fontFamily: mono && !bos ? MONO : undefined, color: bos ? IKINCIL : undefined }}>{bos ? '—' : deger}</div>
    </div>
  )
}

const dortSutun: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }

/** Sade tablo (C# `WebTablo`): başlık satırı + satırlar; `sag` sütunları sağa yaslı. */
function Tablo({ sutunlar, basliklar, sag = [], enCok, children }: { sutunlar: string; basliklar: Array<string | null>; sag?: number[]; enCok?: number; children: ReactNode[][] }) {
  const hucre = (i: number, ic: ReactNode, baslik = false): ReactNode => (
    <div
      key={i}
      style={{
        padding: '8px 12px',
        textAlign: sag.includes(i) ? 'right' : 'left',
        fontSize: baslik ? 12 : undefined,
        fontWeight: baslik ? 600 : undefined,
        color: baslik ? IKINCIL : undefined,
        borderBottom: '1px solid var(--tb-divider)',
        minWidth: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: sag.includes(i) ? 'flex-end' : 'flex-start',
      }}
    >
      {ic}
    </div>
  )
  return (
    <div role="table" style={{ display: 'grid', gridTemplateColumns: sutunlar, maxWidth: enCok, border: '1px solid var(--tb-border)', borderRadius: 8, overflow: 'hidden' }}>
      {basliklar.map((b, i) => hucre(i, b ?? '', true))}
      {children.map((satir, r) => (
        <div key={r} role="row" style={{ display: 'contents' }}>
          {satir.map((ic, i) => hucre(i, ic))}
        </div>
      ))}
    </div>
  )
}

const soluk = (m: string) => <span style={{ color: IKINCIL }}>{m}</span>
const mono = (m: string, boyut?: number) => <span style={{ fontFamily: MONO, fontSize: boyut }}>{m}</span>

function SilDugmesi({ ipucu, soru, tik }: { ipucu: string; soru?: string | null; tik: () => void }) {
  return (
    <button
      type="button"
      className="tb-dugme"
      data-tur="sade"
      title={ipucu}
      aria-label={ipucu}
      onClick={tik}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: soru ? '4px 10px' : 4, minWidth: 0, color: 'var(--tb-danger)' }}
    >
      <Simge ad="TrashCanOutline" boyut={15} />
      {soru && <span style={{ fontSize: 12 }}>{soru}</span>}
    </button>
  )
}

function Etiketli({ etiket, children, style }: { etiket: string; children: ReactNode; style?: CSSProperties }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, ...style }}>
      <span style={{ fontSize: 12, fontWeight: 500, color: IKINCIL }}>{etiket}</span>
      {children}
    </label>
  )
}

const Yukleniyor = () => <div style={{ color: IKINCIL }}>{t('UrunDetayPaneli.Yukleniyor')}</div>

// ── Panel ───────────────────────────────────────────────────────────────

export interface UrunDetayPaneliOzellikleri {
  urun: UrunListeSatiri
  kategoriAdi: string
  /** Döviz adları (Genel/Fiyatlar). */
  dovizler: ReadonlyArray<{ kurKodu: number; kod: string }>
  /** Listenin iş nesnesi (bant ve meşgul örtüsü listenindir). */
  is: ArkaOfisIsi
  /** Birim/barkod eklendi ya da silindi. */
  degisti: () => void
}

interface BirimSecenegi {
  /** null = taban birim. */
  birim: string | null
  yeni: boolean
}

export function UrunDetayPaneli({ urun, kategoriAdi, dovizler, is: is0, degisti }: UrunDetayPaneliOzellikleri) {
  const qc = useQueryClient()
  const [sekme, setSekme] = useState(0)

  const genelSorgusu = useQuery({ queryKey: qk.genel(urun.uid), queryFn: () => urunGenel(urun.uid) })
  const fiyatSorgusu = useQuery({ queryKey: qk.fiyatlar(urun.uid), queryFn: () => fiyatKatmanlari(urun.uid) })
  const birimSorgusu = useQuery({
    queryKey: qk.birimler(urun.uid),
    queryFn: async () => ({ birimler: await birimleriOku(urun.uid), yardimcilar: await yardimciBarkodlar(urun.uid) }),
  })
  const firmaBirimSorgusu = useQuery({ queryKey: qk.firmaBirimleri(), queryFn: firmaBirimleri })
  const bugun = bugunYerel()
  const [aralik, setAralik] = useState<TarihAraligi>(() => onAyar('buYil', bugun))
  // Listele'ye basılınca sorgulanan aralık (boş uç: yılbaşı / bugün).
  const [sorguAraligi, setSorguAraligi] = useState(() => onAyar('buYil', bugun))
  const hareketSorgusu = useQuery({
    queryKey: qk.hareketler(urun.uid, sorguAraligi.baslangic, sorguAraligi.bitis),
    queryFn: () => stokDefteri(urun.uid, sorguAraligi.baslangic, sorguAraligi.bitis),
  })
  const is1 = useSorguBandi(is0, { error: fiyatSorgusu.error ?? birimSorgusu.error, isFetching: false })
  const is = useSorguBandi(is1, { error: hareketSorgusu.error, isFetching: hareketSorgusu.isFetching })

  const k: UrunGenelBilgisi | null = genelSorgusu.data ?? null
  const taban = (k?.birim || urun.birim || 'Adet').trim() || 'Adet'
  const birimVerisi = birimSorgusu.data
  const gruplar: UrunBirimGrubu[] = birimVerisi ? birimGruplari(birimVerisi.birimler) : []

  const yenile = async () => {
    await qc.invalidateQueries({ queryKey: qk.birimler(urun.uid) })
  }

  // ── Genel ─────────────────────────────────────────────────────────────
  const yuzde = (n: number) => '%' + n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
  const genel = () => {
    const alanlar: Array<[string, string, boolean]> = [
      [t('UrunDetayPaneli.UrunKodu'), urun.kod, true],
      [t('UrunDetayPaneli.UrunAdi'), urun.ad, false],
      [t('UrunDetayPaneli.Barkod'), k ? k.barkod : urun.barkod, true],
      [t('UrunDetayPaneli.Kategori'), kategoriAdi, false],
      [t('UrunDetayPaneli.Birim'), k ? k.birim : urun.birim, false],
      [t('UrunDetayPaneli.Marka'), k ? k.marka : urun.marka, false],
      [t('UrunDetayPaneli.Model'), k?.model ?? '', false],
      [t('UrunDetayPaneli.UreticiKodu'), k?.ureticiKodu ?? '', true],
      [t('UrunDetayPaneli.UretimYeri'), k?.uretimYeri ?? '', false],
      [t('UrunDetayPaneli.KdvOrani'), yuzde(k ? k.kdvOrani : urun.kdvOrani), false],
      [t('UrunDetayPaneli.KdvDurumu'), k ? t(k.kdvDahil ? 'UrunDetay.KdvDahil' : 'UrunDetay.KdvHaric') : '', false],
      [t('UrunDetayPaneli.ParaBirimi'), k ? dovizAdi(k.kurKodu, dovizler) : '', false],
      [t('UrunDetayPaneli.TeraziUrunu'), t((k ? k.tartili : urun.tartili) ? 'tb.Common.Yes' : 'tb.Common.No'), false],
      [t('UrunDetayPaneli.Durum'), t(urun.aktif ? 'UrunDetayPaneli.Aktif' : 'UrunDetayPaneli.Pasif'), false],
    ]
    return (
      <Kart baslik={t('UrunDetayPaneli.GenelBilgiler')}>
        <div style={dortSutun}>
          {alanlar.map(([e, d, m]) => (
            <Alan key={e} etiket={e} deger={d} mono={m} />
          ))}
          <Alan etiket={t('UrunDetayPaneli.Aciklama')} deger={k?.aciklama ?? ''} genis />
        </div>
      </Kart>
    )
  }

  // ── Fiyatlar ──────────────────────────────────────────────────────────
  const para = (p: Para) => bicim.sayi(p, 2)
  const fiyatlar = () => {
    const kartAlanlari: Array<[string, string, boolean]> = [
      [t('UrunDetayPaneli.SatisFiyati'), k ? para(k.satisFiyati) : '', true],
      [t('UrunDetayPaneli.AlisFiyati'), k ? para(k.alisFiyati) : '', true],
      [t('UrunDetayPaneli.KdvOrani'), k ? yuzde(k.kdvOrani) : '', false],
      [t('UrunDetayPaneli.ParaBirimi'), k ? dovizAdi(k.kurKodu, dovizler) : '', false],
      [t('UrunDetayPaneli.SatisIfadesi'), k?.satisFormulu ?? '', true],
      [t('UrunDetayPaneli.AlisIfadesi'), k?.alisFormulu ?? '', true],
    ]
    const katmanlar = fiyatSorgusu.data
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Kart baslik={t('UrunDetayPaneli.KartFiyatlari')}>
          <div style={dortSutun}>
            {kartAlanlari.map(([e, d, m]) => (
              <Alan key={e} etiket={e} deger={d} mono={m} />
            ))}
          </div>
          <div style={{ fontSize: 12, color: IKINCIL }}>{t('UrunDetayPaneli.KartFiyatNotu')}</div>
        </Kart>
        <Kart baslik={t('UrunDetayPaneli.FiyatKayitlari')} not={t('UrunDetayPaneli.FiyatKayitlariNotu')}>
          {!katmanlar ? (
            <Yukleniyor />
          ) : katmanlar.length === 0 ? (
            <div data-bos="" style={{ borderRadius: 8, border: '1px dashed var(--tb-border)', padding: '16px 14px', fontSize: 12, color: IKINCIL, textAlign: 'center' }}>
              {t('UrunDetayPaneli.FiyatKaydiYok')}
            </div>
          ) : (
            <Tablo
              sutunlar="auto 1fr auto auto auto auto auto auto"
              basliklar={[t('UrunDetay.Katman'), t('UrunDetayPaneli.KartVeListe'), t('UrunDetayPaneli.MinMiktar'), t('UrunDetayPaneli.Alis'), t('UrunDetayPaneli.Satis'), t('UrunDetay.Para'), t('UrunDetay.Formul'), t('UrunDetay.Gecerlilik')]}
              sag={[2, 3, 4]}
            >
              {katmanlar.map(f => [
                <span style={{ background: 'var(--tb-accent-subtle)', color: 'var(--tb-accent)', borderRadius: 6, padding: '2px 8px', fontSize: 12, fontWeight: 600 }}>{f.kapsam}</span>,
                f.liste || '—',
                mono(f.minMiktar ? miktarMetni(f.minMiktar) : '—'),
                mono(f.alis ? para(f.alis) : '—'),
                mono(para(f.satis)),
                f.para,
                mono(f.formul || '—', 12),
                <span style={{ color: IKINCIL, fontSize: 12 }}>{f.gecerlilik || '—'}</span>,
              ])}
            </Tablo>
          )}
        </Kart>
      </div>
    )
  }

  // ── Birimler ──────────────────────────────────────────────────────────
  const [yeniBirim, setYeniBirim] = useState('')
  const [yeniCarpan, setYeniCarpan] = useState('')
  const [silmeOnayi, setSilmeOnayi] = useState<string | null>(null)

  const birimEkle = async () => {
    const ok = await is.calistir(async () => {
      await birimGuncelle(birimIstegi(urun.uid, yeniBirim, yeniCarpan, '', taban, gruplar.map(g => g.birim)))
      await yenile()
    }, t('UrunDetay.BirimEklendi'))
    if (!ok) return
    degisti()
    setYeniBirim('')
    setYeniCarpan('')
  }

  const birimGrubuSil = async (g: UrunBirimGrubu) => {
    if (g.barkodSayisi > 0 && silmeOnayi !== g.birim) {
      setSilmeOnayi(g.birim)
      return
    }
    setSilmeOnayi(null)
    const basari = g.barkodSayisi > 0 ? t('UrunDetayPaneli.BirimBarkodlarlaSilindi', g.birim) : t('UrunDetayPaneli.BirimSilindi')
    const ok = await is.calistir(async () => {
      for (const s of g.satirlar) await birimSil(s.uid)
    }, basari)
    await yenile()
    if (ok) degisti()
  }

  const birimlerSekmesi = () => (
    <Kart baslik={t('UrunDetayPaneli.BirimTanimlari')} not={t('UrunDetayPaneli.BirimNotu', taban)}>
      {!birimVerisi ? (
        <Yukleniyor />
      ) : gruplar.length === 0 ? (
        soluk(t('UrunDetayPaneli.EkBirimYok'))
      ) : (
        <Tablo sutunlar="auto auto 1fr auto" basliklar={[t('Urun.Birim'), t('UrunDetay.Carpan'), t('Urun.Barkod'), null]} enCok={672}>
          {gruplar.map(g => [
            <b style={{ fontWeight: 600 }}>{g.birim}</b>,
            `${carpimMetni(g.carpan)} ${taban}`,
            soluk(g.barkodSayisi > 0 ? g.barkodSayisi.toLocaleString('tr-TR') : '—'),
            <SilDugmesi
              ipucu={t(g.barkodSayisi > 0 ? 'UrunDetayPaneli.BirimiBarkodlarlaSil' : 'UrunDetayPaneli.BirimiSil')}
              soru={silmeOnayi === g.birim ? t('UrunDetayPaneli.BarkoduylaSilSoru', g.barkodSayisi) : null}
              tik={() => void birimGrubuSil(g)}
            />,
          ])}
        </Tablo>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', alignItems: 'end', width: 600, maxWidth: '100%', marginTop: 16 }}>
        <Etiketli etiket={t('UrunDetayPaneli.BirimAdi')}>
          <KasaAlan olcu="form" value={yeniBirim} onChange={e => setYeniBirim(e.target.value)} aria-label={t('UrunDetayPaneli.BirimAdi')} />
        </Etiketli>
        <Etiketli etiket={t('UrunDetay.Carpan')} style={{ margin: '0 8px', width: 140 }}>
          <KasaAlan olcu="form" value={yeniCarpan} onChange={e => setYeniCarpan(e.target.value)} aria-label={t('UrunDetay.Carpan')} />
        </Etiketli>
        <EylemDugmesi tur="onay" simge={KasaSimgeleri.Arti} metin={t('UrunDetay.Ekle')} onClick={() => void birimEkle()} />
      </div>
    </Kart>
  )

  // ── Barkodlar ─────────────────────────────────────────────────────────
  const [yeniBarkod, setYeniBarkod] = useState('')
  const [barkodBirimi, setBarkodBirimi] = useState<BirimSecenegi>({ birim: null, yeni: false })
  const [yeniCarpim, setYeniCarpim] = useState('')

  const birimSecenekleri: BirimSecenegi[] = [
    { birim: null, yeni: false },
    ...gruplar.map(g => ({ birim: g.birim, yeni: false })),
    ...digerBirimler(firmaBirimSorgusu.data ?? [], taban, gruplar).map(b => ({ birim: b, yeni: true })),
  ]
  const secenekAdi = (s: BirimSecenegi) => (s.birim === null ? t('UrunDetayPaneli.TabanSecenegi', taban) : s.yeni ? t('UrunDetayPaneli.YeniBirimSecenegi', s.birim) : s.birim)
  const seciliBirim = birimSecenekleri.find(s => s.birim === barkodBirimi.birim) ?? birimSecenekleri[0]!
  const carpimKutusu = seciliBirim.yeni ? yeniCarpim : seciliBirim.birim === null ? '1' : (grupBul(gruplar, seciliBirim.birim)?.carpan ? miktarMetni(grupBul(gruplar, seciliBirim.birim)!.carpan) : '')

  const barkodEkle = async () => {
    const barkod = yeniBarkod.trim()
    const ok = await is.calistir(async () => {
      const istek = barkodIstegi(urun.uid, barkod, seciliBirim.birim, gruplar, yeniCarpim, taban)
      if (istek === null) await yardimciBarkodEkle(urun.uid, barkod)
      else await birimGuncelle(istek)
    }, t('UrunDetay.BarkodEklendi'))
    await yenile()
    if (!ok) return
    degisti()
    setYeniBarkod('')
    if (seciliBirim.yeni) setYeniCarpim('')
  }

  const barkodSil = async (b: BarkodSatiri) => {
    const bosalt = barkodSilIstegi(urun.uid, b, gruplar)
    const ok = await is.calistir(
      async () => {
        if (bosalt === null) await (b.birim ? birimSil(b.uid) : yardimciBarkodSil(b.uid))
        else await birimGuncelle(bosalt)
      },
      bosalt === null ? t('UrunDetayPaneli.BarkodSilindi') : t('UrunDetayPaneli.BarkodSilindiBirimKalir', bosalt.unit),
    )
    await yenile()
    if (ok) degisti()
  }

  const barkodTusu = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    e.stopPropagation()
    void barkodEkle()
  }

  const barkodlarSekmesi = () => {
    const satirlar = birimVerisi ? barkodSatirlari(birimVerisi.yardimcilar, birimVerisi.birimler) : []
    const secenekler: SecimSecenegi<number>[] = birimSecenekleri.map((s, i) => ({ deger: i, etiket: secenekAdi(s) }))
    return (
      <Kart baslik={t('UrunDetayPaneli.Sekme.Barkodlar')} not={t('UrunDetayPaneli.BarkodNotu', taban)}>
        {!birimVerisi ? (
          <Yukleniyor />
        ) : satirlar.length === 0 ? (
          soluk(t('UrunDetayPaneli.YardimciBarkodYok'))
        ) : (
          <Tablo sutunlar="1fr auto auto auto" basliklar={[t('Urun.Barkod'), t('Urun.Birim'), t('UrunDetayPaneli.Carpim'), null]} sag={[2]} enCok={672}>
            {satirlar.map(b => [mono(b.barkod), b.birim || taban, carpimMetni(b.carpim), <SilDugmesi ipucu={t('UrunDetayPaneli.BarkoduSil')} tik={() => void barkodSil(b)} />])}
          </Tablo>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto', alignItems: 'end', width: 860, maxWidth: '100%', marginTop: 16 }}>
          <Etiketli etiket={t('Urun.Barkod')}>
            <KasaAlan olcu="form" value={yeniBarkod} onChange={e => setYeniBarkod(e.target.value)} onKeyDown={barkodTusu} style={{ fontFamily: MONO }} aria-label={t('Urun.Barkod')} />
          </Etiketli>
          <Etiketli etiket={t('Urun.Birim')} style={{ marginLeft: 8, width: 200 }}>
            <KasaSecim
              olcu="form"
              secenekler={secenekler}
              deger={birimSecenekleri.indexOf(seciliBirim)}
              degisti={i => {
                const s = birimSecenekleri[i]!
                setBarkodBirimi(s)
                if (s.yeni && yeniCarpim === '1') setYeniCarpim('')
              }}
              aria-label={t('Urun.Birim')}
            />
          </Etiketli>
          <Etiketli etiket={t('UrunDetayPaneli.Carpim')} style={{ margin: '0 8px', width: 140 }}>
            <KasaAlan
              olcu="form"
              value={carpimKutusu}
              disabled={!seciliBirim.yeni}
              title={seciliBirim.yeni ? t('UrunDetayPaneli.CarpimIpucuYeni', seciliBirim.birim ?? '', taban) : t('UrunDetayPaneli.CarpimIpucuKilitli')}
              onChange={e => setYeniCarpim(e.target.value)}
              style={{ textAlign: 'right', fontFamily: MONO }}
              aria-label={t('UrunDetayPaneli.Carpim')}
            />
          </Etiketli>
          <EylemDugmesi tur="onay" simge={KasaSimgeleri.Arti} metin={t('UrunDetay.Ekle')} onClick={() => void barkodEkle()} />
        </div>
        {seciliBirim.yeni && <div style={{ fontSize: 11, color: IKINCIL, marginTop: 8 }}>{t('UrunDetayPaneli.YeniBirimNotu', seciliBirim.birim ?? '')}</div>}
      </Kart>
    )
  }

  // ── Hareketler ────────────────────────────────────────────────────────
  const hareketler: UrunHareketi[] = hareketSorgusu.data ? hareketYuru(hareketSorgusu.data) : []
  const sayi3 = (p: Para | null) => (p ? bicim.sayi(p, 3) : '')
  const hareketSutunlari: WebIzgaraSutunu<UrunHareketi>[] = [
    { kimlik: 'tarih', baslik: t('Ekstre.Tarih'), genislik: 110, deger: h => h.satir.tarih ? bicim.tarih(h.satir.tarih) : '', metin: h => h.satir.tarih },
    { kimlik: 'belge', baslik: t('UrunDetayPaneli.BelgeNo'), genislik: 130, deger: h => h.satir.belgeNo, metin: h => h.satir.belgeNo },
    { kimlik: 'tur', baslik: t('UrunDetayPaneli.BelgeTuru'), genislik: 150, deger: h => h.satir.tur, metin: h => h.satir.tur },
    { kimlik: 'cari', baslik: t('Rapor.Cari'), genislik: 200, deger: h => h.satir.cari, metin: h => h.satir.cari },
    { kimlik: 'yer', baslik: t('UrunDetayPaneli.StokYeri'), genislik: 130, deger: h => h.satir.stokYeri, metin: h => h.satir.stokYeri },
    { kimlik: 'giris', baslik: t('UrunDetay.Giris'), genislik: 110, hiza: 'sag', deger: h => sayi3(h.giris), metin: h => sayi3(h.giris) },
    { kimlik: 'cikis', baslik: t('UrunDetay.Cikis'), genislik: 110, hiza: 'sag', deger: h => sayi3(h.cikis), metin: h => sayi3(h.cikis) },
    {
      kimlik: 'bakiye',
      baslik: t('UrunDetay.Bakiye'),
      genislik: 120,
      hiza: 'sag',
      deger: h => <span style={{ color: h.bakiye.negatifMi() ? 'var(--tb-danger)' : undefined }}>{sayi3(h.bakiye)}</span>,
      metin: h => sayi3(h.bakiye),
    },
    { kimlik: 'fiyat', baslik: t('UrunDetayPaneli.BelgeFiyati'), genislik: 120, hiza: 'sag', deger: h => para(h.satir.fiyat), metin: h => para(h.satir.fiyat) },
  ]

  const hareketleriListele = () => {
    const yb = onAyar('buYil', bugunYerel())
    const yeni = { baslangic: aralik.baslangic ?? yb.baslangic, bitis: aralik.bitis ?? bugunYerel() }
    if (yeni.baslangic === sorguAraligi.baslangic && yeni.bitis === sorguAraligi.bitis) void hareketSorgusu.refetch()
    else setSorguAraligi(yeni)
  }

  const hareketlerSekmesi = () => (
    <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0, height: '100%' }}>
      <WebIzgara
        veri={hareketler}
        sutunlar={hareketSutunlari}
        satirKimligi={h => h.satir.uid}
        secili={null}
        seciliDegisti={() => {}}
        secimli={false}
        dosyaAdi="urun-hareketleri"
        secimEylemleri={
          <>
            <div style={{ width: 300 }}>
              <TarihAraligiKutusu deger={aralik} degisti={setAralik} buyuk yerTutucu={t('TarihAraligi.Aralik')} />
            </div>
            <EylemDugmesi tur="secili" simge={KasaSimgeleri.Ara} metin={t('UrunListe.Listele')} onClick={hareketleriListele} />
          </>
        }
        aria-label={t('UrunDetay.Sekme.Hareketler')}
      />
    </div>
  )

  const sekmeler = [
    { baslik: t('UrunDetay.Sekme.Genel'), icerik: <div style={{ overflowY: 'auto', minHeight: 0 }}>{genel()}</div> },
    { baslik: t('UrunDetay.Sekme.Fiyatlar'), icerik: <div style={{ overflowY: 'auto', minHeight: 0 }}>{fiyatlar()}</div> },
    { baslik: t('UrunDetay.Sekme.Birimler'), icerik: <div style={{ overflowY: 'auto', minHeight: 0 }}>{birimlerSekmesi()}</div> },
    { baslik: t('UrunDetayPaneli.Sekme.Barkodlar'), icerik: <div style={{ overflowY: 'auto', minHeight: 0 }}>{barkodlarSekmesi()}</div> },
    { baslik: t('UrunDetay.Sekme.Hareketler'), icerik: hareketlerSekmesi() },
  ]

  return <SekmeSeridi sekmeler={sekmeler} secili={sekme} degisti={setSekme} style={{ flex: '1 1 auto', minHeight: 0 }} />
}
