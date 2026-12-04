// KATEGORİ KARTI (Hızlı Satış `KategoriKartiDialog`, 640×640) — ürün kategorisi ekle/düzelt. Tek
// pencere, iki kip. Kasa yalnız ÜRÜN ailesini açar (kapsam 0). PARAMETRE ŞABLONU ve VİTRİN alanları
// gösterilmez ama KORUNUR — güncelleme sunucuda tam üzerine yazdığından gövde mevcut değerleri aynen
// geri gönderir. Üst kategori seçeneklerinde kategorinin kendisi ve kendi alt ağacı yoktur (döngü
// olmasın). "Kategoriye Özel Alanlar" bu kategoriyi seçen ürün kartlarında çıkacak ek alanlardır.
// Kod, Sıra ve Ad kutusunda Enter kaydeder; özel alan kutularında Enter kaydetmez.
import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Anahtar, KasaAlan, KasaSecim, OnayKutusu, Simge, TAMAM_IPTAL, type SecimSecenegi } from '@/bilesen'
import { t } from '@/metin'
import { FormAlani, useAdKutusu, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import {
  anahtarUret,
  etiketDegisti,
  KATEGORI_ALAN_TIPLERI,
  kategoriGirdisi,
  kategoriKartiCoz,
  kategoriTamAd,
  secenekleriAyir,
  ustSecenekleri,
  yeniAlan,
  yeniKategoriKarti,
  type KategoriAlani,
  type KategoriAlanTipi,
  type KategoriOgesi,
} from '@/govde/arka-ofis/kategoriler/kategori'
import { adYazimi, kategoriKaydet, qk } from '@/tel/api/arka-ofis/kategoriler/kategori'
import { AciklamaliPencere } from './pencere-parcalari'

const ETIKET_GENISLIGI = 96
const MONO: CSSProperties = { fontFamily: 'Consolas, Menlo, monospace' }

export interface KategoriKartiPenceresiOzellikleri {
  /** null = yeni kategori; dolu = düzeltme (liste yanıtındaki TAM kayıt). */
  kategori: KategoriOgesi | null
  /** Firmanın ürün kategorileri — üst kategori seçenekleri buradan. */
  liste: readonly KategoriOgesi[]
  kapat: () => void
  /** Sunucunun kaydettiği kategori (başarıda; pencereyi çağıran kapatır). */
  kaydedildi: (k: KategoriOgesi) => void
}

interface AlanSatiri {
  id: number
  alan: KategoriAlani
  /** Seçenekler kutusunun metni (yazıldığı gibi). */
  seceneklerMetni: string
}

/** Kenarlıklı, hafif yükseltilmiş kutu (köşe 10, 14,12 dolgu). */
function Kutu({ children }: { children: ReactNode }) {
  return (
    <div style={{ borderRadius: 10, border: '1px solid var(--tb-border)', padding: '12px 14px', background: 'var(--tb-surface-raised)', display: 'flex', flexDirection: 'column', gap: 8 }}>
      {children}
    </div>
  )
}

/** Başlık + açıklama solda, anahtar sağda. */
function Anahtarli({ baslik, aciklama, children }: { baslik: string; aciklama?: string; children: ReactNode }) {
  return (
    <Kutu>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', columnGap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontWeight: 500 }}>{baslik}</span>
          {aciklama && <span style={{ fontSize: 12, opacity: 0.7 }}>{aciklama}</span>}
        </div>
        {children}
      </div>
    </Kutu>
  )
}

/** Etiketi üstte duran küçük alan (özel alan satırları). */
function Ust({ etiket, children }: { etiket: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
      <span style={{ fontSize: 11, opacity: 0.7 }}>{etiket}</span>
      {children}
    </div>
  )
}

const ikili = (bosluk: number): CSSProperties => ({ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: bosluk, alignItems: 'start' })

/** Özel alan kutularında Enter kartı kaydetmez. */
const enterYut = (e: KeyboardEvent) => {
  if (e.key === 'Enter') e.preventDefault()
}

export default function KategoriKartiPenceresi({ kategori, liste, kapat, kaydedildi }: KategoriKartiPenceresiOzellikleri) {
  const is = useArkaOfisIsi()
  const ilk = useRef(kategori ? kategoriKartiCoz(kategori) : yeniKategoriKarti())
  const yaziKipi = useQuery({ queryKey: qk.adYazimi(), queryFn: adYazimi })

  const [kod, setKod] = useState(ilk.current.kod)
  const [ad, setAd] = useState(ilk.current.ad)
  const [sira, setSira] = useState(ilk.current.sira)
  const [ustUid, setUstUid] = useState(ilk.current.ustUid)
  const [eksiMuaf, setEksiMuaf] = useState(ilk.current.eksiStokMuaf)
  const [durum, setDurum] = useState(ilk.current.durum)
  const sayac = useRef(0)
  const [alanlar, setAlanlar] = useState<AlanSatiri[]>(() =>
    ilk.current.alanlar.map(a => ({ id: ++sayac.current, alan: a, seceneklerMetni: a.secenekler.join(', ') })),
  )
  // Okunamazsa "kelime" (Hızlı Satış ile aynı).
  const adKutusu = useAdKutusu(ad, setAd, yaziKipi.data ?? 'kelime')

  const ustler: SecimSecenegi<string>[] = [
    { deger: '', etiket: t('KategoriKarti.UstYok') },
    ...ustSecenekleri(liste, kategori).map(c => ({ deger: c.uid, etiket: kategoriTamAd(c) })),
  ]
  // Kayıtlı üst listede yoksa seçenek olarak kalır: kutunun boş görünmesi kaydı sessizce köke taşırdı.
  if (ilk.current.ustUid.length > 0 && !ustler.some(s => s.deger === ilk.current.ustUid))
    ustler.push({ deger: ilk.current.ustUid, etiket: ilk.current.ustUid })

  const alanYaz = (id: number, degis: (s: AlanSatiri) => AlanSatiri) => setAlanlar(l => l.map(s => (s.id === id ? degis(s) : s)))

  const kaydet = async () => {
    if (is.mesgul) return
    const adBicimli = adKutusu.bicimle()
    let sonuc: KategoriOgesi | null = null
    const tamam = await is.tekYazim(async () => {
      const girdi = kategoriGirdisi({
        mevcut: kategori,
        kod,
        ad: adBicimli,
        ustUid,
        sira,
        durum: kategori === null || durum,
        eksiStokMuaf: eksiMuaf,
        alanlar: alanlar.map(s => s.alan),
      })
      sonuc = await kategoriKaydet(kategori?.uid ?? '', girdi)
    })
    if (tamam && sonuc) kaydedildi(sonuc)
  }

  return (
    <AciklamaliPencere
      baslik={t(kategori ? 'KategoriKarti.DuzeltBaslik' : 'KategoriKarti.YeniBaslik')}
      aciklama={kategori ? kategoriTamAd(kategori) : t('KategoriKarti.YeniAciklama')}
      kapat={kapat}
      is={is}
      genislik={640}
      yukseklik={640}
      dugmeler={TAMAM_IPTAL}
      tamamMetni={t(kategori ? 'tb.Common.Save' : 'KategoriKarti.Ekle')}
      kabul={() => void kaydet()}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginRight: 4 }}>
        <div style={ikili(12)}>
          <FormAlani etiket={t('KategoriKarti.Kod')} zorunlu etiketGenisligi={ETIKET_GENISLIGI}>
            <KasaAlan olcu="form" data-ilk-odak="" value={kod} ipucu={t('KategoriKarti.KodIpucu')} onChange={e => setKod(e.target.value)} style={MONO} aria-label={t('KategoriKarti.Kod')} />
          </FormAlani>
          <FormAlani etiket={t('KategoriKarti.Sira')} etiketGenisligi={ETIKET_GENISLIGI}>
            <KasaAlan olcu="form" value={sira} onChange={e => setSira(e.target.value)} kutuStili={{ width: 96 }} style={{ textAlign: 'right' }} aria-label={t('KategoriKarti.Sira')} />
          </FormAlani>
        </div>
        <div style={ikili(12)}>
          <FormAlani etiket={t('KategoriKarti.Ad')} zorunlu etiketGenisligi={ETIKET_GENISLIGI}>
            <KasaAlan olcu="form" value={ad} ipucu={t('KategoriKarti.AdIpucu')} {...adKutusu.girdi} aria-label={t('KategoriKarti.Ad')} />
          </FormAlani>
          <FormAlani etiket={t('KategoriKarti.Ust')} etiketGenisligi={ETIKET_GENISLIGI}>
            <KasaSecim olcu="form" secenekler={ustler} deger={ustUid} degisti={setUstUid} aria-label={t('KategoriKarti.Ust')} />
          </FormAlani>
        </div>
        <Kutu>
          <span style={{ fontWeight: 600 }}>{t('KategoriKarti.OzelAlanlar')}</span>
          <span style={{ fontSize: 11, opacity: 0.7 }}>{t('KategoriKarti.OzelAlanlarAciklama')}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {alanlar.length === 0 ? (
              <div style={{ borderRadius: 8, border: '1px solid var(--tb-border)', padding: '16px 14px', fontSize: 12, opacity: 0.7, textAlign: 'center' }}>{t('KategoriKarti.AlanYok')}</div>
            ) : (
              alanlar.map(s => (
                <div
                  key={s.id}
                  data-ozel-alan=""
                  onKeyDown={enterYut}
                  style={{ borderRadius: 8, border: '1px solid var(--tb-border)', padding: '10px 12px', background: 'var(--tb-surface)', display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 8 }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                    <div style={ikili(10)}>
                      <Ust etiket={t('KategoriKarti.AlanAdi')}>
                        <KasaAlan olcu="form" value={s.alan.etiket} ipucu={t('KategoriKarti.AlanAdiIpucu')} onChange={e => alanYaz(s.id, x => ({ ...x, alan: etiketDegisti(x.alan, e.target.value) }))} aria-label={t('KategoriKarti.AlanAdi')} />
                      </Ust>
                      <Ust etiket={t('KategoriKarti.Anahtar')}>
                        <KasaAlan
                          olcu="form"
                          value={s.alan.anahtar}
                          ipucu={t('KategoriKarti.AnahtarIpucu')}
                          onChange={e => alanYaz(s.id, x => ({ ...x, alan: { ...x.alan, anahtar: anahtarUret(e.target.value) } }))}
                          style={{ ...MONO, fontSize: 12 }}
                          aria-label={t('KategoriKarti.Anahtar')}
                        />
                      </Ust>
                    </div>
                    <div style={{ ...ikili(10), alignItems: 'end' }}>
                      <Ust etiket={t('KategoriKarti.Tip')}>
                        <KasaSecim<KategoriAlanTipi>
                          olcu="form"
                          secenekler={KATEGORI_ALAN_TIPLERI.map(x => ({ deger: x.tip, etiket: x.etiket }))}
                          deger={s.alan.tip}
                          degisti={tip => alanYaz(s.id, x => ({ ...x, alan: { ...x.alan, tip } }))}
                          aria-label={t('KategoriKarti.Tip')}
                        />
                      </Ust>
                      <OnayKutusu isaretli={s.alan.zorunlu} degisti={z => alanYaz(s.id, x => ({ ...x, alan: { ...x.alan, zorunlu: z } }))}>
                        {t('KategoriKarti.Zorunlu')}
                      </OnayKutusu>
                    </div>
                    {s.alan.tip === 'select' && (
                      <Ust etiket={t('KategoriKarti.Secenekler')}>
                        <KasaAlan
                          olcu="form"
                          value={s.seceneklerMetni}
                          ipucu={t('KategoriKarti.SeceneklerIpucu')}
                          onChange={e => alanYaz(s.id, x => ({ ...x, seceneklerMetni: e.target.value, alan: { ...x.alan, secenekler: secenekleriAyir(e.target.value) } }))}
                          aria-label={t('KategoriKarti.Secenekler')}
                        />
                      </Ust>
                    )}
                  </div>
                  <button
                    type="button"
                    className="tb-dugme"
                    title={t('KategoriKarti.AlanSil')}
                    aria-label={t('KategoriKarti.AlanSil')}
                    onClick={() => setAlanlar(l => l.filter(x => x.id !== s.id))}
                    style={{ width: 34, alignSelf: 'start', display: 'grid', placeItems: 'center', padding: '6px 0' }}
                  >
                    <Simge ad="TrashCanOutline" boyut={16} />
                  </button>
                </div>
              ))
            )}
          </div>
          <button
            type="button"
            className="tb-dugme"
            onClick={() => setAlanlar(l => [...l, { id: ++sayac.current, alan: yeniAlan(), seceneklerMetni: '' }])}
            style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Simge ad="Plus" boyut={14} />
            <span>{t('KategoriKarti.AlanEkle')}</span>
          </button>
        </Kutu>
        <Anahtarli baslik={t('KategoriKarti.EksiMuaf')} aciklama={t('KategoriKarti.EksiMuafAciklama')}>
          <Anahtar acik={eksiMuaf} degisti={setEksiMuaf} />
        </Anahtarli>
        {/* Durum yalnız düzeltmede: yeni kategori aktif doğar. */}
        {kategori && (
          <Anahtarli baslik={t('KategoriKarti.Durum')}>
            <Anahtar acik={durum} degisti={setDurum} acikMetni={t('Kategoriler.Aktif')} kapaliMetni={t('Kategoriler.Pasif')} />
          </Anahtarli>
        )}
      </div>
    </AciklamaliPencere>
  )
}
