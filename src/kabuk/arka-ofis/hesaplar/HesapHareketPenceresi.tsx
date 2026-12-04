// KASA / BANKA HAREKETİ (Hızlı Satış `HesapHareketDialog`, 600 genişlik): seçili hesaba carisiz giriş ya da çıkış
// dekontu, ya da o hesaptan başka bir hesaba virman. Tür düğmeden gelir ve formda değişmez.
//
// - Başlık: rozet (giriş yeşil Download, çıkış kırmızı Upload, virman mavi SwapHorizontal) + tür + hesap adı.
// - Virmanda Giriş hesabı * (öteki aktif kasa ve bankalar), tutar yanında işlem dövizi (iki hesabın parası; aynıysa
//   para adı), tutarın altında sunucunun `VirmanHesapla` önizlemesi "Çıkacak / Girecek" (yalnız paralar farklıyken —
//   istemci çevirmez, G2/G5), Evrak No ve döviz modülü açıkken Evrak Kurları (fatura ajanının penceresi, tek kur).
// - Tutar * ve Tarih, Açıklama; altta Vazgeç ve yeşil Kaydet. Esc vazgeçer, tutarda Enter kaydeder.
// - Dekontun kuru açıkça gider: döviz hesabına giriş tanımın satış, çıkış alış kuru (G3, G59/10).
// - Düzeltme kipi (`duzeltilen`): form okunan dekontla dolar, Kaydet `DekontServisi/Guncelle`'ye gider.
// Kayıt tek yazımdır; virmanın tekrar güvenli anahtarı formun ömrü boyunca sabittir.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EylemDugmesi, KasaAlan, KasaSecim, KasaSimgeleri, Simge, TarihKutusu, paraKutusuCoz } from '@/bilesen'
import {
  bacakKurMetni,
  bacakTutarMetni,
  dekontGuncellemeIstegi,
  dekontIstegi,
  paraKodu,
  tanimKuru,
  virmanIstegi,
  virmanKurlariniUyarla,
  virmanYabanciParalari,
  type DekontGirdisi,
  type VirmanBacagi,
  type VirmanGirdisi,
} from '@/govde/arka-ofis/hesaplar/hesap-hareketi'
import { bugun } from '@/govde/ortak/bicim'
import { Para } from '@/govde/ortak/para'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import { ArkaOfisPenceresi, FormAlani, hataBandi, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import EvrakKurlariPenceresi from '@/kabuk/arka-ofis/fatura/EvrakKurlariPenceresi'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import type { EvrakKuru, HesapSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import {
  dekontGuncelle,
  dekontOlustur,
  kurTanimi,
  okunanDekont,
  paraAdi,
  paraHanesi,
  qk,
  tumHesaplar,
  virmanHesapla,
  virmanOlustur,
} from '@/tel/api/arka-ofis/hesaplar/hesaplar'
import type { Voucher } from '@/tel/rpc/ticari/v1/finans/dekont_pb'

export interface HesapHareketOzellikleri {
  hesap: HesapSatiri
  tur: 'giris' | 'cikis'
  /** Düzeltme kipinde düzeltilen dekont. */
  duzeltilen?: Voucher
  /** Kaydedildiyse belge numarası, vazgeçildiyse null. */
  kapat: (belgeNo: string | null) => void
}

export type HesapHareketTuru = 'giris' | 'cikis' | 'virman'

const TUR_ADI = { giris: 'HesapHareket.Tur.Giris', cikis: 'HesapHareket.Tur.Cikis', virman: 'HesapHareket.Tur.Virman' } as const

/** Türün adı ("Giriş Dekontu"…). */
export const hareketTurAdi = (tur: HesapHareketTuru) => t(TUR_ADI[tur])

/** Türün simgesi (Hızlı Satış `HesapHareketDialog.Simge`). */
export const hareketSimgesi = (tur: HesapHareketTuru) => (tur === 'giris' ? 'Download' : tur === 'cikis' ? 'Upload' : 'SwapHorizontal')

const RENK = {
  giris: { on: 'var(--tb-success)', zemin: 'var(--tb-success-subtle)' },
  cikis: { on: 'var(--tb-danger)', zemin: 'var(--tb-danger-subtle)' },
  virman: { on: 'var(--tb-accent)', zemin: 'var(--tb-accent-subtle)' },
} as const

const DUGME = { height: 44, minWidth: 120 } as const

function bacakMetni(b: VirmanBacagi): string {
  const metin = bacakTutarMetni(b, paraHanesi(b.para), paraAdi(b.para))
  const kur = bacakKurMetni(b)
  return kur ? t('HesapHareket.KurluTutar', metin, kur) : metin
}

function HareketFormu({ hesap, tur, duzeltilen, kapat }: { hesap: HesapSatiri; tur: HesapHareketTuru; duzeltilen?: Voucher; kapat: (belgeNo: string | null) => void }) {
  const is = useArkaOfisIsi()
  const oturum = useOturum()
  const virman = tur === 'virman'
  const dovizAcik = oturum.modulAcik(FIRMA_MODULU.Doviz)
  const kaynakPara = paraKodu(hesap.paraKodu)

  const [tutar, setTutar] = useState<string | null>(() => (duzeltilen ? Para.oku(duzeltilen.amount).metin() : null))
  const [tarih, setTarih] = useState<string>(() => (duzeltilen && /^\d{4}-\d{2}-\d{2}/.test(duzeltilen.issueDate) ? duzeltilen.issueDate.slice(0, 10) : bugun()))
  const [aciklama, setAciklama] = useState(() => duzeltilen?.description ?? '')
  const [evrakNo, setEvrakNo] = useState('')
  const [hedefUid, setHedefUid] = useState<string | null>(null)
  const [islemPara, setIslemPara] = useState(kaynakPara)
  const [evrakKurlari, setEvrakKurlari] = useState<ReadonlyMap<number, Para>>(new Map())
  const [kurPenceresi, setKurPenceresi] = useState(false)
  const istemciUid = useRef(crypto.randomUUID())
  const kaydedildi = useRef(false)
  const tutarKutusu = useRef<HTMLInputElement>(null)

  const kurlar = useQuery({ queryKey: qk.kurlar(), queryFn: kurTanimi, retry: false })
  const hesaplar = useQuery({ queryKey: qk.hepsi(), queryFn: tumHesaplar, enabled: virman, retry: false })
  const hedefler = useMemo(() => (hesaplar.data ?? []).filter(h => h.aktif && h.uid !== hesap.uid), [hesaplar.data, hesap.uid])
  const hedef = hedefler.find(h => h.uid === hedefUid) ?? null
  const hedefPara = hedef ? paraKodu(hedef.paraKodu) : kaynakPara

  // Giriş hesabı açılışta ilk hedeftir (C# SelectedIndex 0).
  useEffect(() => {
    if (virman && hedefUid === null && hedefler.length > 0) setHedefUid(hedefler[0].uid)
  }, [virman, hedefUid, hedefler])

  // Giriş hesabı (ya da kur tanımı) değişince: işlem dövizi çıkış hesabınınkine döner, evrak kurları yeni para kümesine uyar.
  useEffect(() => {
    if (virman) setIslemPara(kaynakPara)
  }, [virman, hedefUid, kaynakPara])
  useEffect(() => {
    if (virman) setEvrakKurlari(m => virmanKurlariniUyarla(m, kaynakPara, hedefPara, kurlar.data ?? new Map(), dovizAcik))
  }, [virman, kaynakPara, hedefPara, kurlar.data, dovizAcik])

  useEffect(() => tutarKutusu.current?.focus(), [])

  const hane = virman ? paraHanesi(islemPara) : 2
  const yabancilar = virmanYabanciParalari(kaynakPara, hedefPara)
  const paraSecenekleri = [...new Set([kaynakPara, hedefPara])]

  const virmanGirdisi = (tutarDegeri: string | null): VirmanGirdisi => ({
    kaynakUid: hesap.uid,
    hedefUid: hedef?.uid ?? '',
    tutar: tutarDegeri ? Para.oku(tutarDegeri) : Para.SIFIR,
    islemParaKodu: islemPara,
    aciklama: aciklama.trim(),
    tarih,
    evrakNo: evrakNo.trim(),
    evrakKurlari,
    istemciUid: istemciUid.current,
  })

  // Önizleme isteği: yalnız paralar farklıyken ve girdi tamken (G2/G5 — istemci çevirmez).
  const onizlemeIstegi = useMemo(() => {
    if (!virman || kaynakPara === hedefPara || !hedef || !tutar) return null
    try {
      const istek = virmanIstegi(virmanGirdisi(tutar))
      return istek
    } catch {
      return null
    }
    // virmanGirdisi bu değerlerden kurulur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [virman, kaynakPara, hedefPara, hedef, tutar, islemPara, tarih, evrakKurlari])
  const onizlemeAnahtari = onizlemeIstegi ? JSON.stringify({ ...onizlemeIstegi, clientUid: '' }) : ''
  const onizleme = useQuery({
    queryKey: qk.onizleme(onizlemeAnahtari),
    queryFn: () => virmanHesapla(onizlemeIstegi!),
    enabled: onizlemeIstegi !== null,
    retry: false,
    staleTime: Infinity,
  })
  const onizlemeSatirlari: string[] = !onizlemeIstegi
    ? []
    : onizleme.isFetching
      ? [t('HesapHareket.Hesaplaniyor')]
      : onizleme.error
        ? [hataBandi(onizleme.error).mesaj]
        : onizleme.data
          ? [t('HesapHareket.Cikacak', bacakMetni(onizleme.data.cikan)), t('HesapHareket.Girecek', bacakMetni(onizleme.data.giren))]
          : []

  const kaydet = async (tutarDegeri: string | null = tutar) => {
    if (kaydedildi.current) return
    let belgeNo = ''
    const ok = await is.tekYazim(async () => {
      if (virman) {
        belgeNo = await virmanOlustur(virmanIstegi(virmanGirdisi(tutarDegeri)))
        return
      }
      const g: DekontGirdisi = {
        hesapUid: hesap.uid,
        giris: tur === 'giris',
        tutar: tutarDegeri ? Para.oku(tutarDegeri) : Para.SIFIR,
        aciklama: aciklama.trim(),
        tarih,
        paraKodu: hesap.paraKodu,
        kur: tanimKuru(hesap.paraKodu, tur === 'giris', kurlar.data ?? new Map()),
      }
      belgeNo = duzeltilen ? await dekontGuncelle(dekontGuncellemeIstegi(okunanDekont(duzeltilen), g)) : await dekontOlustur(dekontIstegi(g))
    })
    if (!ok) return
    kaydedildi.current = true
    kapat(belgeNo)
  }

  const evrakKurlariKapandi = (sonuc: Record<string, EvrakKuru> | null) => {
    setKurPenceresi(false)
    if (!sonuc) return
    const yeni = new Map<number, Para>()
    for (const p of yabancilar) {
      const k = sonuc[paraAdi(p)]
      if (k && k.alis.pozitifMi()) yeni.set(p, k.alis)
    }
    setEvrakKurlari(yeni)
  }

  const baslik = duzeltilen ? t('HesapHareket.DuzeltBaslik', hareketTurAdi(tur), duzeltilen.docNum) : hareketTurAdi(tur)
  const renk = RENK[tur]

  const tutarAlani = (
    <KasaAlan
      ref={tutarKutusu}
      olcu="form"
      aria-label={t('HesapHareket.Tutar')}
      para={{ deger: tutar, degerDegisti: setTutar, hane }}
      onKeyDown={e => {
        if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return
        e.preventDefault()
        e.stopPropagation()
        // Kutu değeri Enter'da kendisi de işler; kayıt aynı anda okunan metni kullanır.
        const c = paraKutusuCoz(e.currentTarget.value, { hane })
        void kaydet(c.hata ? tutar : c.deger)
      }}
    />
  )

  return (
    <ArkaOfisPenceresi
      baslik={baslik}
      kapat={() => kapat(null)}
      is={is}
      genislik={600}
      yukseklik={virman ? 640 : 440}
      enAzGenislik={520}
      enAzYukseklik={virman ? 480 : 400}
      altSerit={false}
      kaydir={false}
    >
      <div style={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 14, paddingRight: virman ? 12 : 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 12, alignItems: 'center', marginBottom: 2 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: renk.zemin, display: 'grid', placeItems: 'center' }}>
            <Simge ad={hareketSimgesi(tur)} boyut={20} style={{ color: renk.on }} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 600 }}>{baslik}</div>
            <div style={{ fontSize: 13, opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {virman ? t('HesapHareket.VirmanKaynak', hesap.ad) : hesap.ad}
            </div>
          </div>
        </div>
        {virman && (
          <FormAlani etiket={t('HesapHareket.GirisHesabi')} zorunlu>
            <KasaSecim
              olcu="form"
              aria-label={t('HesapHareket.GirisHesabi')}
              secenekler={hedefler.map(h => {
                const metin = `${h.ad} (${t(h.tur === 'kasa' ? 'HesapHareket.Kasa' : 'HesapHareket.Banka')})`
                return { deger: h.uid, etiket: metin, metin }
              })}
              deger={hedefUid}
              degisti={setHedefUid}
            />
          </FormAlani>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 16 }}>
          <FormAlani etiket={t('HesapHareket.Tutar')} zorunlu>
            {virman ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 12, alignItems: 'center' }}>
                {tutarAlani}
                {paraSecenekleri.length > 1 ? (
                  <KasaSecim
                    olcu="form"
                    style={{ minWidth: 96 }}
                    aria-label={t('HesapHareket.IslemDovizi')}
                    secenekler={paraSecenekleri.map(p => ({ deger: p, etiket: paraAdi(p), metin: paraAdi(p) }))}
                    deger={islemPara}
                    degisti={setIslemPara}
                  />
                ) : (
                  <span data-islem-parasi="">{paraAdi(paraSecenekleri[0])}</span>
                )}
              </div>
            ) : (
              tutarAlani
            )}
          </FormAlani>
          <FormAlani etiket={t('HesapHareket.Tarih')}>
            <TarihKutusu aria-label={t('HesapHareket.Tarih')} deger={tarih} degisti={d => d && setTarih(d)} />
          </FormAlani>
        </div>
        {virman && kaynakPara !== hedefPara && onizlemeSatirlari.length > 0 && (
          <div data-onizleme="" style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: -6, fontSize: 14, opacity: 0.8 }}>
            {onizlemeSatirlari.map(s => (
              <div key={s}>{s}</div>
            ))}
          </div>
        )}
        {virman && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 16, alignItems: 'end' }}>
            <FormAlani etiket={t('HesapHareket.EvrakNo')}>
              <KasaAlan olcu="form" aria-label={t('HesapHareket.EvrakNo')} ipucu={t('HesapHareket.EvrakNoIpucu')} value={evrakNo} onChange={e => setEvrakNo(e.target.value)} />
            </FormAlani>
            {dovizAcik && yabancilar.length > 0 && <EylemDugmesi simge="CurrencyUsd" metin={t('BelgeFormu.EvrakKurlari')} style={DUGME} onClick={() => setKurPenceresi(true)} />}
          </div>
        )}
        <FormAlani etiket={t('HesapHareket.Aciklama')}>
          <KasaAlan olcu="form" aria-label={t('HesapHareket.Aciklama')} ipucu={t('HesapHareket.AciklamaIpucu')} value={aciklama} onChange={e => setAciklama(e.target.value)} />
        </FormAlani>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8, flex: 'none' }}>
        <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('HesapHareket.Vazgec')} style={DUGME} onClick={() => !is.mesgul && kapat(null)} />
        <EylemDugmesi simge="ContentSaveOutline" metin={t('HesapHareket.Kaydet')} tur="onay" style={DUGME} onClick={() => void kaydet()} />
      </div>
      {kurPenceresi && (
        <EvrakKurlariPenceresi
          tekKur
          dovizler={yabancilar.map(paraAdi)}
          kurlar={Object.fromEntries(
            yabancilar.map(p => {
              const k = evrakKurlari.get(p) ?? Para.SIFIR
              return [paraAdi(p), { alis: k, satis: k }]
            }),
          )}
          kapat={evrakKurlariKapandi}
        />
      )}
    </ArkaOfisPenceresi>
  )
}

/** Giriş ya da çıkış dekontu (yeni ya da düzeltme). İmza sözleşmedir; değişmez. */
export default function HesapHareketPenceresi({ hesap, tur, duzeltilen, kapat }: HesapHareketOzellikleri) {
  return <HareketFormu hesap={hesap} tur={tur} duzeltilen={duzeltilen} kapat={kapat} />
}

/** Seçili hesaptan virman. */
export function VirmanPenceresi({ hesap, kapat }: { hesap: HesapSatiri; kapat: (belgeNo: string | null) => void }) {
  return <HareketFormu hesap={hesap} tur="virman" kapat={kapat} />
}
