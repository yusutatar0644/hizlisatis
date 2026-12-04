// KATEGORİLER (Hızlı Satış `KategorilerDialog`, 900×640, en az 700×480) — ürün kategorisi listesi.
// İki kapıdan açılır, tek penceredir: çekmecede Ürünler'in altındaki "Kategoriler" ve ürün kartındaki
// kategori kutusunun yanındaki liste düğmesi (ürün kartı `sonuc` ile eklenen/değişen bilgisini alır).
//
// Liste ağaç sırasıyla gelir (alt kategori üstünün hemen ardında); girinti yalnız görseldir. Ekleme ve
// düzeltme AYRI kartta yapılır. Silme sunucuda reddedilebilir — alt kategorisi ya da bağlı ürünü olan
// kategori silinmez; sunucunun Türkçe nedeni bantta "Silinemedi: …" diye görünür. Liste hep sunucudan
// okunur (Y1); her yazımdan sonra kategori ve ürün sorguları tazelenir (G33).
//
// Görünüm Müşteri Seç'inkidir: kasaAlan arama, Tümü/Aktif/Pasif büyük hap, yeşil Yeni Kategori,
// çerçeveli geniş satırlı ızgara, alt bantta Düzelt · Sil (solda) ve Kapat (sağda). Klavye: açılışta
// imleç aramada, ↓ ya da Enter listeye geçer, listede Enter düzeltir, Esc her yerde kapatır.
import { useRef, useState, type KeyboardEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { EylemDugmesi, HapSecici, Izgara, KasaSimgeleri, Simge, sor, type IzgaraSutunu } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { useArkaOfisIsi, hataBandi } from '@/kabuk/arka-ofis/ortak'
import {
  adGorunumu,
  kategoriSatirlari,
  kategoriTamAd,
  KATEGORI_DURUMLARI,
  type KategoriOgesi,
  type KategoriSatiri,
} from '@/govde/arka-ofis/kategoriler/kategori'
import { kategoriler, kategoriSil, qk } from '@/tel/api/arka-ofis/kategoriler/kategori'
import KategoriKartiPenceresi from './KategoriKartiPenceresi'
import { AciklamaliPencere, AramaKutusu, Ton, izgarayaGec, useSorguBandi } from './pencere-parcalari'

/** Ürün kartının okuduğu sonuç (Hızlı Satış `Eklenen` · `Degisti` · `Kategoriler`). */
export interface KategorilerSonucu {
  /** Bu pencerede EKLENEN son kategori — ürün kartı onu seçili yapar. */
  eklenen: KategoriOgesi | null
  /** Kaydetme ya da silme oldu mu. */
  degisti: boolean
  /** Sunucudan son okunan liste. */
  kategoriler: readonly KategoriOgesi[]
}

export interface KategorilerPenceresiOzellikleri extends Omit<PencereOzellikleri, 'secenek'> {
  secenek?: unknown
  /** Kapanırken çağrılır (ürün kartı kapısı). */
  sonuc?: (s: KategorilerSonucu) => void
}

const SUTUNLAR: IzgaraSutunu<KategoriSatiri>[] = [
  { kimlik: 'ad', baslik: t('Kategoriler.Ad'), genislik: 400, deger: s => <Ton kalin={s.derinlik === 0}>{adGorunumu(s)}</Ton> },
  { kimlik: 'kod', baslik: t('Kategoriler.Kod'), genislik: 190, deger: s => s.kategori.kod },
  {
    kimlik: 'durum',
    baslik: t('Kategoriler.Durum'),
    genislik: 110,
    deger: s => <Ton ton={s.kategori.durum ? 'birincil' : 'soluk'}>{t(s.kategori.durum ? 'Kategoriler.Aktif' : 'Kategoriler.Pasif')}</Ton>,
  },
]

export default function KategorilerPenceresi({ kapat, sonuc }: KategorilerPenceresiOzellikleri) {
  const qc = useQueryClient()
  const is0 = useArkaOfisIsi()
  const sorgu = useQuery({ queryKey: qk.liste(), queryFn: kategoriler })
  const is = useSorguBandi(is0, sorgu)
  const liste = sorgu.data ?? []
  const yuklendi = sorgu.isSuccess

  const [arama, setArama] = useState('')
  const [durumSira, setDurumSira] = useState(0)
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [kart, setKart] = useState<{ kategori: KategoriOgesi | null } | null>(null)
  const eklenen = useRef<KategoriOgesi | null>(null)
  const degisti = useRef(false)
  const izgaraKabi = useRef<HTMLDivElement>(null)

  const satirlar = kategoriSatirlari(liste, arama, KATEGORI_DURUMLARI[durumSira] ?? 'hepsi')
  const secili = satirlar.find(s => s.kategori.uid === seciliUid) ?? null
  const bos = yuklendi && satirlar.length === 0

  const kapanis = () => {
    sonuc?.({ eklenen: eklenen.current, degisti: degisti.current, kategoriler: qc.getQueryData<KategoriOgesi[]>(qk.liste()) ?? liste })
    kapat()
  }

  // Liste + ürün sorguları: ürün kartı ve ürün listesi kategoriyi sunucudan yeniden okur.
  const tazele = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: qk.kok }), qc.invalidateQueries({ queryKey: ['ao-urunler'] })])
  }

  const duzelt = () => {
    if (is.secimVarMi(secili)) setKart({ kategori: secili!.kategori })
  }

  const kaydedildi = async (k: KategoriOgesi, yeni: boolean) => {
    setKart(null)
    degisti.current = true
    if (yeni) eklenen.current = k
    await tazele()
    is.bantGoster(t(yeni ? 'Kategoriler.Eklendi' : 'Kategoriler.Guncellendi'), 'basari')
  }

  const sil = async () => {
    if (!is.secimVarMi(secili) || !secili) return
    const k = secili.kategori
    if (!(await sor(t('Kategoriler.SilBaslik'), t('Kategoriler.SilSoru', kategoriTamAd(k)), 'uyari'))) return
    // Ret nedeni (alt kategori / bağlı ürün) bantta "Silinemedi: …" diye kalır.
    let hata: unknown = null
    await is.tekYazim(async () => {
      try {
        await kategoriSil(k.uid)
      } catch (e) {
        hata = e
      }
    })
    if (hata) {
      is.bantGoster(t('Kategoriler.Silinemedi', hataBandi(hata).mesaj), 'hata')
      return
    }
    degisti.current = true
    if (eklenen.current?.uid === k.uid) eklenen.current = null
    setSeciliUid(null)
    await tazele()
    is.bantGoster(t('Kategoriler.Silindi', k.ad), 'basari')
  }

  const aramaTusu = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    if (e.key !== 'ArrowDown' && e.key !== 'Enter') return
    if (izgarayaGec(izgaraKabi.current, satirlar, secili !== null, s => setSeciliUid(s.kategori.uid))) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  return (
    <>
      <AciklamaliPencere
        baslik={t('Kategoriler.Baslik')}
        aciklama={t('Kategoriler.Aciklama', liste.length)}
        kapat={kapanis}
        is={is}
        // Çekmeceden açılınca sayfadır (ana pencereyi kaplar); ürün kartından açılınca kartın üstünde pencere.
        kapla={!sonuc}
        genislik={900}
        yukseklik={640}
        enAzGenislik={700}
        enAzYukseklik={480}
        altSerit={false}
        kaydir={false}
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', columnGap: 8, marginBottom: 12 }}>
          <AramaKutusu data-ilk-odak="" value={arama} ipucu={t('Kategoriler.AraIpucu')} onChange={e => setArama(e.target.value)} onKeyDown={aramaTusu} aria-label={t('Kategoriler.AraIpucu')} />
          <HapSecici buyuk secenekler={[t('Kategoriler.Tumu'), t('Kategoriler.Aktif'), t('Kategoriler.Pasif')]} secili={durumSira} degisti={setDurumSira} />
          <EylemDugmesi tur="onay" simge={KasaSimgeleri.Arti} metin={t('Kategoriler.Yeni')} onClick={() => setKart({ kategori: null })} />
        </div>
        <div
          ref={izgaraKabi}
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 10,
            border: '1px solid var(--tb-border)',
            overflow: 'hidden',
            background: 'var(--tb-grid-surface)',
          }}
        >
          {bos ? (
            <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, pointerEvents: 'none' }}>
              <Simge ad={KasaSimgeleri.Kategoriler} boyut={40} style={{ opacity: 0.5 }} />
              <div data-bos="" style={{ opacity: 0.7, textAlign: 'center' }}>
                {t(liste.length === 0 ? 'Kategoriler.Bos' : 'Kategoriler.AramaBos')}
              </div>
            </div>
          ) : (
            <Izgara
              veri={satirlar}
              sutunlar={SUTUNLAR}
              satirKimligi={s => s.kategori.uid}
              secili={secili?.kategori.uid ?? null}
              seciliDegisti={uid => setSeciliUid(uid)}
              etkinlestir={s => setKart({ kategori: s.kategori })}
              yogunluk="rahat"
              yaziBoyu={15}
              aria-label={t('Kategoriler.Baslik')}
              style={{ flex: '1 1 auto', minHeight: 0, border: 0, borderRadius: 0 }}
            />
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto auto 1fr auto auto', columnGap: 8, alignItems: 'center', marginTop: 14 }}>
          <EylemDugmesi simge="PencilOutline" metin={t('Kategoriler.Duzelt')} onClick={duzelt} />
          <EylemDugmesi tur="silme" simge={KasaSimgeleri.Cop} metin={t('Kategoriler.Sil')} onClick={() => void sil()} />
          <span />
          <span style={{ fontSize: 12, opacity: 0.6 }}>{t('Kategoriler.KlavyeIpucu')}</span>
          <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('tb.Common.Close')} onClick={() => !is.mesgul && kapanis()} />
        </div>
      </AciklamaliPencere>
      {kart && (
        <KategoriKartiPenceresi
          kategori={kart.kategori}
          liste={liste}
          kapat={() => setKart(null)}
          kaydedildi={k => void kaydedildi(k, kart.kategori === null)}
        />
      )}
    </>
  )
}
