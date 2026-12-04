// FİYAT SATIRI (Hızlı Satış `FiyatSatiriDialog`, 680×780, en az 560×600) — bir ürünün listedeki ANA
// satırını düzenler: sabit fiyat ya da ifade (karttan türer). Kademe/dönem doldurulursa YANINA ayrı
// satır doğar. İfadenin önizlemesi sunucunun formül motorundandır (G2; 300 ms bekleyip sorar, bayat
// sonuç atılır). Altta "Bu üründeki diğer satırlar" (kademe/tarihli satırlar, her biri ↺ ile silinir).
// Setin alt bandı kapalıdır: Satırı Sil (solda, yalnız satırı olan üründe) · Vazgeç · Kaydet.
// Esc vazgeçer.
import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { EylemDugmesi, KasaAlan, KasaSimgeleri, Simge, TarihKutusu } from '@/bilesen'
import { t } from '@/metin'
import { FormAlani, hataBandi, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { donemMetni, type FiyatListesiTanimi } from '@/govde/arka-ofis/fiyat-listeleri/fiyat-listesi'
import {
  anaSatir,
  kademeVar,
  satirFormuCoz,
  satirIstegi,
  type FiyatSatirFormu,
  type FiyatSatiri,
  type FiyatSatirIstegi,
} from '@/govde/arka-ofis/fiyat-listeleri/fiyat-satiri'
import { fiyatBicimi, iskontoOraniMetni } from '@/govde/arka-ofis/fiyat-listeleri/iskonto-orani'
import { fiyatFormulOnizle, fiyatKademeleri, fiyatSatirKaydet, fiyatSatirSil, qk } from '@/tel/api/arka-ofis/fiyat-listeleri/fiyat-listesi'
import { AciklamaliPencere } from '../kategoriler/pencere-parcalari'
import { FORM_DUGMESI, Not, Sutun } from './FiyatListesiKartiPenceresi'

const MONO = { fontFamily: 'Consolas, Menlo, monospace' } as const

/** Kapanışta çalışma sayfasına giden sonuç (Hızlı Satış `Degisti` · `Sonuc`). */
export interface FiyatSatiriSonucu {
  degisti: boolean
  mesaj: string | null
}

export interface FiyatSatiriPenceresiOzellikleri {
  liste: FiyatListesiTanimi
  satir: FiyatSatiri
  kapat: (sonuc: FiyatSatiriSonucu) => void
}

/** Ifade önizlemesinin metni ve tonu. */
interface Onizleme {
  metin: string
  uyari: boolean
}

export default function FiyatSatiriPenceresi({ liste, satir, kapat }: FiyatSatiriPenceresiOzellikleri) {
  const qc = useQueryClient()
  const is = useArkaOfisIsi()
  const [form, setForm] = useState<FiyatSatirFormu>(() => satirFormuCoz(satir))
  const [onizleme, setOnizleme] = useState<Onizleme>({ metin: t('FiyatSatiri.IfadeNotu'), uyari: false })
  const onizlemeSirasi = useRef(0)
  const degisti = useRef(false)
  const kademeSorgu = useQuery({
    queryKey: qk.kademeler(liste.uid, satir.urunUid),
    queryFn: () => fiyatKademeleri(liste.uid, satir.urunUid),
    retry: false,
  })
  const digerleri = (kademeSorgu.data ?? []).filter(k => !anaSatir(k))
  const yaz = <K extends keyof FiyatSatirFormu>(k: K, v: FiyatSatirFormu[K]) => setForm(f => ({ ...f, [k]: v }))

  // İfade yazılınca 300 ms bekleyip sunucuya sorar; bu arada yazılırsa sonuç bayattır.
  useEffect(() => {
    const sira = ++onizlemeSirasi.current
    setOnizleme({ metin: t('FiyatSatiri.IfadeNotu'), uyari: false })
    const ifade = form.ifade.trim()
    if (!form.ifadeli || ifade.length === 0) return
    const zaman = setTimeout(async () => {
      try {
        const o = await fiyatFormulOnizle(satir.urunUid, ifade)
        if (sira !== onizlemeSirasi.current) return
        if (o.sonuc) setOnizleme({ metin: t('FiyatSatiri.Onizleme', fiyatBicimi(o.taban), fiyatBicimi(o.sonuc)), uyari: false })
        else if (o.hata.length > 0) setOnizleme({ metin: o.hata, uyari: true })
      } catch {
        // Önizleme yardımcıdır: sorulamazsa not kalır.
      }
    }, 300)
    return () => clearTimeout(zaman)
  }, [form.ifade, form.ifadeli, satir.urunUid])

  const vazgec = () => kapat({ degisti: degisti.current, mesaj: null })

  /** Yazma işi; ret `onek` biçimiyle hata bandında kalır. */
  const yazim = async (is_: () => Promise<void>, onek: (m: string) => string): Promise<boolean> => {
    let hata: unknown = null
    const tamam = await is.tekYazim(async () => {
      try {
        await is_()
      } catch (e) {
        hata = e
      }
    })
    if (hata) {
      is.bantGoster(onek(hataBandi(hata).mesaj), 'hata')
      return false
    }
    return tamam
  }

  const kaydet = async () => {
    if (is.mesgul) return
    let istek: FiyatSatirIstegi
    try {
      istek = satirIstegi(form, liste.uid, satir.urunUid)
    } catch (e) {
      is.bantGoster(hataBandi(e).mesaj, 'uyari')
      return
    }
    if (!(await yazim(() => fiyatSatirKaydet(istek), m => t('FiyatSatiri.Kaydedilemedi', m)))) return
    kapat({ degisti: true, mesaj: t(form.ifadeli ? 'FiyatSatiri.FormulKaydedildi' : 'FiyatSatiri.OzelKaydedildi') })
  }

  const satiriSil = async () => {
    if (is.mesgul) return
    if (!(await yazim(() => fiyatSatirSil(liste.uid, satir.urunUid), m => t('FiyatCalisma.SatirSilinemedi', m)))) return
    kapat({ degisti: true, mesaj: t('FiyatCalisma.SatirSilindi', satir.kod) })
  }

  const kademeSil = async (satirUid: string) => {
    if (!(await yazim(() => fiyatSatirSil(liste.uid, satir.urunUid, satirUid), m => t('FiyatSatiri.Silinemedi', m)))) return
    degisti.current = true
    await qc.invalidateQueries({ queryKey: qk.kademeler(liste.uid, satir.urunUid) })
    is.bantGoster(t('FiyatSatiri.SatirSilindi'), 'basari')
  }

  const tipDugmesi = (ifadeli: boolean, metin: string) => (
    <EylemDugmesi
      tur={form.ifadeli === ifadeli ? 'secili' : 'normal'}
      metin={metin}
      aria-pressed={form.ifadeli === ifadeli}
      onClick={() => yaz('ifadeli', ifadeli)}
      style={{ height: 44, minWidth: 0, width: '100%', borderRadius: 8 }}
    />
  )

  const iskontoIpucu = liste.listeIskontosu !== null ? t('FiyatSatiri.IskontoListeIpucu', iskontoOraniMetni(liste.listeIskontosu)) : t('FiyatSatiri.IskontoGenelIpucu')
  const iskontoNotu = t(
    'FiyatSatiri.IskontoNotu',
    liste.listeIskontosu !== null ? t('FiyatSatiri.IskontoListeOrani', iskontoOraniMetni(liste.listeIskontosu)) : t('FiyatSatiri.IskontoListeTanimsiz'),
  )

  return (
    <AciklamaliPencere
      baslik={satir.ad}
      aciklama={t('FiyatSatiri.Aciklama', satir.kod, fiyatBicimi(satir.kartFiyati), fiyatBicimi(satir.kartAlisi), liste.ad)}
      kapat={vazgec}
      is={is}
      genislik={680}
      yukseklik={780}
      enAzGenislik={560}
      enAzYukseklik={600}
      altSerit={false}
      kaydir={false}
    >
      <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginRight: 6 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 8 }}>
            {tipDugmesi(false, t('FiyatSatiri.Sabit'))}
            {tipDugmesi(true, t('FiyatSatiri.Ifade'))}
          </div>
          {!form.ifadeli ? (
            <div data-sabit="" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 16 }}>
              <Sutun>
                <FormAlani etiket={t('FiyatSatiri.Fiyat')}>
                  <KasaAlan olcu="form" data-ilk-odak="" value={form.deger} ipucu="0,00" onChange={e => yaz('deger', e.target.value)} style={{ ...MONO, textAlign: 'right' }} aria-label={t('FiyatSatiri.Fiyat')} />
                </FormAlani>
                <Not>{t('FiyatSatiri.FiyatNotu')}</Not>
              </Sutun>
              <Sutun>
                <FormAlani etiket={t('FiyatSatiri.UstuCizili')}>
                  <KasaAlan
                    olcu="form"
                    value={form.karsilastirma}
                    ipucu={t('FiyatSatiri.UstuCiziliIpucu')}
                    onChange={e => yaz('karsilastirma', e.target.value)}
                    style={{ ...MONO, textAlign: 'right' }}
                    aria-label={t('FiyatSatiri.UstuCizili')}
                  />
                </FormAlani>
                <Not>{t('FiyatSatiri.UstuCiziliNotu')}</Not>
              </Sutun>
            </div>
          ) : (
            <Sutun>
              <FormAlani etiket={t('FiyatSatiri.IfadeEtiket')}>
                <KasaAlan olcu="form" data-ilk-odak="" value={form.ifade} ipucu={t('FiyatSatiri.IfadeIpucu')} onChange={e => yaz('ifade', e.target.value)} style={MONO} aria-label={t('FiyatSatiri.IfadeEtiket')} />
              </FormAlani>
              <div data-onizleme="" style={{ fontSize: 12, color: onizleme.uyari ? 'var(--tb-warning)' : 'var(--color-kasa-metin-ikincil)' }}>
                {onizleme.metin}
              </div>
            </Sutun>
          )}
          <Sutun>
            <FormAlani etiket={t('FiyatSatiri.Iskonto')}>
              <KasaAlan olcu="form" value={form.iskonto} ipucu={iskontoIpucu} onChange={e => yaz('iskonto', e.target.value)} kutuStili={{ width: 160 }} style={{ ...MONO, textAlign: 'right' }} aria-label={t('FiyatSatiri.Iskonto')} />
            </FormAlani>
            <Not>{iskontoNotu}</Not>
          </Sutun>
          <div style={{ borderRadius: 10, border: '1px solid var(--tb-border)', background: 'var(--tb-surface-sunken)', padding: 12 }}>
            <Sutun>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', columnGap: 12 }}>
                <FormAlani etiket={t('FiyatSatiri.Kademe')}>
                  <KasaAlan olcu="form" value={form.kademe} ipucu={t('FiyatSatiri.KademeIpucu')} onChange={e => yaz('kademe', e.target.value)} style={{ ...MONO, textAlign: 'right' }} aria-label={t('FiyatSatiri.Kademe')} />
                </FormAlani>
                <FormAlani etiket={t('FiyatSatiri.Baslangic')}>
                  <TarihKutusu deger={form.baslangic || null} degisti={d => yaz('baslangic', d ?? '')} aria-label={t('FiyatSatiri.Baslangic')} />
                </FormAlani>
                <FormAlani etiket={t('FiyatSatiri.Bitis')}>
                  <TarihKutusu deger={form.bitis || null} degisti={d => yaz('bitis', d ?? '')} aria-label={t('FiyatSatiri.Bitis')} />
                </FormAlani>
              </div>
              <Not>{t('FiyatSatiri.KademeNotu')}</Not>
            </Sutun>
          </div>
          {digerleri.length > 0 && (
            <Sutun>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{t('FiyatSatiri.Digerleri')}</span>
              <div data-digerleri="" style={{ borderRadius: 10, border: '1px solid var(--tb-border)', overflow: 'hidden', background: 'var(--color-kasa-kart)' }}>
                {digerleri.map((k, i) => (
                  <div key={k.satirUid} data-diger-satir="" style={{ borderTop: i === 0 ? undefined : '1px solid var(--tb-divider)', display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', padding: '4px 6px 4px 12px' }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 }}>
                      {kademeVar(k) && (
                        <span style={{ borderRadius: 6, padding: '2px 8px', border: '1px solid var(--tb-border)', fontSize: 12, fontWeight: 600 }}>{'≥ ' + k.minMiktar}</span>
                      )}
                      {(k.baslangic.length > 0 || k.bitis.length > 0) && <span style={{ fontSize: 13, color: 'var(--color-kasa-metin-ikincil)' }}>{donemMetni(k.baslangic, k.bitis) ?? ''}</span>}
                      {k.iskontoOrani !== null && (
                        <span title={t('FiyatSatiri.IskontoRozetiIpucu')} style={{ borderRadius: 6, padding: '2px 8px', background: 'var(--tb-info-subtle)', color: 'var(--tb-info)', fontSize: 12, fontWeight: 600 }}>
                          {t('FiyatSatiri.IskontoRozeti', iskontoOraniMetni(k.iskontoOrani))}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span style={{ ...MONO, fontSize: 14, color: k.formul.length > 0 ? 'var(--tb-info)' : undefined }}>{k.formul.length > 0 ? k.formul : fiyatBicimi(k.sabitFiyat)}</span>
                      <button
                        type="button"
                        className="tb-dugme"
                        data-tur="sade"
                        title={t('FiyatSatiri.SatiriSil')}
                        aria-label={t('FiyatSatiri.SatiriSil')}
                        onClick={() => void kademeSil(k.satirUid)}
                        style={{ width: 40, height: 40, padding: 0, display: 'grid', placeItems: 'center' }}
                      >
                        <Simge ad="Restore" boyut={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Sutun>
          )}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', columnGap: 12, marginTop: 16 }}>
        {satir.satirVar ? (
          <EylemDugmesi
            simge="Restore"
            metin={t('FiyatCalisma.SatiriSil')}
            title={t('FiyatCalisma.SatiriSilIpucu')}
            onClick={() => void satiriSil()}
            style={{ ...FORM_DUGMESI, color: 'var(--tb-danger)', borderColor: 'var(--tb-danger)' }}
          />
        ) : (
          <span />
        )}
        <span />
        <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('FiyatSatiri.Vazgec')} onClick={() => !is.mesgul && vazgec()} style={FORM_DUGMESI} />
        <EylemDugmesi tur="onay" simge={KasaSimgeleri.Sec} metin={t('tb.Common.Save')} onClick={() => void kaydet()} style={FORM_DUGMESI} />
      </div>
    </AciklamaliPencere>
  )
}
