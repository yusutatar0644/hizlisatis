// Tuş düzeni (Hızlı Satış TusDuzeniDialog, 560×660): bir kategorinin BÜTÜN tuşlarının iç düzeni.
// Ad, İkinci satır ve Fiyat grupları: Göster, Yeri (dokuz nokta), Boşluk, Sıra. Resim grubu HizliPOS'ta
// YOKTUR (Y10): resim öğesi ve boyu kayıtlı düzenden aynen taşınır. Altta satış ekranıyla aynı
// çizici ile örnek tuş önizlemesi (150 px). Varsayılana eşit düzeni çağıran BOŞ yazar.
import { useMemo, useState } from 'react'
import { t } from '@/metin'
import {
  TUS_NOKTALARI,
  tusDuzeniKur,
  tusDuzeniYerlesimi,
  type TusDuzeniNesnesi,
  type TusKonumu,
  type TusYerlesimi,
} from '@/govde/ayar/tus-yerlesimi'
import { AyarAltiTb, AyarCercevesi, OzellikIzgarasi, Soluk, type OzellikSatiri } from '../ortak/AyarFormu'
import { EvetHayirDenetimi, SayiDenetimi, SecimDenetimi } from '../ozellik/denetimler'
import { tamSayiCoz } from '@/govde/ayar/terazi'
import { TUS_ORANI, TusYuzu } from './TusYuzu'

const konumEtiketi = (k: TusKonumu): string =>
  ({
    'sol-ust': t('TusDuzeni.Konum.sol-ust'),
    ust: t('TusDuzeni.Konum.ust'),
    'sag-ust': t('TusDuzeni.Konum.sag-ust'),
    sol: t('TusDuzeni.Konum.sol'),
    orta: t('TusDuzeni.Konum.orta'),
    sag: t('TusDuzeni.Konum.sag'),
    'sol-alt': t('TusDuzeni.Konum.sol-alt'),
    alt: t('TusDuzeni.Konum.alt'),
    'sag-alt': t('TusDuzeni.Konum.sag-alt'),
    kapla: t('TusDuzeni.Konum.kapla'),
    zemin: t('TusDuzeni.Konum.zemin'),
  })[k]

type Oge = 'ad' | 'detay' | 'fiyat'
const GRUPLAR: { oge: Oge; kategori: 'TusDuzeni.Ad' | 'TusDuzeni.Detay' | 'TusDuzeni.Fiyat' }[] = [
  { oge: 'ad', kategori: 'TusDuzeni.Ad' },
  { oge: 'detay', kategori: 'TusDuzeni.Detay' },
  { oge: 'fiyat', kategori: 'TusDuzeni.Fiyat' },
]
// Grup başlıkları HS'de `Category.TusDuzeni.*` anahtarlarıdır.
const KATEGORI_ADI = { 'TusDuzeni.Ad': 'Category.TusDuzeni.Ad', 'TusDuzeni.Detay': 'Category.TusDuzeni.Detay', 'TusDuzeni.Fiyat': 'Category.TusDuzeni.Fiyat' } as const

export default function TusDuzeniPenceresi({ kategoriAdi, yerlesim, kapat }: { kategoriAdi: string; yerlesim: TusYerlesimi; kapat: (sonuc: TusYerlesimi | null) => void }) {
  const [n, setN] = useState<TusDuzeniNesnesi>(() => tusDuzeniKur(yerlesim))
  // Önizleme ve kayıt aynı çözücüden geçer: her alan ayrıştırıcının kıstırmasına girer.
  const cozulen = useMemo(() => tusDuzeniYerlesimi(n, yerlesim), [n, yerlesim])
  const g = (k: Partial<TusDuzeniNesnesi>) => setN((o) => ({ ...o, ...k }))

  const satirlar: OzellikSatiri[] = GRUPLAR.flatMap(({ oge, kategori }) => {
    const alan = (s: string) => `${oge}${s}` as keyof TusDuzeniNesnesi
    return [
      { anahtar: `${oge}Goster`, kategori, ad: t('TusDuzeni.Goster'), denetim: <EvetHayirDenetimi deger={n[alan('Goster')] as boolean} degisti={(d) => g({ [alan('Goster')]: d })} ad={`${t(KATEGORI_ADI[kategori])} — ${t('TusDuzeni.Goster')}`} /> },
      {
        anahtar: `${oge}Konum`,
        kategori,
        ad: t('TusDuzeni.Yer'),
        denetim: <SecimDenetimi deger={n[alan('Konum')] as TusKonumu} degisti={(d) => g({ [alan('Konum')]: d })} secenekler={TUS_NOKTALARI.map((k) => ({ deger: k, etiket: konumEtiketi(k) }))} />,
      },
      { anahtar: `${oge}Bosluk`, kategori, ad: t('TusDuzeni.Bosluk'), denetim: <SayiDenetimi deger={n[alan('Bosluk')] as number} degisti={(d) => g({ [alan('Bosluk')]: d })} coz={tamSayiCoz} ad={`${t(KATEGORI_ADI[kategori])} — ${t('TusDuzeni.Bosluk')}`} /> },
      { anahtar: `${oge}Sira`, kategori, ad: t('TusDuzeni.Sira'), denetim: <SayiDenetimi deger={n[alan('Sira')] as number} degisti={(d) => g({ [alan('Sira')]: d })} coz={tamSayiCoz} ad={`${t(KATEGORI_ADI[kategori])} — ${t('TusDuzeni.Sira')}`} /> },
    ]
  })

  return (
    <AyarCercevesi baslik={t('TusDuzeni.BaslikAd', kategoriAdi)} genislik={560} yukseklik={660} bant={null} bantKapat={() => {}} mesgul={false} vazgec={() => kapat(null)} dugmeler={{}} altSerit={false} kaydir={false}>
      <Soluk style={{ marginBottom: 8 }}>{t('TusDuzeni.Aciklama')}</Soluk>
      <OzellikIzgarasi satirlar={satirlar} kategoriAdi={(k) => t(KATEGORI_ADI[k as keyof typeof KATEGORI_ADI])} />
      <div
        data-onizleme="tus"
        style={{ width: 150, height: 150 * TUS_ORANI, borderRadius: 12, overflow: 'hidden', margin: '8px auto', background: '#3B82F6', padding: 6, flex: 'none', boxSizing: 'border-box' }}
      >
        <TusYuzu girdi={{ etiket: t('TusDuzeni.OrnekAd'), detay: t('TusDuzeni.OrnekDetay'), fiyat: '₺ 12,50' }} yerlesim={cozulen} />
      </div>
      <AyarAltiTb vazgec={() => kapat(null)} kaydet={() => kapat(cozulen)} />
    </AyarCercevesi>
  )
}
