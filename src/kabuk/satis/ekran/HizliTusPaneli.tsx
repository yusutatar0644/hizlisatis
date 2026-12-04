// HIZLI TUŞ PANELİ — satış ekranının sol yarısı: dikey kategori şeridi (altta Manuel), başlık (kategori adı,
// tuş sayısı, palet ve fiyat listesi seçimi), hızlı tuş ızgarası ve alttaki işlem düğmeleri. Tuş, sepette
// olan ürün için adedini gösterir. Tuşlarda ve kategorilerde resim yoktur (Y10).
import { useState, type ReactNode } from 'react'
import { KasaDugme, KasaSecim, Simge } from '@/bilesen'
import type { Para } from '@/govde/ortak/para'
import { tusYerlesimiCoz } from '@/govde/ayar/tus-yerlesimi'
import { acilisPaleti, miktarGoster, paletKategorileri, paletSecenekleri, tlBicim, urunFiyati, type SatisSepeti } from '@/govde/satis'
import { TusYuzu } from '@/kabuk/ayarlar/hizli-tus/TusYuzu'
import { t } from '@/metin'
import type { SatisHizliTuslari, SatisHizliTusu } from '../tel/satis-tel'

const TUS_YUKSEKLIGI = 92

/** Sepetteki ürünlerin toplam miktarı (ürün UID'sine göre). */
function sepetMiktarlari(sepet: SatisSepeti): Map<string, Para> {
  const m = new Map<string, Para>()
  for (const k of sepet.kalemler) {
    if (!k.urunUid) continue
    const onceki = m.get(k.urunUid)
    m.set(k.urunUid, onceki ? onceki.topla(k.miktar) : k.miktar)
  }
  return m
}

