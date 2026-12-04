// FİŞ TASARIMCISI (Hızlı Satış `FisTasarimDialog`) — satış, iade, askı ve değişim fişi. Üstte tasarım
// seçimi, ad, Kaydet / Varsayılan yap / Sil / Merkezden al ve kâğıt genişliği; sağda Varsayılan Şablon
// ve Test bas; altında ortak satır editörü (araç kutusu, üç bant, satır özellikleri, palet, canlı
// önizleme). Tür yalnız şablon ailesini, başlığı ve paleti değiştirir. Tasarımlar sunucudaki şablon
// ailesindedir; kimlik şablonun uid'idir, güncelleme kimliği değiştirmez. "Merkezden al" alınanı YENİ,
// kaydedilmemiş tasarım olarak açar; açık tasarım kaydedilmemişse önce sorulur.
import { sor, type Onem } from '@/bilesen'
import { fisSablonYaz, fisCiz } from '@/govde/fis/cizim/fis-sablon'
import { FIS_EN_YUKSEK, fisMerkezOku } from '@/govde/dizayn/merkez-denetimi'
import { fisTasarimOku, fisVarsayilani, fisYeniTasarim } from '@/govde/dizayn/fis-tasarim-json'
import { FIS_TASARIM_AILESI, FIS_TUR_ADI, fisOrnekVerisi, type FisTasarimTuru } from '@/govde/dizayn/fis-yer-tutuculari'
import { SatirTasarimcisi } from '@/govde/dizayn/satir-tasarimcisi'
import { YENI_SURUM_MESAJI } from '@/govde/ortak/sablon-surumu'
import { basildiMi, fisSablonlariniTazele, yazdirma } from '@/govde/yazdirma'
import { ArkaOfisPenceresi, hataBandi, useArkaOfisIsi, type ArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { t } from '@/metin'
import { fisSablonKaydet, fisSablonlari, fisSablonSil, fisSablonVarsayilanYap, qk, type MerkezTasarimi, type TasarimKaydi } from '@/tel/api/dizayn/sablon'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { kaydedilmemisIseSor, useKaydedilmemisSorusu } from '../ortak/kaydedilmemis'
import { Ayrac, Dugme, Kutu, Secim, type Secenek } from '../ortak/kontroller'
import { MerkezdenAlPenceresi } from '../ortak/MerkezdenAlPenceresi'
import { td } from '../ortak/metin'
import { dizaynPlatformunuKur } from '../ortak/platform'
import { RuloOnizleme } from '../ortak/RuloOnizleme'
import { SatirEditoru } from '../ortak/SatirEditoru'
import { useTasarimci } from '../ortak/tasarimci-kancasi'

const YENI = '__yeni__'
const ORNEK_DPI = 203

const CIP_ZEMINI: Record<FisTasarimTuru, string> = {
  satis: 'var(--tb-accent-subtle)',
  iade: 'var(--tb-warning-subtle)',
  aski: 'var(--tb-info-subtle)',
}

const KAGITLAR: readonly Secenek<'58' | '80'>[] = [
  { deger: '58', metin: '58 mm' },
  { deger: '80', metin: '80 mm' },
]

interface Durum {
  tasarimlar: TasarimKaydi[]
  seciliUid: string | null
  ad: string
  merkezTaslagi: boolean
  saltOkunur: boolean
  taban: string
}

/** Sunucu işi: meşgul örtüsüyle çalışır; hata türün "… başarısız: {0}" metniyle bantta görünür. */
async function sunucu<T>(is: ArkaOfisIsi, f: () => Promise<T>, hataAnahtari: string): Promise<{ tamam: true; deger: T } | { tamam: false }> {
  let deger: T | undefined
  const ok = await is.calistir(async () => {
    try {
      deger = await f()
    } catch (e) {
      throw new Error(td(hataAnahtari, hataBandi(e).mesaj))
    }
  })
  // Sunucudaki fiş şablonu değişti: satış baskısı sıradaki fişte taze şablonu okur.
  if (ok) fisSablonlariniTazele()
  return ok ? { tamam: true, deger: deger as T } : { tamam: false }
}

export default function FisTasarimPenceresi({ kapat, secenek }: PencereOzellikleri<FisTasarimTuru>) {
  const tur = secenek
  const aile = FIS_TASARIM_AILESI[tur]
  const baslik = td('FisTasarim.Baslik.' + FIS_TUR_ADI[tur])
  const is = useArkaOfisIsi()
  const qc = useQueryClient()
  const m = useMemo(() => new SatirTasarimcisi({ fis: tur }), [tur])
  useTasarimci(m)
  const [, ciz] = useReducer((x: number) => x + 1, 0)
  const d = useRef<Durum>({ tasarimlar: [], seciliUid: null, ad: '', merkezTaslagi: false, saltOkunur: false, taban: '' }).current
  const [merkezAcik, setMerkezAcik] = useState(false)
  const soru = useKaydedilmemisSorusu()

  const bildir = (mesaj: string, onem: Onem) => is.bantGoster(mesaj, onem)
  const cur = (): TasarimKaydi | undefined => d.tasarimlar.find((x) => x.uid === d.seciliUid)
  const acik = (): boolean => cur() !== undefined || d.merkezTaslagi
  const imza = (): string => d.ad.trim() + '\n' + (m.sablon ? fisSablonYaz(m.sablon) : '')
  const kaydedilmemis = (): boolean => d.merkezTaslagi || (cur() !== undefined && !d.saltOkunur && imza() !== d.taban)
  const tabanAl = () => {
    d.taban = imza()
    d.merkezTaslagi = false
  }

  const tasarimAc = (k: TasarimKaydi | undefined) => {
    d.seciliUid = k?.uid ?? null
    d.merkezTaslagi = false
    d.saltOkunur = false
    d.ad = k?.ad ?? ''
    if (!k) m.yukle(null)
    else {
      const o = fisTasarimOku(tur, k.tasarim)
      d.saltOkunur = o.yeniSurum
      m.yukle(o.sablon ?? (o.yeniSurum ? null : fisYeniTasarim(tur)))
    }
    tabanAl()
    ciz()
    if (d.saltOkunur) is.bantGoster(YENI_SURUM_MESAJI, 'uyari')
  }

  const yukle = async (secilecekUid?: string | null): Promise<void> => {
    const r = await sunucu(is, () => qc.fetchQuery({ queryKey: qk.fis(aile), queryFn: () => fisSablonlari(aile), staleTime: 0 }), 'FisTasarim.ListeYuklenemedi')
    if (!r.tamam) return
    d.tasarimlar = r.deger
    const sec = d.tasarimlar.find((x) => x.uid === secilecekUid) ?? d.tasarimlar.find((x) => x.varsayilan) ?? d.tasarimlar[0]
    tasarimAc(sec)
  }

  const yazildi = () => qc.invalidateQueries({ queryKey: qk.kok })

  const yeni = async (): Promise<boolean> => {
    const r = await sunucu(is, () => fisSablonKaydet(aile, null, t('FisTasarim.YeniTasarimAdi'), false, fisSablonYaz(fisYeniTasarim(tur))), 'FisTasarim.Olusturulamadi')
    if (!r.tamam) {
      ciz()
      return false
    }
    await yazildi()
    await yukle(r.deger)
    is.bantGoster(t('FisTasarim.Olusturuldu'), 'basari')
    return true
  }

  const kaydet = async (): Promise<boolean> => {
    const sablon = m.sablon
    if (!acik() || !sablon) {
      is.bantGoster(t('FisTasarim.OnceTasarimSec'), 'bilgi')
      return false
    }
    if (d.saltOkunur) {
      is.bantGoster(YENI_SURUM_MESAJI, 'uyari')
      return false
    }
    const ad = d.ad.trim()
    if (ad.length === 0) {
      is.bantGoster(t('FisTasarim.AdGerekli'), 'uyari')
      return false
    }
    const c = d.merkezTaslagi ? undefined : cur()
    const varsayilan = c?.varsayilan ?? (d.merkezTaslagi && d.tasarimlar.length === 0)
    const r = await sunucu(is, () => fisSablonKaydet(aile, c?.uid ?? null, ad, varsayilan, fisSablonYaz(sablon)), 'FisTasarim.KayitBasarisiz')
    if (!r.tamam) return false
    d.merkezTaslagi = false
    await yazildi()
    await yukle(r.deger)
    is.bantGoster(t('FisTasarim.Kaydedildi'), 'basari')
    return true
  }

  const varsayilanYap = async () => {
    const uid = d.seciliUid
    if (!uid) return
    const r = await sunucu(is, () => fisSablonVarsayilanYap(aile, uid), 'FisTasarim.IslemBasarisiz')
    if (!r.tamam) return
    await yazildi()
    await yukle(uid)
    is.bantGoster(t('FisTasarim.VarsayilanAtandi'), 'basari')
  }

  const sil = async () => {
    const c = cur()
    if (!c) return
    if (!(await sor(t('FisTasarim.Sil'), t('FisTasarim.SilSoru', c.ad), 'uyari'))) return
    const r = await sunucu(is, () => fisSablonSil(aile, c.uid), 'FisTasarim.SilmeBasarisiz')
    if (!r.tamam) return
    await yazildi()
    await yukle()
    is.bantGoster(t('FisTasarim.Silindi'), 'basari')
  }

  const varsayilanSablonaDon = async () => {
    if (!acik() || d.saltOkunur) {
      is.bantGoster(t('FisTasarim.OnceTasarimSec'), 'bilgi')
      return
    }
    if (!(await sor(t('FisTasarim.VarsayilanSablon'), t('FisTasarim.VarsayilanSablonSoru')))) return
    m.yukle(fisVarsayilani(tur, m.sablon?.genislikMm ?? 80))
    is.bantGoster(t('FisTasarim.VarsayilanSablonYuklendi'), 'bilgi')
  }

  const testBas = async () => {
    const sablon = m.sablon
    if (!sablon) {
      is.bantGoster(t('FisTasarim.OnceTasarimSec'), 'bilgi')
      return
    }
    await is.calistir(async () => {
      const a = await yazdirma().fisBas(m.ornek, tur, { sablon })
      if (a.eslemeYok) return is.bantGoster(t('FisTasarim.YaziciYok'), 'uyari')
      if (basildiMi(a)) return is.bantGoster(t('FisTasarim.TestGonderildi', a.son.yaziciAdi), 'basari')
      const s = a.son
      const mesaj = a.sistemHatasi ?? s.mesaj
      is.bantGoster(s.tur === 'yarimKalmis' ? s.mesaj : t('FisTasarim.YazdirilamadiOnek', mesaj), s.tur === 'durumEngeli' ? 'uyari' : 'hata')
    })
  }

  const merkezTasarimiAc = async (secilen: MerkezTasarimi): Promise<boolean> => {
    const o = fisMerkezOku(tur, secilen.tasarim)
    if (!o.gecerli) {
      is.bantGoster(o.mesaj, 'hata')
      return false
    }
    if (!(await kaydedilmemisIseSor(kaydedilmemis(), soru.sor, kaydet))) return false
    d.seciliUid = null
    d.saltOkunur = false
    d.ad = secilen.sablon.baslik
    m.yukle(o.deger)
    tabanAl()
    d.merkezTaslagi = true
    ciz()
    is.bantGoster(t('MerkezSablon.Alindi', secilen.sablon.baslik), 'bilgi')
    return true
  }

  useEffect(() => {
    dizaynPlatformunuKur()
    void yukle()
    // Açılışta bir kez okunur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const c = cur()
  const sablon = m.sablon
  const tasarimSecenekleri: Secenek[] = [
    ...d.tasarimlar.map((x) => ({ deger: x.uid, metin: x.varsayilan ? x.ad + ' ★' : x.ad })),
    { deger: YENI, metin: t('FisTasarim.YeniTasarim') },
  ]
  const tasarimDegeri = d.merkezTaslagi ? null : (c?.uid ?? null)
  const tasarimYerTutucu = t(d.merkezTaslagi ? 'FisTasarim.MerkezTaslagi' : d.tasarimlar.length === 0 ? 'FisTasarim.HenuzTasarimYok' : 'FisTasarim.TasarimSec')

  return (
    <ArkaOfisPenceresi baslik={baslik} kapat={kapat} is={is} genislik={1400} yukseklik={860} enAzGenislik={1000} enAzYukseklik={600} kaydir={false}>
      <div data-fis-tasarim={tur} style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8, gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <div style={{ borderRadius: 6, padding: '4px 8px', background: CIP_ZEMINI[tur], fontSize: 11, fontWeight: 700 }}>{td('FisTasarim.Cip.' + FIS_TUR_ADI[tur])}</div>
            <Secim
              deger={tasarimDegeri}
              secenekler={tasarimSecenekleri}
              yerTutucu={tasarimYerTutucu}
              genislik={220}
              aria-label={t('FisTasarim.TasarimSec')}
              degisti={(v) => {
                if (v === YENI) void yeni()
                else tasarimAc(d.tasarimlar.find((x) => x.uid === v))
              }}
            />
            <Kutu
              deger={d.ad}
              yerTutucu={t('FisTasarim.TasarimAdi')}
              genislik={170}
              disabled={!acik()}
              degisti={(v) => {
                d.ad = v
                ciz()
              }}
            />
            <Dugme simge="ContentSaveOutline" metin={t('FisTasarim.Kaydet')} tur="vurgu" disabled={!acik() || d.saltOkunur} tik={() => void kaydet()} />
            {c && !c.varsayilan && !d.merkezTaslagi && <Dugme simge="StarOutline" ipucu={t('FisTasarim.VarsayilanYap')} tik={() => void varsayilanYap()} />}
            {c && !d.merkezTaslagi && <Dugme simge="TrashCanOutline" tur="tehlike" ipucu={t('FisTasarim.Sil')} tik={() => void sil()} />}
            <Dugme simge="CloudDownloadOutline" ipucu={t('MerkezSablon.MerkezdenAl')} tik={() => setMerkezAcik(true)} />
            <Ayrac />
            <div style={{ fontSize: 12, opacity: 0.75 }}>{t('FisTasarim.Kagit')}</div>
            <Secim
              deger={String(sablon?.genislikMm ?? 80) as '58' | '80'}
              secenekler={KAGITLAR}
              genislik={96}
              disabled={!sablon}
              aria-label={t('FisTasarim.Kagit')}
              degisti={(v) => m.genislikAyarla(Number(v))}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
            <Dugme simge="Restore" metin={t('FisTasarim.VarsayilanSablon')} disabled={!acik() || d.saltOkunur} tik={() => void varsayilanSablonaDon()} />
            <Dugme simge="PrinterOutline" metin={t('FisTasarim.TestYazdir')} disabled={!sablon} tik={() => void testBas()} />
          </div>
        </div>
        <SatirEditoru m={m} bildir={bildir} saltOkunur={d.saltOkunur} />
      </div>
      {merkezAcik && (
        <MerkezdenAlPenceresi
          tur={aile}
          turAdi={baslik}
          enYuksek={FIS_EN_YUKSEK}
          onizle={(tasarim) => {
            const o = fisMerkezOku(tur, tasarim)
            return o.gecerli ? { gorsel: <RuloOnizleme cikti={fisCiz(o.deger, fisOrnekVerisi())} dpi={ORNEK_DPI} /> } : { hata: o.mesaj }
          }}
          kapat={() => setMerkezAcik(false)}
          al={(s) => void merkezTasarimiAc(s)}
        />
      )}
      {soru.cizim}
    </ArkaOfisPenceresi>
  )
}
