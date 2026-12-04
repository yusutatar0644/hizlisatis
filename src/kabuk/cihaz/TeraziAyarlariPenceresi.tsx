// Terazi Ayarları (Hızlı Satış TeraziAyarlariPenceresi aynası): Terazi (protokol, COM, baud,
// Ağırlık oku), Ekran (COM, baud, Yaz), Çekmece (kick hex, COM, Aç). Ayarları Kaydet / Ctrl+S.
// Seri iş köprüden ana süreçte yürür (Y2); çerçeve ve baytlar gövdededir (Y3).
import { useEffect, useState, type ReactNode } from 'react'
import { KasaSimgeleri, Simge } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import type { SeriPortBilgisi } from '@/kopru-tipi'
import {
  CIHAZ_ONEKI,
  VARSAYILAN_CIHAZ,
  cihazAyarlariOku,
  cihazAyarlariYaz,
  donanim,
  kickBaytlari,
  type CihazAyarlari,
} from '@/govde/donanim/donanim'
import { Soluk } from '../ayarlar/ortak/AyarFormu'
import { CihazKarti, CihazSayfasi, TbArac, TbKutu, TbSecim } from './CihazSayfasi'
import { useAyarPenceresi } from '../ayarlar/ortak/ayar-pencere'
import { DENEME_METNI, useCtrlSKaydet } from './CihazKancalari'

const PROTOKOLLER: readonly CihazAyarlari['TeraziProtokol'][] = ['Genel', 'Baxtran', 'Digi', 'Aval']