export function HizliTusPaneli({
  veri,
  sepet,
  paletUid,
  paletSec,
  tusaBasildi,
  baglamFiyatlari,
  manuel,
  sagUst,
  alt,
}: {
  veri: SatisHizliTuslari | undefined
  sepet: SatisSepeti
  paletUid: string
  paletSec: (uid: string) => void
  tusaBasildi: (t: SatisHizliTusu) => void
  /** Açık liste ya da müşteri bağlamında sunucunun çözdüğü birim fiyatlar; yoksa "—" (G10). */
  baglamFiyatlari?: ReadonlyMap<string, Para | null>
  manuel: () => void
  /** Başlığın sağındaki ek denetim (fiyat listesi seçimi). */
  sagUst?: ReactNode
  /** Izgaranın altındaki işlem düğmeleri. */
  alt?: ReactNode
}) {
  const kategorilerSirali = (veri?.kategoriler ?? []).map((k, sira) => ({ ...k, sira }))
  const paletler = veri?.paletler ?? []
  const aktif = acilisPaleti(kategorilerSirali, paletler, paletUid)
  const kategoriler = paletKategorileri(kategorilerSirali, aktif)
  const secenekler = paletSecenekleri(kategorilerSirali, paletler, aktif, t('Satis.PaletGenel'))
  const [kategoriUid, setKategoriUid] = useState('')
  const etkinKategori = kategoriler.find((k) => k.uid === kategoriUid) ?? kategoriler[0] ?? null
  const tuslar = etkinKategori ? (veri?.tuslar ?? []).filter((x) => x.kategoriUid === etkinKategori.uid) : []
  const yerlesim = tusYerlesimiCoz(etkinKategori?.layoutJson)
  const sepette = sepetMiktarlari(sepet)

  return (
    <div data-hizli-tus-paneli="" style={{ display: 'grid', gridTemplateColumns: '100px minmax(0, 1fr)', minHeight: 0, minWidth: 0 }}>
      {/* ───── kategori şeridi ───── */}
      <div style={{ borderRight: '1px solid var(--color-kasa-kenar)', background: 'var(--color-kasa-yuzey-hafif)', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div data-kategori-seridi="" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {kategoriler.map((k) => {
            const etkin = k.uid === etkinKategori?.uid
            return (
              <KasaDugme
                key={k.uid}
                kip="acikYuzey"
                data-kategori={k.ad}
                data-etkin={etkin}
                onClick={() => setKategoriUid(k.uid)}
                style={{
                  flexDirection: 'column',
                  gap: 6,
                  padding: '10px 2px',
                  borderRadius: 12,
                  border: `1px solid ${etkin ? 'var(--color-kasa-mavi-soluk)' : 'transparent'}`,
                  background: etkin ? 'var(--color-kasa-kart)' : undefined,
                  color: etkin ? 'var(--color-kasa-mavi)' : 'var(--color-kasa-metin-ikincil)',
                }}
              >
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: '100%' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 14,
                    fontWeight: 700,
                    background: k.zeminRengi || (etkin ? 'var(--color-kasa-mavi)' : 'var(--color-kasa-kenar)'),
                    color: k.zeminRengi ? k.yaziRengi || '#fff' : etkin ? '#fff' : 'var(--color-kasa-metin-ikincil)',
                  }}
                >
                  {k.ad.trim().charAt(0).toLocaleUpperCase('tr-TR')}
                </span>
                <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.15, textAlign: 'center', overflowWrap: 'break-word', hyphens: 'auto', maxWidth: '100%' }} lang="tr">{k.ad}</span>
                </span>
              </KasaDugme>
            )
          })}
        </div>
        <div style={{ padding: 8, borderTop: '1px solid var(--color-kasa-kenar)' }}>
          <KasaDugme kip="acikYuzey" onClick={manuel} title={t('Satis.ManuelIpucu')} data-manuel-dugme="" style={{ width: '100%', flexDirection: 'column', gap: 4, padding: '8px 4px', borderRadius: 12, color: 'var(--color-kasa-metin-ikincil)' }}>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: '100%' }}>
              <Simge ad="Plus" boyut={22} />
              <span style={{ fontSize: 12, fontWeight: 600 }}>{t('Ekran.Manuel')}</span>
            </span>
          </KasaDugme>
        </div>
      </div>

      {/* ───── başlık, ızgara, işlemler ───── */}
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, padding: 12, gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 40 }}>
          <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-kasa-metin)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{etkinKategori?.ad ?? ''}</span>
          {etkinKategori && <span style={{ fontSize: 13, color: 'var(--color-kasa-metin-soluk)', flex: 'none' }}>{t('Ekran.UrunSayisi', tuslar.length)}</span>}
          <span style={{ flex: 1 }} />
          {secenekler.length > 1 && (
            <div style={{ height: 40, borderRadius: 10, paddingLeft: 10, border: '1px solid var(--color-kasa-kenar)', display: 'flex', alignItems: 'center', maxWidth: 180 }} title={t('Satis.PaletIpucu')}>
              <KasaSecim olcu="palet" secenekler={secenekler.map((p) => ({ deger: p.uid, etiket: p.ad, metin: p.ad }))} deger={aktif} degisti={paletSec} style={{ maxWidth: 150 }} />
            </div>
          )}
          {sagUst}
        </div>

        {kategoriler.length === 0 ? (
          <div style={{ flex: 1, display: 'grid', placeItems: 'center', fontSize: 13, color: 'var(--color-kasa-metin-soluk)' }}>{t('Satis.KategoriYok')}</div>
        ) : (
          <div data-hizli-tuslar="" style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gridAutoRows: TUS_YUKSEKLIGI, gap: 8 }}>
              {tuslar.map((x) => {
                const ad = x.ad || x.urun?.ad || ''
                const f = !x.urun ? null : sepet.anlikFiyatYeterli ? urunFiyati(x.urun) : (baglamFiyatlari?.get(x.urun.uid) ?? null)
                const adet = x.urun ? sepette.get(x.urun.uid) : undefined
                return (
                  <KasaDugme
                    key={x.uid}
                    kip="acikYuzey"
                    data-hizli-tus={ad}
                    onClick={() => tusaBasildi(x)}
                    style={{
                      position: 'relative',
                      padding: 4,
                      borderRadius: 12,
                      overflow: 'hidden',
                      background: x.zeminRengi || 'var(--color-kasa-kart)',
                      border: `${adet ? 2 : 1}px solid ${adet ? 'var(--color-kasa-mavi)' : 'var(--color-kasa-kenar)'}`,
                    }}
                  >
                    <TusYuzu
                      girdi={{
                        etiket: ad,
                        detay: x.detay,
                        fiyat: f ? tlBicim(f) : sepet.anlikFiyatYeterli || !x.urun ? '' : '—',
                        yaziRengi: x.yaziRengi || (x.zeminRengi ? '' : 'var(--color-kasa-metin)'),
                        yaziBoyu: x.yaziBoyu,
                        kalin: x.kalin,
                        detayRengi: x.detayRengi,
                        detayBoyu: x.detayBoyu,
                        detayKalin: x.detayKalin,
                      }}
                      yerlesim={yerlesim}
                    />
                    {adet && (
                      <span
                        data-sepette=""
                        style={{ position: 'absolute', right: 6, top: 6, borderRadius: 9, padding: '1px 7px', fontSize: 11, fontWeight: 700, background: 'var(--color-kasa-mavi)', color: '#fff' }}
                      >
                        {t('Ekran.Sepette', miktarGoster(adet))}
                      </span>
                    )}
                  </KasaDugme>
                )
              })}
            </div>
          </div>
        )}

        {alt && (
          <div data-islem-dugmeleri="" style={{ borderTop: '1px solid var(--color-kasa-kenar)', paddingTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {alt}
          </div>
        )}
      </div>
    </div>
  )
}

