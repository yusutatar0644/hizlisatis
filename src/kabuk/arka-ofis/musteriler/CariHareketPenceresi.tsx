// CARİ HAREKET (Hızlı Satış `CariHareketDialog`, 600 genişlik) — müşteriden tahsilat, müşteriye ödeme ya da
// dekont (Müşteriler → Tahsilat ▾ / Ödeme ▾). Tür menüden gelir ve formda değişmez: Nakit · Kredi Kartı ·
// Havale · Alacak/Borç Dekontu. Nakit kasadan, kart ve havale bankadan yazılır; dekont KASASIZDIR — hesap
// alanı çizilmez (yalnız cari bakiyesi düzelir). Çek ve senet bu formda yoktur: bordroyla doğarlar (G53).
// Fişi sunucu keser (G4).
//
// KAYIT BİTİNCE PENCERE KAPANIR ve ikinci kez yazmaz: sunucu kabul ettikten sonra ikinci tıklama mükerrer
// para doğurmaz (tek yazım + kayıt bekçisi).
//
// Düzeltme kipi (`duzeltilen`, ekstreden): form okunan belgeyle dolar, Kaydet türün kendi servisinin
// güncellemesine gider; cari ve tür belgenin kimliğidir, değişmez; satışçı ve etiketler okunduğu gibi döner.
//
// YAZDIR KAYDEDİLMİŞ MAKBUZU BASAR: kayıt yoksa önce onayla kaydedilir (numarasız "taslak" makbuz ödeme
// kanıtı gibi verilemez). Basım tamamlanınca pencere kapanır; basılamazsa açık kalır ve Yazdır aynı kaydı
// yeniden basar. Görünüm: rozetli başlık (tür + müşteri), 40'lık kutular, altta Yazdır · Vazgeç · yeşil
// Kaydet. Esc vazgeçer, tutarda Enter kaydeder; açılışta imleç tarihtedir.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { EylemDugmesi, KasaAlan, KasaSecim, KasaSimgeleri, Simge, TarihKutusu, sor } from '@/bilesen'
import { t } from '@/metin'
import type { AccountPaymentDetail } from '@/tel/rpc/ticari/v1/finans/ortak_finans_pb'
import type { CariOzeti } from '@/tel/api/arka-ofis/ortak-modeller'
import { Para } from '@/govde/ortak/para'
import { bugunYerel } from '@/govde/arka-ofis/ortak/tarih-araligi'
import {
  cariHareketHesapTipi,
  cariHareketSimgesi,
  dekontMu,
  tahsilatMi,
  BORC_DEKONTU,
  type CariHareketGirdisi,
} from '@/govde/arka-ofis/musteriler/cari-hareket'
import { belgeTarihi, odemeGuncelleme } from '@/govde/arka-ofis/hareket-duzeltme/hareket-duzeltme'
import { cariHareketGuncelle, cariHareketKaydet, hareketHesaplari, tlHesabiMi } from '@/tel/api/arka-ofis/musteriler/hareket'
import { qk } from '@/tel/api/arka-ofis/musteriler/qk'
import { ArkaOfisPenceresi } from '../ortak/ArkaOfisPenceresi'
import { FormAlani } from '../ortak/FormAlani'
import { useArkaOfisIsi } from '../ortak/is-durumu'
import { cariHareketTurAdi, useMakbuzBasimi } from './makbuz-basimi'

export interface CariHareketOzellikleri {
  musteri: CariOzeti
  /** Evrak türü (1047 tahsilat…). */
  evrakTuru: number
  /** Düzeltme kipinde düzeltilen belge. */
  duzeltilen?: AccountPaymentDetail
  /** Kaydedildiyse belge numarası, vazgeçildiyse null. */
  kapat: (belgeNo: string | null) => void
}

/** Form düğmesi: kasa eylem düğmesi, form ölçüsünde (44 — liste 48'dir). */
const FORM_DUGMESI = { height: 44, minWidth: 120 } as const

