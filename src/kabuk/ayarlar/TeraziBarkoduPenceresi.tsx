// Terazi barkodu (Hızlı Satış TeraziBarkoduDialog, 620×440): mağaza demetinin `scaleBarcodeDefs`
// tanımları, ızgarada düzenlenir (Bayrak, Ürün hanesi, Tam hane, Ondalık hane, Örnek). Altta bu
// kasaya özel iki yerel ayar; onlar sunucu işinden bağımsız, kaydetmede önce yazılır.
import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import {
  TERAZI_YEREL_ANAHTARLARI,
  tamSayiCoz,
  teraziOrnegi,
  teraziYerelKayitlari,
  teraziYerelOku,
  yeniTeraziSatiri,
  type TeraziSatiri,
  type TeraziYerelAyarlari,
} from '@/govde/ayar/terazi'
import { barkodQk, teraziKaydet, teraziYukle } from '@/tel/api/ayar/barkod'
import { AyarCercevesi, AyarTablosu, KucukEylem, Kutu, OnayKutusu, Soluk, TabloSatiri } from './ortak/AyarFormu'
import { hataBandi, useAyarPenceresi } from './ortak/ayar-pencere'
import { SayiDenetimi } from './ozellik/denetimler'
import { KasaSimgeleri } from '@/bilesen'

const KOLONLAR = '90px 120px 120px 120px 1fr'

export default function TeraziBarkoduPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const qc = useQueryClient()
  const sorgu = useQuery({ queryKey: barkodQk.terazi(), queryFn: teraziYukle, gcTime: 0 })
  const [satirlar, setSatirlar] = useState<TeraziSatiri[]>([])
  const [secili, setSecili] = useState<number | null>(null)
  const [yerel, setYerel] = useState<TeraziYerelAyarlari>({ kodArama: true, bayrakBarkod: false })

  useEffect(() => {
    if (sorgu.data) setSatirlar(sorgu.data.map((s) => ({ ...s })))
  }, [sorgu.data])

  useEffect(() => {
    let iptal = false
    void (async () => {
      try {
        const kayit: Record<string, string | null> = {}
        for (const anahtar of Object.values(TERAZI_YEREL_ANAHTARLARI)) kayit[anahtar] = await window.hizlipos.depo.ayarOku(anahtar)
        if (!iptal) setYerel(teraziYerelOku(kayit))
      } catch (e) {
        if (!iptal) p.bantGoster(t('Ayar.Kaydedilemedi', e instanceof Error ? e.message : String(e)), 'hata')
      }
    })()
    return () => {
      iptal = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const degistir = (i: number, k: Partial<TeraziSatiri>) => setSatirlar((o) => o.map((s, j) => (j === i ? { ...s, ...k } : s)))

  const kaydet = () =>
    void (async () => {
      // Kod araması ve bayrak kuralı bu kasanın ayarıdır: sunucu işinden bağımsız yazılır.
      const tamam = await p.tekYazim(async () => {
        for (const [anahtar, deger] of Object.entries(teraziYerelKayitlari(yerel))) await window.hizlipos.depo.ayarYaz(anahtar, deger)
        await teraziKaydet(satirlar)
      }, t('Ayar.Kaydedildi'))
      if (tamam) await qc.invalidateQueries({ queryKey: barkodQk.kok })
    })()

  const bant = p.bant ?? (sorgu.error ? hataBandi(sorgu.error) : null)

  return (
    <AyarCercevesi baslik={t('Ayar.Terazi')} genislik={620} yukseklik={440} bant={bant} bantKapat={p.bantKapat} mesgul={p.mesgul || sorgu.isPending} vazgec={kapat} dugmeler={{}} altSerit={false} kaydir={false}>
      <Soluk style={{ marginBottom: 8 }}>{t('Terazi.Aciklama')}</Soluk>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <AyarTablosu
          kolonlar={KOLONLAR}
          basliklar={[{ metin: t('Terazi.Bayrak') }, { metin: t('Terazi.BarkodHane') }, { metin: t('Terazi.TamHane') }, { metin: t('Terazi.OndalikHane') }, { metin: t('Terazi.Ornek') }]}
        >
          {satirlar.map((s, i) => (
            <TabloSatiri key={i} kolonlar={KOLONLAR} son={i === satirlar.length - 1} secili={secili === i} onClick={() => setSecili(i)}>
              <Kutu deger={s.bayrak} degisti={(bayrak) => degistir(i, { bayrak: bayrak.trim() })} aria-label={t('Terazi.Bayrak')} esAralikli />
              <SayiDenetimi deger={s.barkodHane} degisti={(barkodHane) => degistir(i, { barkodHane })} coz={tamSayiCoz} ad={t('Terazi.BarkodHane')} />
              <SayiDenetimi deger={s.tamHane} degisti={(tamHane) => degistir(i, { tamHane })} coz={tamSayiCoz} ad={t('Terazi.TamHane')} />
              <SayiDenetimi deger={s.ondalikHane} degisti={(ondalikHane) => degistir(i, { ondalikHane })} coz={tamSayiCoz} ad={t('Terazi.OndalikHane')} />
              <span style={{ fontFamily: 'var(--font-mono)' }}>{teraziOrnegi(s)}</span>
            </TabloSatiri>
          ))}
        </AyarTablosu>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8 }}>
        <Soluk>{t('Terazi.CihazYerel')}</Soluk>
        <OnayKutusu isaretli={yerel.kodArama} degisti={(kodArama) => setYerel((o) => ({ ...o, kodArama }))}>{t('Terazi.KodArama')}</OnayKutusu>
        <OnayKutusu isaretli={yerel.bayrakBarkod} degisti={(bayrakBarkod) => setYerel((o) => ({ ...o, bayrakBarkod }))}>{t('Terazi.BayrakBarkod')}</OnayKutusu>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12, flex: 'none' }}>
        <KucukEylem simge={KasaSimgeleri.Arti} metin={t('Terazi.Ekle')} onClick={() => { setSatirlar((o) => [...o, yeniTeraziSatiri()]); setSecili(satirlar.length) }} />
        <KucukEylem simge={KasaSimgeleri.Cop} metin={t('Terazi.Sil')} disabled={secili === null || secili >= satirlar.length} onClick={() => { if (secili !== null) { setSatirlar((o) => o.filter((_, j) => j !== secili)); setSecili(null) } }} />
        <KucukEylem metin={t('tb.Common.Save')} tur="onay" disabled={sorgu.isPending || !!sorgu.error || p.mesgul} onClick={kaydet} />
      </div>
    </AyarCercevesi>
  )
}
