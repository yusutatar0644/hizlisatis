// ÜRÜN ARA / FİYAT GÖR — satış ekranının iki arama penceresi (Hızlı Satış UrunAraDialog). Liste
// anlık görüntüden gelir (çağıran verir). Kasiyerin eli klavyede kalır: arama kutusu odakta durur,
// ↑/↓ seçimi gezdirir, Enter seçileni sepete ekler, Esc her yerde kapatır. Görünüm Müşteri Seç'inkidir
// ve form ana pencerenin boyunda açılır. Resim sütunu ve ürün önizlemesi yoktur (Y10).
//
// FİYAT GÖR SEPETE DOKUNMAZ: seçilen ürünün fiyatı büyük yazılır, pencere yalnız kapanır. Seçili
// ürünün stok bakiyesi sunucudan okunur (liste için toplu stok çekilmez); okunamazsa arama durmaz.
//
// Seçenek (ctor sırası): `urunler` listelenecek ürünler (ekleyen pencerede varyant atası çağıran
// tarafından çıkarılmış olmalı); `fiyatGor`; `ilkArama`; `listeFiyatlari` açık liste/müşteri bağlamında görünen
// ürünlerin miktar=1 fiyatı (tek toplu istek; yoksa kartın kasa fiyatı); ek olarak `onayMetni` (Sepete
// Ekle yerine, örn. "Fişe Ekle") ve `stokBakiyeleri` (varsayılanı `stok.StokServisi/Listele`).
// Sonuç: `{ secilen }`; Fiyat Gör'de onay yoktur, yalnız vazgeçilir (null).
// "Yeni ürün" düğmesi yoktur: ürün kartı penceresi HizliPOS'ta bu klasörde değildir.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BosDurum, Diyalog, EylemDugmesi, Izgara, type IzgaraSutunu } from '@/bilesen'
import { paraMetni } from '@/govde/ortak/bicim'
import { Para } from '@/govde/ortak/para'
import { miktarGoster, urunFiyati, type UrunOzeti } from '@/govde/satis'
import { StokServisi } from '@/tel/rpc/ticari/v1/stok/stok_pb'
import { rpcIstemci } from '@/tel/api/connect'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'
import { EkranKlavyesiDugmesi } from './EkranKlavyesi'
import { AramaKutusu, ListeKarti, SolukYazi } from './ortak'
import { satisDiyalogQk } from './qk'
import { urunSuz } from './suzgec'

export interface StokBakiyesi {
  yer: string
  miktar: Para
}
export interface UrunAraDialogSecenek {
  urunler: readonly UrunOzeti[]
  fiyatGor: boolean
  ilkArama: string
  listeFiyatlari?: (urunler: readonly UrunOzeti[]) => Promise<ReadonlyMap<string, Para | null>>
  onayMetni?: string
  stokBakiyeleri?: (urunUid: string) => Promise<readonly StokBakiyesi[]>
}
export interface UrunAraDialogSonuc {
  secilen: UrunOzeti
}

async function stokBakiyeleriVarsayilan(urunUid: string): Promise<readonly StokBakiyesi[]> {
  const y = await rpcIstemci(StokServisi).listele({ productUid: urunUid, includeZero: false })
  return y.balances.map((b) => ({ yer: b.stockStoreName, miktar: Para.oku(b.quantity) }))
}

const fiyatMetni = (f: Para | null | undefined): string => (f ? paraMetni(f, 2) : '')

