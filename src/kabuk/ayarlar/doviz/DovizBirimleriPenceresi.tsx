// Döviz birimleri (Hızlı Satış DovizBirimleriDialog, 620×720, web `doviz-birimleri-dialog`):
// rozetli başlık, satır tablosu (kutu, #, Kod, Simge, Birim adı), İptal / Kaydet. Satırın her
// yerine dokunmak seçimi çevirir; TL taban paradır: hep seçilidir, kilitlidir ve "Varsayılan"
// rozeti taşır. Yüklenmeden Kaydet kapalıdır (boş liste bütün seçimleri silerdi). Kaydet bütün
// satırların seçimini yazar. G69: pencereye menüden yalnız döviz modülü açıkken girilir.
import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KasaSimgeleri, OnayKutusu, Rozet, tostGoster } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { dovizKilitli, dovizSecimYaz, type DovizSatiri } from '@/govde/ayar/kur-kurali'
import { dovizQk, dovizSatirlariListele, dovizSecimleriniKaydet } from '@/tel/api/ayar/doviz'
import { AyarAlti, AyarBasligi, AyarCercevesi, AyarTablosu, TabloSatiri } from '../ortak/AyarFormu'
import { hataBandi, useAyarPenceresi } from '../ortak/ayar-pencere'

const KOLONLAR = '32px 44px 64px 56px 1fr'

export default function DovizBirimleriPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const qc = useQueryClient()
  const sorgu = useQuery({ queryKey: dovizQk.birimler(), queryFn: dovizSatirlariListele, gcTime: 0 })
  const [satirlar, setSatirlar] = useState<DovizSatiri[]>([])

  useEffect(() => {
    if (sorgu.data) setSatirlar(sorgu.data)
  }, [sorgu.data])

  const cevir = (kod: number) => setSatirlar((o) => o.map((s) => (s.kod === kod ? dovizSecimYaz(s, !s.secili) : s)))

  const kaydet = () =>
    void (async () => {
      const tamam = await p.tekYazim(() => dovizSecimleriniKaydet(satirlar))
      await qc.invalidateQueries({ queryKey: dovizQk.kok })
      if (tamam) {
        tostGoster({ mesaj: t('Doviz.BirimlerKaydedildi'), onem: 'basari' })
        kapat()
      }
    })()

  const bant = p.bant ?? (sorgu.error ? hataBandi(sorgu.error) : null)
  const bos = !sorgu.isPending && !sorgu.error && satirlar.length === 0

  return (
    <AyarCercevesi baslik={t('Doviz.BirimlerBaslik')} genislik={620} yukseklik={720} enAzGenislik={480} enAzYukseklik={420} bant={bant} bantKapat={p.bantKapat} mesgul={p.mesgul || sorgu.isPending} vazgec={kapat} dugmeler={{}} altSerit={false} kaydir={false}>
      <AyarBasligi simge={KasaSimgeleri.KrediKarti} baslik={t('Doviz.BirimlerBaslik')} aciklama={t('Doviz.BirimlerAciklama')} />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <AyarTablosu
          kolonlar={KOLONLAR}
          basliklar={[{ metin: '' }, { metin: '#' }, { metin: t('Doviz.Kod') }, { metin: t('Doviz.Simge') }, { metin: t('Doviz.BirimAdi') }]}
          bos={bos ? t('Doviz.KatalogBos') : undefined}
        >
          {satirlar.map((s, i) => {
            const kilitli = dovizKilitli(s)
            return (
              <TabloSatiri key={s.kod} kolonlar={KOLONLAR} son={i === satirlar.length - 1} onClick={kilitli ? undefined : () => cevir(s.kod)}>
                {/* Dokunma satıra bırakılır (web label); klavye Boşluk'u kutunun kendisinde çalışır. */}
                <span style={{ display: 'flex', pointerEvents: 'none' }}>
                  <OnayKutusu isaretli={s.secili} degisti={() => {}} disabled={kilitli} title={`${s.kodAdi} ${s.ad}`} />
                </span>
                <span style={{ opacity: 0.7 }}>{s.kod}</span>
                <span style={{ fontWeight: 600 }}>{s.kodAdi}</span>
                <span style={{ textAlign: 'center', opacity: 0.7 }}>{s.simge.length > 0 ? s.simge : '—'}</span>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center', opacity: 0.9 }}>
                  <span style={{ opacity: 0.8 }}>{s.ad}</span>
                  {kilitli && <Rozet onem="basari">{t('Doviz.Varsayilan')}</Rozet>}
                </span>
              </TabloSatiri>
            )
          })}
        </AyarTablosu>
      </div>
      <AyarAlti vazgec={kapat} kaydet={kaydet} kaydetEtkin={!p.mesgul && !sorgu.isPending && satirlar.length > 0} />
    </AyarCercevesi>
  )
}
