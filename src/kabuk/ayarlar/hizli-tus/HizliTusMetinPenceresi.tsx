// Tek satır metin soran küçük pencere (Hızlı Satış MetinDialog, 380 geniş): palet adı gibi.
// Boş metinle Tamam yapılamaz.
import { useState } from 'react'
import { t } from '@/metin'
import { AyarCercevesi, FormAlani, Kutu } from '../ortak/AyarFormu'

export default function HizliTusMetinPenceresi({ baslik, etiket, ilk, kapat }: { baslik: string; etiket: string; ilk: string; kapat: (metin: string | null) => void }) {
  const [metin, setMetin] = useState(ilk)
  const tamam = () => {
    if (metin.trim().length > 0) kapat(metin.trim())
  }
  return (
    <AyarCercevesi baslik={baslik} genislik={380} bant={null} bantKapat={() => {}} mesgul={false} vazgec={() => kapat(null)} kabul={tamam} dugmeler={{ tamam: true, iptal: true }} tamamEtkin={metin.trim().length > 0} tamamMetni={t('tb.Common.OK')}>
      <FormAlani etiket={etiket}>
        <Kutu deger={metin} degisti={setMetin} autoFocus aria-label={etiket} />
      </FormAlani>
    </AyarCercevesi>
  )
}