export default function UrunAraDialog({ secenek, bitir }: SatisDiyalogOzellikleri<UrunAraDialogSecenek, UrunAraDialogSonuc>) {
  const { fiyatGor } = secenek
  const [arama, setArama] = useState(secenek.ilkArama)
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [stokUid, setStokUid] = useState<string | null>(null)
  const kap = useRef<HTMLDivElement>(null)
  const aramaKutusu = useRef<HTMLInputElement>(null)

  const liste = useMemo(() => urunSuz(secenek.urunler, arama), [secenek.urunler, arama])
  const secili = liste.find((u) => u.uid === seciliUid) ?? liste[0] ?? null

  // İlk elli görünen ürünün bağlam fiyatı TEK istekle; anahtar kümeyi taşıdığı için eski tur yanıtı yok sayılır.
  const gorunen = useMemo(() => liste.slice(0, 50), [liste])
  const baglamFiyati = useQuery({
    queryKey: [...satisDiyalogQk.urunler(), 'fiyat', gorunen.map((u) => u.uid).join(',')],
    queryFn: () => secenek.listeFiyatlari!(gorunen),
    enabled: secenek.listeFiyatlari !== undefined && gorunen.length > 0,
    gcTime: 0,
  })
  const fiyat = (u: UrunOzeti): Para | null => {
    if (!secenek.listeFiyatlari) return urunFiyati(u)
    return baglamFiyati.data?.get(u.uid) ?? null
  }

  // Ok tuşuyla gezinirken her satırda sunucuya çıkılmaz: stok 250 ms durulunca istenir.
  useEffect(() => {
    setStokUid(null)
    if (!secili) return
    const zamanlayici = setTimeout(() => setStokUid(secili.uid), 250)
    return () => clearTimeout(zamanlayici)
  }, [secili?.uid]) // eslint-disable-line react-hooks/exhaustive-deps
  const stok = useQuery({
    queryKey: [...satisDiyalogQk.urunler(), 'stok', stokUid ?? ''],
    queryFn: () => (secenek.stokBakiyeleri ?? stokBakiyeleriVarsayilan)(stokUid!),
    enabled: stokUid !== null && stokUid === secili?.uid,
    retry: false,
    gcTime: 0,
  })

  useEffect(() => {
    if (secenek.ilkArama.length > 0) aramaKutusu.current?.select()
  }, [secenek.ilkArama])

  const sutunlar = useMemo<IzgaraSutunu<UrunOzeti>[]>(
    () => [
      { kimlik: 'ad', baslik: t('Urun.Ad'), genislik: 300, deger: (u) => u.ad },
      { kimlik: 'kod', baslik: t('Urun.Kod'), genislik: 120, deger: (u) => u.kod },
      { kimlik: 'barkod', baslik: t('Urun.Barkod'), genislik: 150, deger: (u) => u.barkod },
      { kimlik: 'birim', baslik: t('Urun.Birim'), genislik: 80, deger: (u) => u.birim },
      { kimlik: 'fiyat', baslik: t('Urun.SatisFiyati'), genislik: 120, para: true, deger: (u) => fiyatMetni(fiyat(u)) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baglamFiyati.data, secenek.listeFiyatlari],
  )

  const ekle = () => {
    if (!fiyatGor && secili) bitir({ secilen: secili })
  }
  const listeyeGec = () => {
    if (liste.length === 0) {
      aramaKutusu.current?.focus()
      return
    }
    if (!seciliUid) setSeciliUid(liste[0].uid)
    kap.current?.querySelector<HTMLElement>('[role="grid"]')?.focus()
  }

  const tus = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
    if (e.target === aramaKutusu.current && liste.length > 0) {
      const ix = secili ? liste.indexOf(secili) : -1
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSeciliUid(liste[Math.min(liste.length - 1, ix + 1)].uid)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSeciliUid(liste[Math.max(0, ix - 1)].uid)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        if (fiyatGor) aramaKutusu.current?.select()
        else ekle()
      }
    }
  }

  const stokMetni = (() => {
    if (!stok.data) return ''
    if (stok.data.length === 0) return t('UrunAra.StokYok')
    return t('UrunAra.Stok', stok.data.map((b) => `${b.yer}: ${miktarGoster(b.miktar)}`).join(' · '))
  })()
  const seciliFiyat = secili ? fiyat(secili) : null

  return (
    <Diyalog
      acik
      cerceve="pencere"
      olcu="oturt"
      baslik={t(fiyatGor ? 'UrunAra.FiyatGorBaslik' : 'UrunAra.Baslik')}
      genislik={1000}
      enAzGenislik={760}
      enAzYukseklik={460}
      kaydir={false}
      altSerit={false}
      vazgec={() => bitir(null)}
    >
      <div ref={kap} onKeyDownCapture={tus} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <AramaKutusu ref={aramaKutusu} ipucu={t('UrunAra.Ipucu')} value={arama} onChange={(e) => setArama(e.target.value)} data-ilk-odak="" style={{ flex: 1 }} />
          <EylemDugmesi simge="Magnify" metin={t('Musteri.Listele')} tur="secili" onClick={listeyeGec} />
        </div>
        <ListeKarti style={{ flex: 1 }}>
          {liste.length === 0 ? (
            <BosDurum simge="PackageVariantClosed" aciklama={t('UrunAra.Bulunamadi')} style={{ flex: 1 }} />
          ) : (
            <Izgara
              veri={liste}
              sutunlar={sutunlar}
              satirKimligi={(u) => u.uid}
              secili={secili?.uid ?? null}
              seciliDegisti={(k) => setSeciliUid(k)}
              etkinlestir={ekle}
              yogunluk="rahat"
              yaziBoyu={15}
              style={{ flex: 1, minHeight: 0 }}
              aria-label={t(fiyatGor ? 'UrunAra.FiyatGorBaslik' : 'UrunAra.Baslik')}
            />
          )}
        </ListeKarti>
        <div style={{ display: 'flex', gap: 12, margin: '12px 4px 0' }}>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, justifyContent: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 600, overflowWrap: 'anywhere' }}>{secili ? `${secili.ad} · ${secili.birim}` : t('UrunAra.Bulunamadi')}</div>
            <div style={{ opacity: 0.75 }}>{stokMetni}</div>
          </div>
          <div data-secilen-fiyat="" style={{ fontSize: 28, fontWeight: 700, textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
            {secili ? (seciliFiyat ? `${paraMetni(seciliFiyat, 2)} ₺` : '—') : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14, alignItems: 'center' }}>
          <EkranKlavyesiDugmesi />
          <div style={{ flex: 1, marginLeft: 8, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <SolukYazi style={{ fontSize: 'inherit' }}>{t('UrunAra.Sayac', liste.length)}</SolukYazi>
            <SolukYazi>{t(fiyatGor ? 'UrunAra.KlavyeIpucuFiyat' : 'UrunAra.KlavyeIpucu')}</SolukYazi>
          </div>
          <EylemDugmesi simge="Close" metin={t(fiyatGor ? 'GunlukKasa.Kapat' : 'Musteri.Iptal')} onClick={() => bitir(null)} />
          {!fiyatGor && <EylemDugmesi simge="CartOutline" metin={secenek.onayMetni ?? t('UrunAra.SepeteEkle')} tur="onay" disabled={secili === null} onClick={ekle} />}
        </div>
      </div>
    </Diyalog>
  )
}
