// ÜRÜN LİSTESİ FİLTRE PANELİ (Hızlı Satış `UrunlerDialog.Filtre`) — Filtre düğmesiyle açılan üç satırlık
// süzgeç. Metin kutuları ve koleksiyon seçimi gecikmeli, seçim kutuları anında arar; metin kutusunda
// Enter hemen arar. Kapalı firma modülünün alanı ve seçeneği çizilmez (G69): Takip Tipi seri/lot,
// Koleksiyon koleksiyon modülüyle; kart tipinde Varyant/Set/Siparişe Üretim kendi modülüyle görünür.
// Marka/Model/Üretim yeri ve koleksiyon listeleri panel ilk açıldığında okunur; okunamazsa yalnız "Tümü".
import { useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Acilir, EylemDugmesi, KasaAlan, KasaSecim, OnayKutusu, Simge, type SecimSecenegi } from '@/bilesen'
import { t } from '@/metin'
import { useOturum } from '@/kabuk/oturum/baglam'
import { kdvEtiketi } from '@/govde/ayar/kdv-departmani'
import { TANIM_ANAHTARI, kartTipiAdi, kartTipiSecenekleri, koleksiyonMetni, takipTipleri, type UrunListeSuzgeci } from '@/govde/arka-ofis/urunler/liste'
import { kdvListele, kdvQk } from '@/tel/api/ayar/kdv'
import { koleksiyonlar as koleksiyonlariOku, tanimListesi } from '@/tel/api/arka-ofis/urunler/api'
import { qk } from '@/tel/api/arka-ofis/urunler/qk'
import { MONO } from './parcalar'

export interface UrunFiltrePaneliOzellikleri {
  suzgec: UrunListeSuzgeci
  /** `hemen` = gecikmesiz ara (seçim kutusu, Enter). */
  degisti: (s: UrunListeSuzgeci, hemen: boolean) => void
  temizle: () => void
  kodRef: RefObject<HTMLInputElement | null>
}

function Alan({ etiket, children }: { etiket: string; children: ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--tb-text-secondary)' }}>{etiket}</span>
      {children}
    </label>
  )
}