/** Sol alttaki işlem düğmesi: kenarlı, simgeli, kısayol ipuçlu. */
export function IslemDugmesi({ simge, metin, ipucu, tikla, veri, rozet }: { simge: string; metin: string; ipucu?: string; tikla: () => void; veri: string; rozet?: ReactNode }) {
  return (
    <KasaDugme kip="kenarli" onClick={tikla} title={ipucu} data-islem={veri} style={{ height: 40, padding: '0 12px', borderRadius: 10, gap: 8 }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Simge ad={simge} boyut={18} />
        <span style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' }}>{metin}</span>
        {rozet}
      </span>
    </KasaDugme>
  )
}

const NUM_TUSLARI = ['7', '8', '9', '4', '5', '6', '1', '2', '3', ',', '0', '*']

/** Tuş takımı: düğmeye basınca ızgaranın üstünde açılır; tuşlar barkod kutusuna yazar. */
export function TusTakimiDugmesi({ yaz, sil, gonder }: { yaz: (tus: string) => void; sil: () => void; gonder: () => void }) {
  const [acik, setAcik] = useState(false)
  return (
    <span style={{ position: 'relative', display: 'inline-flex' }}>
      <KasaDugme kip="kenarli" etkin={acik} onClick={() => setAcik((a) => !a)} data-islem="tusTakimi" style={{ height: 40, padding: '0 12px', borderRadius: 10, gap: 8 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Simge ad="Calculator" boyut={18} />
          <span style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' }}>{t('Ekran.TusTakimi')}</span>
        </span>
      </KasaDugme>
      {acik && (
        <div
          data-numpad=""
          style={{
            position: 'absolute',
            bottom: 48,
            left: 0,
            zIndex: 2,
            width: 232,
            background: 'var(--color-kasa-kart)',
            border: '1px solid var(--color-kasa-kenar)',
            borderRadius: 14,
            padding: 8,
            boxShadow: 'var(--shadow-kasa-kart)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {NUM_TUSLARI.map((tus) => (
              <KasaDugme key={tus} kip="numTus" onMouseDown={(e) => e.preventDefault()} onClick={() => yaz(tus)}>
                {tus}
              </KasaDugme>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 6 }}>
            <KasaDugme kip="numTus" onMouseDown={(e) => e.preventDefault()} onClick={sil} style={{ background: 'var(--color-kasa-kirmizi-zemin)', color: 'var(--color-kasa-kirmizi)' }} aria-label="⌫">
              <Simge ad="BackspaceOutline" boyut={20} />
            </KasaDugme>
            <KasaDugme kip="numTus" zemin="yesil" onMouseDown={(e) => e.preventDefault()} onClick={gonder} style={{ color: '#fff', fontSize: 16, fontWeight: 600 }}>
              {t('Satis.NumpadEkle')}
            </KasaDugme>
          </div>
        </div>
      )}
    </span>
  )
}
