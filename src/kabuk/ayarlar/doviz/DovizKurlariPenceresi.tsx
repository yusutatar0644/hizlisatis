// Döviz kurları (Hızlı Satış DovizKurlariDialog, 760×720, web `doviz-kurlari-dialog`): rozetli
// başlıkta TCMB tarihi ve Güncelle (TCMB); satır tablosunda her zaman yazılabilir alış / satış
// kutuları ve kayıtlı kurun satırındaki çöp kutusu; altta Kapat / Kaydet. Satırlar TL taban satırı
// (1/1, kapalı) ve Döviz Birimleri'nde seçili dövizlerdir (koda göre). Güncelle kutuları doldurur,
// KAYDETMEZ. Kur kuralı gövdededir: 0, eksi ya da boş giriş kutudan çıkınca 1 olur (G3/G5).
import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KasaAlan, KasaSimgeleri, Simge, sor } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import {
  kurAlisYaz,
  kurBicimle,
  kurDegisti,
  kurSatisYaz,
  kurSatiriKur,
  kurTaban,
  tabanKurSatiri,
  tcmbKurlariniIsle,
  tcmbTarihiMetni,
  TABAN_KOD,
  type KurSatiri,
} from '@/govde/ayar/kur-kurali'
import { dovizBirimleriniOku, dovizQk, kurKaydet, kurlariOku, kurSil, tcmbKurlariniCek } from '@/tel/api/ayar/doviz'
import { AyarAlti, AyarBasligi, AyarCercevesi, AyarTablosu, KucukEylem, TabloSatiri } from '../ortak/AyarFormu'
import { hataBandi, useAyarPenceresi } from '../ortak/ayar-pencere'

const KOLONLAR = '60px 36px 1fr 130px 130px 36px'

/** Kutularda yazılmakta olan, henüz kurala işlenmemiş metinler: `kod.alis` / `kod.satis`. */
type Taslak = Record<string, string>

async function kurSatirlariniYukle(): Promise<KurSatiri[]> {
  const [birimler, kurlar] = await Promise.all([dovizBirimleriniOku(), kurlariOku()])
  // Aynı dövize birden çok kayıt varsa sonuncusu geçerlidir.
  const kayitli = new Map<number, (typeof kurlar)[number]>()
  for (const k of kurlar) kayitli.set(k.kod, k)
  const tl = birimler.find((d) => d.kod === TABAN_KOD)
  const digerleri = birimler.filter((d) => d.kod !== TABAN_KOD && d.secili).sort((a, b) => a.kod - b.kod)
  return [tabanKurSatiri(tl), ...digerleri.map((d) => kurSatiriKur(d, kayitli.get(d.kod)))]
}

