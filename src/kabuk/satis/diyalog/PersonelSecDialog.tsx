// PERSONEL SEÇ — satır ya da fiş personeli (prim atfı), liste + arama (Hızlı Satış PersonelSecDialog).
// "Temizle" atamayı kaldırır ve AYRI bir düğmedir: yanlış personel atayan kasiyerin geri dönüş
// yolu başka türlü yoktur — satırı silip yeniden okutmak, satır iptal izi üretirdi.
//
// Seçenek: `personeller` listesi (çağıran verir). Sonuç: `{ secilen, temizlendi }` — seçimde
// `secilen` dolu; Temizle'de `secilen` null ve `temizlendi` true. Seçim yapmadan kapatmak (Esc,
// İptal) `null` verir ve temizlemekten farklıdır.
import { useMemo, useRef, useState } from 'react'
import { Diyalog, Izgara, SetDugme, type IzgaraSutunu } from '@/bilesen'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'
import { AramaKutusu, ListeKarti } from './ortak'
import { personelSuz, type PersonelSatiri } from './suzgec'

export type { PersonelSatiri }
export interface PersonelSecDialogSecenek {
  personeller: readonly PersonelSatiri[]
}
export interface PersonelSecDialogSonuc {
  secilen: PersonelSatiri | null
  temizlendi: boolean
}

const SUTUNLAR: IzgaraSutunu<PersonelSatiri>[] = [
  { kimlik: 'kod', baslik: t('Musteri.Kod'), genislik: 120, deger: (p) => p.kod },
  { kimlik: 'ad', baslik: t('Musteri.Ad'), genislik: 320, deger: (p) => p.ad },
]

export default function PersonelSecDialog({ secenek, bitir }: SatisDiyalogOzellikleri<PersonelSecDialogSecenek, PersonelSecDialogSonuc>) {
  const [arama, setArama] = useState('')
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const liste = useMemo(() => personelSuz(secenek.personeller, arama), [secenek.personeller, arama])
  const secili = liste.find((p) => p.uid === seciliUid) ?? null
  const aramaKutusu = useRef<HTMLInputElement>(null)

  const sec = (p: PersonelSatiri | null) => {
    if (p) bitir({ secilen: p, temizlendi: false })
  }

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('Personel.SecBaslik')}
      genislik={620}
      yukseklik={460}
      kaydir={false}
      tamamMetni={t('Personel.Sec')}
      tamamEtkin={secili !== null}
      kabul={() => sec(secili)}
      vazgec={() => bitir(null)}
      altIcerik={<SetDugme onClick={() => bitir({ secilen: null, temizlendi: true })}>{t('Personel.Temizle')}</SetDugme>}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 0 }}>
        <AramaKutusu ref={aramaKutusu} olcu="form" ipucu={t('Personel.AraIpucu')} value={arama} onChange={(e) => setArama(e.target.value)} data-ilk-odak="" />
        <ListeKarti style={{ flex: 1 }}>
          <Izgara
            veri={liste}
            sutunlar={SUTUNLAR}
            satirKimligi={(p) => p.uid}
            secili={secili?.uid ?? null}
            seciliDegisti={(k) => setSeciliUid(k)}
            etkinlestir={sec}
            style={{ flex: 1, minHeight: 0 }}
            aria-label={t('Personel.SecBaslik')}
          />
        </ListeKarti>
      </div>
    </Diyalog>
  )
}
