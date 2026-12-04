// Ürün seçici (Hızlı Satış UrunSecDialog, 720×480): arama kutulu, salt okunur ürün listesi
// (Kod, Ad, Barkod, Satış fiyatı). HS anlık görüntüden arar; HizliPOS çevrimiçidir: arama sunucuda
// yapılır (POS ürün ailesi: basit ürün ve varyant). Satıra çift tık ya da Tamam seçer.
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Izgara, KasaAlan } from '@/bilesen'
import { paraBicimle } from '@/bilesen/para-metni'
import { t } from '@/metin'
import { listUrunAraSayfali, POS_KATALOG_KART_TURLERI, type UrunItem } from '@/tel/api/urun'
import { AyarCercevesi } from '../ortak/AyarFormu'
import { hataBandi } from '../ortak/ayar-pencere'

export const URUN_SEC_QK = ['ayar', 'hizli-tus', 'urun-sec'] as const

export default function HizliTusUrunSecPenceresi({ kapat }: { kapat: (urun: UrunItem | null) => void }) {
  const [arama, setArama] = useState('')
  const [terim, setTerim] = useState('')
  const [seciliUid, setSeciliUid] = useState<string | null>(null)

  // Her tuşta sunucuya gitmemek için kısa gecikme.
  useEffect(() => {
    const z = setTimeout(() => setTerim(arama.trim()), 250)
    return () => clearTimeout(z)
  }, [arama])

  const sorgu = useQuery({
    queryKey: [...URUN_SEC_QK, terim],
    queryFn: () => listUrunAraSayfali({ arama: terim, durum: 0, turler: POS_KATALOG_KART_TURLERI, sayfa: 1, sayfaBoyu: 100 }),
    placeholderData: (onceki) => onceki,
  })
  const urunler = sorgu.data?.satirlar ?? []
  const secili = urunler.find((u) => u.uid === seciliUid) ?? null

  return (
    <AyarCercevesi
      baslik={t('HizliTus.UrunSec')}
      genislik={720}
      yukseklik={480}
      bant={sorgu.error ? hataBandi(sorgu.error) : null}
      bantKapat={() => {}}
      mesgul={false}
      vazgec={() => kapat(null)}
      kabul={() => secili && kapat(secili)}
      dugmeler={{ tamam: true, iptal: true }}
      tamamEtkin={!!secili}
      tamamMetni={t('tb.Common.OK')}
      kaydir={false}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 0 }}>
        <KasaAlan olcu="form" value={arama} onChange={(e) => setArama(e.target.value)} ipucu={t('tb.PropertyGrid.Search')} aria-label={t('HizliTus.UrunSec')} data-ilk-odak="1" />
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Izgara
            veri={urunler}
            satirKimligi={(u) => u.uid}
            secili={seciliUid}
            seciliDegisti={setSeciliUid}
            etkinlestir={(u) => kapat(u)}
            sutunlar={[
              { kimlik: 'kod', baslik: t('Urun.Kod'), deger: (u) => u.code, genislik: 110 },
              { kimlik: 'ad', baslik: t('Urun.Ad'), deger: (u) => u.name, genislik: 300 },
              { kimlik: 'barkod', baslik: t('Urun.Barkod'), deger: (u) => u.barkod, genislik: 140 },
              { kimlik: 'fiyat', baslik: t('Urun.SatisFiyati'), deger: (u) => paraBicimle((u.posFiyat ?? u.satisFiyat).metin()), genislik: 100, para: true },
            ]}
            aria-label={t('HizliTus.UrunSec')}
          />
        </div>
      </div>
    </AyarCercevesi>
  )
}