export default function TeraziAyarlariPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const [c, setC] = useState<CihazAyarlari>({ ...VARSAYILAN_CIHAZ })
  const [portlar, setPortlar] = useState<SeriPortBilgisi[]>([])
  const [yuklendi, setYuklendi] = useState(false)

  useEffect(() => {
    let iptal = false
    void (async () => {
      try {
        const kayit = await window.hizlipos.depo.ayarlar(CIHAZ_ONEKI)
        if (!iptal) setC(cihazAyarlariOku(kayit))
      } catch (e) {
        if (!iptal) p.bantGoster(t('Ayar.Kaydedilemedi', e instanceof Error ? e.message : String(e)), 'hata')
      }
      try {
        const s = await window.hizlipos.seri.listele()
        if (!iptal) setPortlar(s)
      } catch {
        /* port listesi yok: COM adı elle yazılır */
      }
      if (!iptal) setYuklendi(true)
    })()
    return () => {
      iptal = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const guncelle = (k: Partial<CihazAyarlari>) => setC((o) => ({ ...o, ...k }))

  const kaydet = () =>
    void p.tekYazim(async () => {
      for (const [anahtar, deger] of Object.entries(cihazAyarlariYaz(c))) await window.hizlipos.depo.ayarYaz(anahtar, deger)
    }, t('Ayar.Kaydedildi'))
  useCtrlSKaydet(kaydet)

  /** Deneme, kutulardaki değerlerle (kaydetmeden) çalışır; hata bantta görünür. */
  const dene = (is: () => Promise<string>) =>
    void (async () => {
      try {
        p.bantGoster(await is(), 'basari')
      } catch (e) {
        p.bantGoster(t('Cevre.DenemeHatasi', e instanceof Error ? e.message : String(e)), 'uyari')
      }
    })()

  const d = () => donanim(window.hizlipos.seri, c)

  const comKutusu = (deger: string, degisti: (v: string) => void, ipucu: string) => <TbKutu deger={deger} degisti={degisti} placeholder={ipucu} list={portlar.length > 0 ? 'cihaz-com-portlari' : undefined} />
  const baudKutusu = (deger: number, degisti: (v: number) => void) => (
    <TbKutu type="number" min={300} max={921600} step={1200} deger={String(deger)} degisti={(m) => /^\d+$/.test(m) && degisti(Number(m))} />
  )
  const etiket = (simge: string, metin: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginRight: 8, fontWeight: 600 }}>
      <Simge ad={simge} boyut={16} />
      {metin}
    </div>
  )
  const kolonEtiketi = (metin: string): ReactNode => <div style={{ fontSize: 'var(--tb-font-size-s)', color: 'var(--tb-text-secondary)' }}>{metin}</div>

  return (
    <CihazSayfasi
      baslik={t('Terazi.Pencere.Baslik')}
      simge={KasaSimgeleri.Terazi}
      genislik={860}
      yukseklik={440}
      enAzGenislik={720}
      enAzYukseklik={320}
      bant={p.bant}
      bantKapat={p.bantKapat}
      mesgul={p.mesgul}
      kapat={kapat}
      kaydet={kaydet}
      kaydetEtkin={yuklendi}
    >
      <CihazKarti baslik={t('Panel.Cevre')} simge="SerialPort">
        <datalist id="cihaz-com-portlari">
          {portlar.map((s) => (
            <option key={s.yol} value={s.yol}>
              {s.aciklama}
            </option>
          ))}
        </datalist>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(150px, 1fr) 90px 100px auto', columnGap: 8, rowGap: 8, alignItems: 'center' }}>
          <div />
          {kolonEtiketi(t('Cevre.Protokol'))}
          {kolonEtiketi(t('Cevre.Com'))}
          {kolonEtiketi(t('Cevre.Baud'))}
          <div />

          {etiket(KasaSimgeleri.Terazi, t('Cevre.Terazi'))}
          <TbSecim<CihazAyarlari['TeraziProtokol']> deger={c.TeraziProtokol} degisti={(TeraziProtokol) => guncelle({ TeraziProtokol })} secenekler={PROTOKOLLER.map((x) => ({ deger: x, etiket: x }))} />
          {comKutusu(c.TeraziComPort, (TeraziComPort) => guncelle({ TeraziComPort }), 'COM2')}
          {baudKutusu(c.TeraziBaud, (TeraziBaud) => guncelle({ TeraziBaud }))}
          <TbArac
            simge={KasaSimgeleri.Terazi}
            metin={t('Cmd.Cevre.Terazi')}
            onClick={() =>
              dene(async () => {
                const o = await d().teraziOku()
                if (o.kg === null) throw new Error(o.mesaj ?? '')
                return DENEME_METNI.terazi(o.kg, o.kararli)
              })
            }
          />

          {etiket(KasaSimgeleri.Ekran, t('Cevre.Ekran'))}
          <Soluk punto={11}>{t('Cevre.EkranNot')}</Soluk>
          {comKutusu(c.EkranComPort, (EkranComPort) => guncelle({ EkranComPort }), 'COM3')}
          {baudKutusu(c.EkranBaud, (EkranBaud) => guncelle({ EkranBaud }))}
          <TbArac
            simge={KasaSimgeleri.Ekran}
            metin={t('Cmd.Cevre.Ekran')}
            title={t('Cmd.Cevre.Ekran.Aciklama')}
            onClick={() =>
              dene(async () => {
                await d().gostergeYaz(DENEME_METNI.ekranSatir1, DENEME_METNI.ekranSatir2)
                return DENEME_METNI.ekran
              })
            }
          />

          {etiket('CashMultiple', t('Cevre.Cekmece'))}
          <TbKutu mono deger={c.CekmeceKickHex} degisti={(CekmeceKickHex) => guncelle({ CekmeceKickHex })} placeholder={t('Cevre.KickIpucu')} />
          <div style={{ gridColumn: 'span 2' }}>{comKutusu(c.CekmeceComPort, (CekmeceComPort) => guncelle({ CekmeceComPort }), 'COM3')}</div>
          <TbArac
            simge="CashMultiple"
            metin={t('Cmd.Cevre.Cekmece')}
            title={t('Cmd.Cevre.Cekmece.Aciklama')}
            onClick={() =>
              dene(async () => {
                kickBaytlari(c.CekmeceKickHex)
                await d().cekmeceAc()
                return DENEME_METNI.cekmece
              })
            }
          />
        </div>
      </CihazKarti>
    </CihazSayfasi>
  )
}