export default function DovizKurlariPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const qc = useQueryClient()
  const sorgu = useQuery({ queryKey: dovizQk.kurlar(), queryFn: kurSatirlariniYukle, gcTime: 0 })
  const [satirlar, setSatirlar] = useState<KurSatiri[]>([])
  const [taslak, setTaslak] = useState<Taslak>({})
  const [tcmbTarihi, setTcmbTarihi] = useState('—')

  useEffect(() => {
    if (sorgu.data) {
      setSatirlar(sorgu.data)
      setTaslak({})
    }
  }, [sorgu.data])

  /** Kutulardaki yazılmamış girişi satırlara işler: odak kutudayken basılan Kaydet / TCMB son yazılanı kaçırmasın. */
  const kutulariIsle = (): KurSatiri[] => {
    const yeni = satirlar.map((s) => {
      if (kurTaban(s)) return s
      let r = s
      const a = taslak[`${s.kod}.alis`]
      const v = taslak[`${s.kod}.satis`]
      if (a !== undefined) r = kurAlisYaz(r, a)
      if (v !== undefined) r = kurSatisYaz(r, v)
      return r
    })
    setSatirlar(yeni)
    setTaslak({})
    return yeni
  }

  const girisIsle = (kod: number, alan: 'alis' | 'satis') =>
    setSatirlar((o) => o.map((s) => (s.kod !== kod ? s : alan === 'alis' ? kurAlisYaz(s, taslak[`${kod}.alis`] ?? '') : kurSatisYaz(s, taslak[`${kod}.satis`] ?? ''))))

  const bitir = (kod: number, alan: 'alis' | 'satis') => {
    if (taslak[`${kod}.${alan}`] === undefined) return
    girisIsle(kod, alan)
    setTaslak((o) => {
      const { [`${kod}.${alan}`]: _atilan, ...kalan } = o
      return kalan
    })
  }

  const tcmb = () =>
    void p.calistir(async () => {
      const mevcut = kutulariIsle()
      let y
      try {
        y = await tcmbKurlariniCek()
      } catch (e) {
        throw new Error(t('Doviz.TcmbHata', e instanceof Error ? e.message : String(e)))
      }
      setSatirlar(tcmbKurlariniIsle(mevcut, y.kurlar))
      setTcmbTarihi(tcmbTarihiMetni(y.tarih))
    }, t('Doviz.TcmbGuncellendi'))

  const sil = async (k: KurSatiri) => {
    if (!(await sor(t('Doviz.KurSil'), t('Doviz.KurSilSoru', k.kodAdi), 'uyari'))) return
    const tamam = await p.tekYazim(() => kurSil(k.uid))
    if (!tamam) return
    // Silinen kur 1'e döner: liste yeniden okunur.
    await qc.invalidateQueries({ queryKey: dovizQk.kok })
    await sorgu.refetch()
    p.bantGoster(t('Doviz.KurSilindi', k.kodAdi), 'basari')
  }

  /**
   * Değişen ve kayıtsız satırları yazar (taban satır asla). Bir satır takılırsa öteki satırlar yine yazılır ve
   * pencere açık kalır; yazılan satırın uid'i satıra işlenir — yeniden denenen Kaydet ikinci bir kur açmaz.
   */
  const kaydet = () =>
    void (async () => {
      const hazir = kutulariIsle()
      let guncel = hazir
      const tamam = await p.tekYazim(async () => {
        const hatali: Array<{ s: KurSatiri; mesaj: string }> = []
        for (const k of hazir.filter(kurDegisti)) {
          try {
            const uid = await kurKaydet(k)
            guncel = guncel.map((s) => (s.kod === k.kod ? { ...s, uid, ilkAlis: s.alis, ilkSatis: s.satis } : s))
          } catch (e) {
            hatali.push({ s: k, mesaj: e instanceof Error ? e.message : String(e) })
          }
        }
        setSatirlar(guncel)
        if (hatali.length > 0) throw new Error(t('Doviz.KurKaydedilemedi', hatali.length, hatali[0].s.kodAdi, hatali[0].mesaj))
      })
      await qc.invalidateQueries({ queryKey: dovizQk.kok })
      if (tamam) kapat()
    })()

  const bant = p.bant ?? (sorgu.error ? hataBandi(sorgu.error) : null)
  const kayitAcik = !p.mesgul && !sorgu.isPending && satirlar.length > 0

  return (
    <AyarCercevesi baslik={t('Doviz.KurlarBaslik')} genislik={760} yukseklik={720} enAzGenislik={640} enAzYukseklik={420} bant={bant} bantKapat={p.bantKapat} mesgul={p.mesgul || sorgu.isPending} vazgec={kapat} dugmeler={{}} altSerit={false} kaydir={false}>
      <AyarBasligi
        simge="TrendingUp"
        baslik={t('Doviz.KurlarBaslik')}
        aciklama={
          <span>
            {t('Doviz.TcmbTarih')} <span style={{ fontWeight: 600, color: 'var(--tb-success)' }}>{tcmbTarihi}</span>
          </span>
        }
        sag={<KucukEylem simge={KasaSimgeleri.Yenile} metin={t('Doviz.Tcmb')} disabled={p.mesgul || sorgu.isPending || !!sorgu.error} onClick={tcmb} />}
      />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <AyarTablosu
          kolonlar={KOLONLAR}
          basliklar={[{ metin: t('Doviz.Kod') }, { metin: '' }, { metin: t('Doviz.BirimAdi') }, { metin: t('Doviz.Alis'), sag: true }, { metin: t('Doviz.Satis'), sag: true }, { metin: '' }]}
        >
          {satirlar.map((k, i) => (
            <TabloSatiri key={k.kod} kolonlar={KOLONLAR} son={i === satirlar.length - 1}>
              <span style={{ fontWeight: 600 }}>{k.kodAdi}</span>
              <span style={{ textAlign: 'center', opacity: 0.7 }}>{k.simge.length > 0 ? k.simge : '—'}</span>
              <span style={{ opacity: 0.7, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{k.ad}</span>
              {(['alis', 'satis'] as const).map((alan) => (
                <KasaAlan
                  key={alan}
                  olcu="form"
                  value={taslak[`${k.kod}.${alan}`] ?? kurBicimle(k[alan])}
                  disabled={kurTaban(k)}
                  aria-label={`${k.kodAdi} ${t(alan === 'alis' ? 'Doviz.Alis' : 'Doviz.Satis')}`}
                  inputMode="decimal"
                  style={{ textAlign: 'right', height: 36, minHeight: 36 }}
                  onChange={(e) => setTaslak((o) => ({ ...o, [`${k.kod}.${alan}`]: e.target.value }))}
                  onBlur={() => bitir(k.kod, alan)}
                  // Kutuda Enter yalnız girişi işler; pencereyi kaydedip kapatmaz.
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return
                    e.preventDefault()
                    e.stopPropagation()
                    bitir(k.kod, alan)
                  }}
                />
              ))}
              {/* Yalnız KAYITLI kur silinebilir; taban para ve kaydedilmemiş satırda düğme yoktur. */}
              {!kurTaban(k) && k.uid.length > 0 ? (
                <button type="button" title={t('Doviz.KurSil')} aria-label={`${t('Doviz.KurSil')} ${k.kodAdi}`} onClick={() => void sil(k)} style={{ display: 'flex', justifyContent: 'center', color: 'var(--tb-danger)' }}>
                  <Simge ad={KasaSimgeleri.Cop} boyut={16} />
                </button>
              ) : (
                <span />
              )}
            </TabloSatiri>
          ))}
        </AyarTablosu>
      </div>
      <AyarAlti vazgec={kapat} kaydet={kaydet} kaydetEtkin={kayitAcik} />
    </AyarCercevesi>
  )
}