export default function CariHareketPenceresi({ musteri, evrakTuru, duzeltilen, kapat }: CariHareketOzellikleri) {
  const qc = useQueryClient()
  const is = useArkaOfisIsi()
  const makbuz = useMakbuzBasimi(is)
  const tarihId = useId()
  const tahsilat = tahsilatMi(evrakTuru)
  const dekont = dekontMu(evrakTuru)
  const tip = cariHareketHesapTipi(evrakTuru)
  const turAdi = cariHareketTurAdi(evrakTuru)
  const baslik = duzeltilen ? t('CariHareket.DuzeltBaslik', turAdi, duzeltilen.docNum) : turAdi

  const hesapSorgusu = useQuery({ queryKey: qk.hesaplar(), queryFn: hareketHesaplari, enabled: !dekont })
  // Tahsilat TL yazılır. Düzeltmede belgenin kendi hesabı pasif olsa da listededir (sessizce başka hesaba geçmez).
  const hesaplar = (hesapSorgusu.data ?? []).filter(h => (h.aktif || h.uid === duzeltilen?.payAccountUid) && h.tip === tip && tlHesabiMi(h))

  const [hesapUid, setHesapUid] = useState<string | null>(duzeltilen?.payAccountUid || null)
  const [tutar, setTutar] = useState<string | null>(() => (duzeltilen ? Para.oku(duzeltilen.amount).metin() : null))
  const [tarih, setTarih] = useState<string | null>(() => (duzeltilen ? belgeTarihi(duzeltilen.issueDate) : null) ?? bugunYerel())
  const [aciklama, setAciklama] = useState(duzeltilen?.description ?? '')
  const tutarRef = useRef(tutar)
  const kayit = useRef<{ uid: string; belgeNo: string } | null>(null)

  // Yeni kayıtta ilk hesap seçilir; düzeltmede belgenin hesabı listede değilse seçim boş kalır.
  const seciliHesap = hesaplar.find(h => h.uid === hesapUid) ?? (duzeltilen ? null : (hesaplar[0] ?? null))

  useEffect(() => {
    const z = setTimeout(() => document.getElementById(tarihId)?.focus(), 0)
    return () => clearTimeout(z)
  }, [tarihId])

  const girdi = (): CariHareketGirdisi => ({
    musteriUid: musteri.uid,
    evrakTuru,
    hesapUid: seciliHesap?.uid ?? '',
    tutar: tutarRef.current ? Para.oku(tutarRef.current) : null,
    aciklama: aciklama.trim(),
    tarih,
  })

  /** Hareketi sunucuya tek sefer yazar. */
  const kayitYaz = async (): Promise<boolean> => {
    if (kayit.current) return true
    const g = girdi()
    const bugun = bugunYerel()
    const tamam = await is.tekYazim(async () => {
      if (duzeltilen) {
        const no = await cariHareketGuncelle(odemeGuncelleme(duzeltilen, g, bugun), evrakTuru)
        kayit.current = { uid: duzeltilen.uid, belgeNo: no || duzeltilen.docNum }
        return
      }
      const s = await cariHareketKaydet(g, bugun)
      kayit.current = { uid: s.uid, belgeNo: s.belgeNo }
    })
    if (tamam) await Promise.all([qc.invalidateQueries({ queryKey: qk.kok }), qc.invalidateQueries({ queryKey: ['ao-hesaplar'] })])
    return tamam
  }

  const kaydet = async () => {
    if (await kayitYaz()) kapat(kayit.current!.belgeNo)
  }

  const yazdir = async () => {
    if (!kayit.current) {
      if (!(await sor(t('CariHareket.Yazdir'), t('CariHareket.KaydetVeYazdirSoru'), 'bilgi'))) return
      if (!(await kayitYaz())) return
    }
    const k = kayit.current!
    if (await makbuz.bas(k.uid, evrakTuru)) kapat(k.belgeNo)
  }

  const vazgec = () => kapat(kayit.current?.belgeNo ?? null)

  const tutarTusu = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    e.stopPropagation()
    void kaydet()
  }

  const renk = tahsilat ? 'var(--tb-success)' : 'var(--tb-danger)'
  const zemin = tahsilat ? 'var(--tb-success-subtle)' : 'var(--tb-danger-subtle)'

  return (
    <>
      <ArkaOfisPenceresi baslik={baslik} kapat={vazgec} is={is} genislik={600} yukseklik={440} dugmeler={{}} altSerit={false}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 12, alignItems: 'center', marginBottom: 2 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: zemin, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Simge ad={cariHareketSimgesi(evrakTuru)} boyut={20} style={{ color: renk }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 600 }}>{baslik}</div>
              <div style={{ fontSize: 13, opacity: 0.7, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{musteri.ad}</div>
            </div>
          </div>

          {dekont ? (
            <div style={{ padding: '10px 12px', borderRadius: 8, background: 'var(--color-kasa-yuzey-hafif)', fontSize: 13, opacity: 0.8 }}>
              {t(evrakTuru === BORC_DEKONTU ? 'CariHareket.DekontBorcNotu' : 'CariHareket.DekontAlacakNotu')}
            </div>
          ) : (
            <FormAlani etiket={t(tip === 'kasa' ? 'CariHareket.Kasa' : 'CariHareket.Banka')} zorunlu alan="hesap">
              <KasaSecim
                olcu="form"
                secenekler={hesaplar.map(h => ({ deger: h.uid, etiket: h.ad }))}
                deger={seciliHesap?.uid ?? null}
                degisti={setHesapUid}
                aria-label={t(tip === 'kasa' ? 'CariHareket.Kasa' : 'CariHareket.Banka')}
              />
            </FormAlani>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 16 }}>
            <FormAlani etiket={t('CariHareket.Tutar')} zorunlu alan="tutar">
              <KasaAlan
                olcu="form"
                aria-label={t('CariHareket.Tutar')}
                para={{
                  deger: tutar,
                  hane: 2,
                  degerDegisti: d => {
                    tutarRef.current = d
                    setTutar(d)
                  },
                }}
                onKeyDown={tutarTusu}
              />
            </FormAlani>
            <FormAlani etiket={t('CariHareket.Tarih')} alan="tarih">
              <TarihKutusu id={tarihId} deger={tarih} degisti={setTarih} aria-label={t('CariHareket.Tarih')} />
            </FormAlani>
          </div>

          <FormAlani etiket={t('CariHareket.Aciklama')} alan="aciklama">
            <KasaAlan olcu="form" value={aciklama} placeholder={t('CariHareket.AciklamaIpucu')} aria-label={t('CariHareket.Aciklama')} onChange={e => setAciklama(e.target.value)} />
          </FormAlani>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', marginTop: 8 }}>
            <div>
              <EylemDugmesi simge={KasaSimgeleri.Yazici} metin={t('CariHareket.Yazdir')} style={FORM_DUGMESI} onClick={() => void yazdir()} />
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('CariHareket.Vazgec')} style={FORM_DUGMESI} onClick={vazgec} />
              <EylemDugmesi tur="onay" simge="ContentSaveOutline" metin={t('CariHareket.Kaydet')} style={FORM_DUGMESI} disabled={is.yaziyor} onClick={() => void kaydet()} />
            </div>
          </div>
        </div>
      </ArkaOfisPenceresi>
      {makbuz.ogesi}
    </>
  )
}