export function UrunFiltrePaneli({ suzgec, degisti, temizle, kodRef }: UrunFiltrePaneliOzellikleri) {
  const oturum = useOturum()
  const izleme = oturum.modulAcik('tracking')
  const koleksiyonModulu = oturum.modulAcik('collections')
  const kdvSorgusu = useQuery({ queryKey: kdvQk.liste(), queryFn: kdvListele })
  const markaSorgusu = useQuery({ queryKey: qk.tanim(TANIM_ANAHTARI.marka), queryFn: () => tanimListesi(TANIM_ANAHTARI.marka) })
  const modelSorgusu = useQuery({ queryKey: qk.tanim(TANIM_ANAHTARI.model), queryFn: () => tanimListesi(TANIM_ANAHTARI.model) })
  const uySorgusu = useQuery({ queryKey: qk.tanim(TANIM_ANAHTARI.uretimYeri), queryFn: () => tanimListesi(TANIM_ANAHTARI.uretimYeri) })
  const koleksiyonSorgusu = useQuery({ queryKey: qk.koleksiyonlar(), queryFn: koleksiyonlariOku, enabled: koleksiyonModulu })
  const [koleksiyonAcik, setKoleksiyonAcik] = useState(false)
  const koleksiyonCapa = useRef<HTMLButtonElement>(null)

  const metin = (alan: 'kod' | 'barkod' | 'ureticiKodu' | 'ad', etiket: string, ref?: RefObject<HTMLInputElement | null>) => (
    <Alan etiket={etiket}>
      <KasaAlan
        ref={ref}
        value={suzgec[alan]}
        onChange={e => degisti({ ...suzgec, [alan]: e.target.value }, false)}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          e.stopPropagation()
          degisti(suzgec, true)
        }}
        style={alan === 'barkod' ? { fontFamily: MONO } : undefined}
        aria-label={etiket}
      />
    </Alan>
  )

  const secim = <T,>(etiket: string, secenekler: SecimSecenegi<T | null>[], deger: T | null, yaz: (d: T | null) => UrunListeSuzgeci) => (
    <Alan etiket={etiket}>
      <KasaSecim<T | null> secenekler={secenekler} deger={secenekler.some(s => Object.is(s.deger, deger)) ? deger : null} degisti={d => degisti(yaz(d), true)} aria-label={etiket} />
    </Alan>
  )

  const tumu = t('UrunListe.Tumu')
  const dizi = (l: readonly string[]): SecimSecenegi<string | null>[] => [{ deger: null, etiket: tumu }, ...l.map(x => ({ deger: x, etiket: x }))]
  const deptS: SecimSecenegi<string | null>[] = [{ deger: null, etiket: tumu }, ...(kdvSorgusu.data ?? []).map(d => ({ deger: d.uid, etiket: kdvEtiketi(d) }))]
  const kdvDurumuS: SecimSecenegi<boolean | null>[] = [
    { deger: null, etiket: tumu },
    { deger: true, etiket: t('UrunKarti.KdvDahilSecenek') },
    { deger: false, etiket: t('UrunKarti.KdvHaricSecenek') },
  ]
  const takipS: SecimSecenegi<number | null>[] = [{ deger: null, etiket: tumu }, ...takipTipleri().map(x => ({ deger: x.kod, etiket: x.ad }))]
  const kartTipiS: SecimSecenegi<number | null>[] = [{ deger: null, etiket: tumu }, ...kartTipiSecenekleri(k => oturum.modulAcik(k)).map(x => ({ deger: x, etiket: kartTipiAdi(x) }))]

  const koleksiyonListesi = koleksiyonSorgusu.data ?? []
  const secili = new Set(suzgec.koleksiyonUidleri)
  const koleksiyonSec = (uid: string, sec: boolean) => {
    const y = new Set(secili)
    if (sec) y.add(uid)
    else y.delete(uid)
    degisti({ ...suzgec, koleksiyonUidleri: koleksiyonListesi.filter(k => y.has(k.uid)).map(k => k.uid) }, false)
  }

  const satir = (sutunlar: string, children: ReactNode) => <div style={{ display: 'grid', gridTemplateColumns: sutunlar, columnGap: 12, alignItems: 'end' }}>{children}</div>

  return (
    <div data-filtre-paneli="" style={{ marginTop: 10, borderRadius: 10, border: '1px solid var(--tb-border)', padding: '12px 14px', background: 'var(--tb-surface-raised)', display: 'flex', flexDirection: 'column', gap: 10 }}>
      {satir(
        '1fr 1fr 1fr',
        <>
          {metin('kod', t('UrunListe.Filtre.UrunKodu'), kodRef)}
          {metin('barkod', t('UrunListe.Filtre.Barkod'))}
          {metin('ureticiKodu', t('UrunListe.Filtre.UreticiKodu'))}
        </>,
      )}
      {satir(
        'repeat(5, minmax(0, 1fr))',
        <>
          {metin('ad', t('UrunListe.Filtre.UrunAdi'))}
          {secim(t('UrunListe.Filtre.KdvDepartmani'), deptS, suzgec.kdvDepartmani || null, d => ({ ...suzgec, kdvDepartmani: d ?? '' }))}
          {secim(t('UrunListe.Filtre.KdvDurumu'), kdvDurumuS, suzgec.kdvDahil, d => ({ ...suzgec, kdvDahil: d }))}
          {izleme ? secim(t('UrunListe.Filtre.TakipTipi'), takipS, suzgec.takipTipi, d => ({ ...suzgec, takipTipi: d })) : <div />}
          {secim(t('UrunListe.Filtre.KartTipi'), kartTipiS, suzgec.kartTipi, d => ({ ...suzgec, kartTipi: d }))}
        </>,
      )}
      {satir(
        'repeat(4, minmax(0, 1fr)) auto',
        <>
          {secim(t('UrunListe.Filtre.Marka'), dizi(markaSorgusu.data ?? []), suzgec.marka || null, d => ({ ...suzgec, marka: d ?? '' }))}
          {secim(t('UrunListe.Filtre.Model'), dizi(modelSorgusu.data ?? []), suzgec.model || null, d => ({ ...suzgec, model: d ?? '' }))}
          {koleksiyonModulu ? (
            <Alan etiket={t('UrunListe.Filtre.Koleksiyon')}>
              <button
                ref={koleksiyonCapa}
                type="button"
                aria-label={t('UrunListe.Filtre.Koleksiyon')}
                onClick={() => setKoleksiyonAcik(a => !a)}
                style={{
                  height: 48,
                  borderRadius: 10,
                  border: '1px solid var(--color-kasa-kenar)',
                  background: 'var(--color-kasa-kart)',
                  color: 'var(--color-kasa-metin)',
                  padding: '0 10px 0 14px',
                  fontSize: 17,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  minWidth: 0,
                  cursor: 'pointer',
                }}
              >
                <span style={{ flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left' }}>{koleksiyonMetni(koleksiyonListesi, secili)}</span>
                <Simge ad="ChevronDown" boyut={18} style={{ marginLeft: 8, color: 'var(--color-kasa-metin-ikincil)' }} />
              </button>
              <Acilir acik={koleksiyonAcik} kapat={() => setKoleksiyonAcik(false)} capa={koleksiyonCapa} capaGenisligi stil={{ minWidth: 220 }}>
                <div style={{ padding: 6, maxHeight: 360, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {koleksiyonListesi.length === 0 ? (
                    <div style={{ fontSize: 15, margin: '12px 10px', color: 'var(--color-kasa-metin-ikincil)' }}>
                      {t(koleksiyonSorgusu.isError ? 'UrunListe.Filtre.KoleksiyonOkunamadi' : 'UrunListe.Filtre.KoleksiyonYok')}
                    </div>
                  ) : (
                    koleksiyonListesi.map(k => (
                      <div key={k.uid} style={{ minHeight: 44, display: 'flex', alignItems: 'center', padding: '0 8px', fontSize: 15 }}>
                        <OnayKutusu isaretli={secili.has(k.uid)} degisti={v => koleksiyonSec(k.uid, v)}>
                          {k.aktif ? k.ad : t('UrunListe.Filtre.Pasif', k.ad)}
                        </OnayKutusu>
                      </div>
                    ))
                  )}
                </div>
              </Acilir>
            </Alan>
          ) : (
            <div />
          )}
          {secim(t('UrunListe.Filtre.UretimYeri'), dizi(uySorgusu.data ?? []), suzgec.uretimYeri || null, d => ({ ...suzgec, uretimYeri: d ?? '' }))}
          <EylemDugmesi simge="FilterRemoveOutline" metin={t('UrunListe.FiltreTemizle')} onClick={temizle} />
        </>,
      )}
    </div>
  )
}
