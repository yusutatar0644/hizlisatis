// MÜŞTERİ DETAYI (Hızlı Satış `MusteriDetayPaneli`): Müşteriler penceresinin İÇİNDE açılır.
//
// - Başlık (`MusteriDetayBasligi`, pencerenin başlık şeridine çıkar): 44'lük rozet + ünvan (20) + Aktif/Pasif + eş
//   aralıklı kod. Düzenle ve Listeye Dön düğmelerini liste penceresi koyar.
// - "Genel Bilgiler" kartı (20,14 dolgu, alt boşluk 12): dört sütunlu alanlar (etiket 12 ikincil, değer 16; boşsa "—"),
//   sağ üstte Bakiye (20 kalın, negatifse kırmızı). Liste satırıyla açılır, tam kart gelince tazelenir.
// - Hareketler (cari ekstre): Tarih · İşlem Türü · Evrak No · Açıklama · Borç · Alacak · Bakiye · Kapama · çöp;
//   araç çubuğunda tarih aralığı (Bu Yıl), mavi Listele ve "Devir · Kapanış" özetleri. Defter ve toplamlar
//   SUNUCUNUNDUR (G41). Dövizli caride yerel kapama bilgisi ızgaranın altında yazılır.
// - Tek dokunuş: satır belgesini açar (ortak `useHareketSatiriAc`); çöp kutusu onaylı siler; Kapama hücresi manuel
//   beklemeyi kaldırır (`ledger.write`); devir satırı bir şey yapmaz.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { EylemDugmesi, KasaSimgeleri, Simge, sor } from '@/bilesen'
import { defterToplamOzeti, defterTutari, devirMi, silinebilir } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import { islemTuruAdi } from '@/govde/arka-ofis/hareket-duzeltme/islem-turu-adlari'
import { bugunYerel, onAyar } from '@/govde/arka-ofis/ortak/tarih-araligi'
import { paraMetni, tarih as tarihMetni } from '@/govde/ortak/bicim'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import type { EkstreSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import { cariDefteriGetir } from '@/tel/api/arka-ofis/musteriler/defter'
import { hareketBelgesiSil, otomatigeAl } from '@/tel/api/arka-ofis/musteriler/hareket'
import { bakiyeMetni, cariDetayBilgisi, detayBilgisiSatirdan, musteriGetir, type MusteriListeSatiri } from '@/tel/api/arka-ofis/musteriler/liste'
import { qk } from '@/tel/api/arka-ofis/musteriler/qk'
import { hataBandi, type ArkaOfisIsi } from '../ortak/is-durumu'
import { useHareketSatiriAc } from '../ortak/hareket-satiri-ac'
import { TarihAraligiKutusu, type TarihAraligi } from '../ortak/TarihAraligiKutusu'
import { WebIzgara, type WebIzgaraSutunu } from '../ortak/WebIzgara'

const MONO: CSSProperties = { fontFamily: 'var(--font-mono)' }
const SOLUK: CSSProperties = { fontWeight: 500, color: 'var(--tb-text-secondary)' }
/** Ledger yazma yetkisi (manuel kapamayı otomatiğe alma). */
const KAPAMA_YETKISI = 'ledger.write'

/** Detayın başlık bilgisi: rozet, ünvan, durum çipi ve kod. */
export function MusteriDetayBasligi({ satir }: { satir: MusteriListeSatiri }) {
  const sorgu = useQuery({ queryKey: qk.kart(satir.uid), queryFn: () => musteriGetir(satir.uid), retry: false })
  const b = sorgu.data ? cariDetayBilgisi(sorgu.data) : detayBilgisiSatirdan(satir)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
      <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--tb-accent-subtle)', display: 'grid', placeItems: 'center', flex: 'none' }}>
        <Simge ad={KasaSimgeleri.Kullanici} boyut={22} style={{ color: 'var(--tb-accent)' }} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span data-detay-ad="" style={{ fontSize: 20, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {b.unvan.length > 0 ? b.unvan : satir.unvan}
          </span>
          <span
            style={{
              borderRadius: 6,
              padding: '3px 8px',
              fontSize: 12,
              fontWeight: 600,
              background: b.aktif ? 'var(--tb-accent-subtle)' : 'var(--tb-surface-sunken)',
              color: b.aktif ? 'var(--tb-accent)' : 'var(--tb-text-secondary)',
            }}
          >
            {t(b.aktif ? 'Hesaplar.Aktif' : 'Hesaplar.Pasif')}
          </span>
        </div>
        <div style={{ ...MONO, fontSize: 13, color: 'var(--tb-text-secondary)' }}>{b.kod.length > 0 ? b.kod : '—'}</div>
      </div>
    </div>
  )
}

function Alan({ etiket, deger, mono }: { etiket: string; deger: string; mono?: boolean }) {
  const bos = deger.trim().length === 0
  return (
    <div data-genel-alan="" style={{ margin: '0 24px 10px 0', minWidth: 0 }}>
      <div style={{ ...SOLUK, fontSize: 12 }}>{etiket}</div>
      <div
        title={bos ? '—' : deger}
        style={{ fontSize: 16, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: bos ? 'var(--tb-text-secondary)' : undefined, ...(mono ? MONO : {}) }}
      >
        {bos ? '—' : deger}
      </div>
    </div>
  )
}

export interface MusteriDetayPaneliOzellikleri {
  satir: MusteriListeSatiri
  is: ArkaOfisIsi
  /** Bir belge düzeltildi, silindi ya da kapama değişti (listeye dönünce liste tazelenir). */
  degisti: () => void
}

export function MusteriDetayPaneli({ satir, is, degisti }: MusteriDetayPaneliOzellikleri) {
  const sorgu = useQueryClient()
  const oturum = useOturum()
  const kapamaYetkisi = oturum.yetkili(KAPAMA_YETKISI)
  const [aralik, setAralik] = useState<TarihAraligi>(() => onAyar('buYil', bugunYerel()))
  const [secili, setSecili] = useState<string | null>(null)
  const seciliSatir = useRef<EkstreSatiri | null>(null)
  const acici = useHareketSatiriAc(is)
  const bugun = bugunYerel()
  const bas = aralik.baslangic ?? `${bugun.slice(0, 4)}-01-01`
  const bit = aralik.bitis ?? bugun

  const kart = useQuery({ queryKey: qk.kart(satir.uid), queryFn: () => musteriGetir(satir.uid), retry: false })
  const defter = useQuery({ queryKey: qk.defter(satir.uid, bas, bit), queryFn: () => cariDefteriGetir(satir.uid, bas, bit), retry: false })
  const { bantGoster } = is
  useEffect(() => {
    const e = kart.error ?? defter.error
    if (e) bantGoster(hataBandi(e).mesaj, 'hata')
  }, [kart.error, defter.error, bantGoster])

  const b = useMemo(() => (kart.data ? cariDetayBilgisi(kart.data) : detayBilgisiSatirdan(satir)), [kart.data, satir])
  const toplamlar = defter.data?.toplamlar ?? []
  const satirlar = defter.data?.satirlar ?? []
  const yerel = defter.data && defter.data.paraKodu !== 1 ? defter.data.yerelKapama : null

  const alanlar: Array<{ etiket: string; deger: string; mono?: boolean }> = [
    { etiket: t('CariHesap.Alan.Kod'), deger: b.kod, mono: true },
    { etiket: t('CariHesap.Sutun.Unvan'), deger: b.unvan },
    { etiket: t('CariHesap.Alan.FirmaAdi'), deger: b.firmaAdi },
    { etiket: t('CariHesap.Alan.Yetkili'), deger: b.yetkili },
    { etiket: t('CariHesap.Sutun.VergiNo'), deger: b.vergiNo, mono: true },
    { etiket: t('CariHesap.Alan.VergiDairesi'), deger: b.vergiDairesi },
    { etiket: t('Musteri.Telefon'), deger: b.telefon, mono: true },
    { etiket: t('Musteri.CepTel'), deger: b.cepTel, mono: true },
    { etiket: t('Musteri.Email'), deger: b.email },
    { etiket: t('CariHesap.Alan.Grup'), deger: b.grup },
    { etiket: t('CariHesap.Sutun.Bolge'), deger: b.bolge },
    { etiket: t('CariHesap.Sutun.Sehir'), deger: b.sehir },
    { etiket: t('CariHesap.Alan.Adres'), deger: b.adres },
  ]

  const tazele = async () => {
    degisti()
    await sorgu.invalidateQueries({ queryKey: qk.kok })
  }

  const ac = async (s: EkstreSatiri | null) => {
    if (!s || devirMi(s) || s.transUid.length === 0) return
    if ((await acici.ac(s)) !== null) await tazele()
  }

  const sil = async (s: EkstreSatiri) => {
    if (!silinebilir(s)) return
    if (!(await sor(t('Ekstre.BelgeSil'), t('Ekstre.BelgeSil.Soru', s.belgeNo)))) return
    if (await is.tekYazim(() => hareketBelgesiSil(s), t('Ekstre.BelgeSilindi', s.belgeNo))) await tazele()
  }

  const otomatik = async (s: EkstreSatiri) => {
    if (!kapamaYetkisi || !s.manuelKapamaBekliyor || s.movementUid.length === 0) return
    if (await is.tekYazim(() => otomatigeAl(s.movementUid))) await tazele()
  }

  const kimlik = (s: EkstreSatiri) => (s.movementUid.length > 0 ? s.movementUid : `${s.transUid}|${s.belgeNo}|${s.tarih ?? ''}`)

  const sutunlar: WebIzgaraSutunu<EkstreSatiri>[] = [
    { kimlik: 'tarih', baslik: t('Ekstre.Tarih'), deger: s => tarihMetni(s.tarih), metin: s => tarihMetni(s.tarih), genislik: 110 },
    { kimlik: 'islemTuru', baslik: t('CariHesap.Sutun.IslemTuru'), deger: s => islemTuruAdi(s.tur), metin: s => islemTuruAdi(s.tur), genislik: 180 },
    { kimlik: 'evrakNo', baslik: t('CariHesap.Sutun.EvrakNo'), deger: s => s.belgeNo, metin: s => s.belgeNo, genislik: 120 },
    { kimlik: 'aciklama', baslik: t('Ekstre.Aciklama'), deger: s => s.hamAciklama ?? s.aciklama, metin: s => s.hamAciklama ?? s.aciklama, genislik: 260 },
    {
      kimlik: 'borc',
      baslik: t('Ekstre.Borc'),
      para: true,
      genislik: 130,
      deger: s => defterTutari(s.borc, s.kucukBirim, s.paraKodu, true),
      metin: s => defterTutari(s.borc, s.kucukBirim, s.paraKodu, true),
    },
    {
      kimlik: 'alacak',
      baslik: t('Ekstre.Alacak'),
      para: true,
      genislik: 130,
      deger: s => defterTutari(s.alacak, s.kucukBirim, s.paraKodu, true),
      metin: s => defterTutari(s.alacak, s.kucukBirim, s.paraKodu, true),
    },
    {
      kimlik: 'bakiye',
      baslik: t('Ekstre.Bakiye'),
      para: true,
      genislik: 140,
      deger: s => <span style={{ color: s.bakiye.negatifMi() ? 'var(--tb-danger)' : undefined }}>{defterTutari(s.bakiye, s.kucukBirim, s.paraKodu)}</span>,
      metin: s => defterTutari(s.bakiye, s.kucukBirim, s.paraKodu),
    },
    {
      kimlik: 'kapama',
      baslik: t('CariHesap.Sutun.Kapama'),
      genislik: 170,
      metin: s => (s.manuelKapamaBekliyor ? t('Ekstre.OtomatikKapama') : ''),
      deger: s =>
        s.manuelKapamaBekliyor ? (
          <button
            type="button"
            className="tb-dugme"
            data-kapama=""
            disabled={!kapamaYetkisi}
            onClick={e => {
              e.stopPropagation()
              void otomatik(s)
            }}
            style={{
              width: '100%',
              padding: '2px 8px',
              borderRadius: 4,
              fontWeight: 600,
              background: kapamaYetkisi ? 'var(--tb-accent-subtle)' : 'var(--tb-surface-sunken)',
              color: kapamaYetkisi ? 'var(--tb-accent)' : 'var(--tb-text-secondary)',
            }}
          >
            {t('Ekstre.OtomatikKapama')}
          </button>
        ) : null,
    },
    {
      kimlik: 'sil',
      baslik: '',
      genislik: 44,
      boyutlanir: false,
      hiza: 'orta',
      deger: s =>
        silinebilir(s) ? (
          <button
            type="button"
            className="tb-dugme"
            data-tur="sade"
            data-sil=""
            aria-label={t('Ekstre.BelgeSil')}
            title={t('Ekstre.BelgeSil')}
            onClick={e => {
              e.stopPropagation()
              void sil(s)
            }}
            style={{ width: 32, height: 28, display: 'grid', placeItems: 'center', color: 'var(--tb-danger)', padding: 0 }}
          >
            <Simge ad={KasaSimgeleri.Cop} boyut={16} />
          </button>
        ) : null,
    },
  ]

  // Tek dokunuş belgeyi açar (C# RowClicked): satırın işaretçi ile seçimi tıklamadan önce yazılır.
  const satirTiklandi = (e: MouseEvent<HTMLDivElement>) => {
    const hedef = e.target as HTMLElement
    if (!hedef.closest('[role="row"].izgara-satir') || hedef.closest('button, input')) return
    void ac(seciliSatir.current)
  }

  const yerelMetni = (p: Parameters<typeof paraMetni>[0]) => paraMetni(p.yuvarla(2), 2)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
      <div
        data-genel-bilgiler=""
        style={{ borderRadius: 12, border: '1px solid var(--tb-border)', background: 'var(--tb-surface-raised)', padding: '14px 20px', marginBottom: 12, flex: 'none' }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'start', marginBottom: 16 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{t('CariHesap.GenelBilgiler')}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ ...SOLUK, fontSize: 13 }}>{t('CariHesap.Bakiye')}</span>
            <span data-bakiye="" style={{ fontSize: 20, fontWeight: 700, color: b.bakiye?.negatifMi() ? 'var(--tb-danger)' : 'var(--tb-text-primary)' }}>
              {bakiyeMetni(b.bakiye, b.doviz)}
            </span>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          {alanlar.map(a => (
            <Alan key={a.etiket} {...a} />
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', flex: '1 1 auto', minHeight: 0 }} onClick={satirTiklandi}>
        <WebIzgara
          veri={satirlar}
          sutunlar={sutunlar}
          satirKimligi={kimlik}
          secili={secili}
          seciliDegisti={(k, s) => {
            seciliSatir.current = s
            setSecili(k)
          }}
          etkinlestir={s => void ac(s)}
          secimli={false}
          dosyaAdi="cari-hareketler"
          aria-label={t('CariHesap.GenelBilgiler')}
          secimEylemleri={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TarihAraligiKutusu deger={aralik} degisti={setAralik} buyuk style={{ width: 280 }} yerTutucu={t('TarihAraligi.Aralik')} />
              <EylemDugmesi simge={KasaSimgeleri.Ara} metin={t('Musteriler.Listele')} tur="secili" onClick={() => void defter.refetch()} />
              <div data-toplamlar="" style={{ display: 'flex', flexDirection: 'column', margin: '0 8px' }}>
                {toplamlar.map(x => (
                  <span key={x.paraKodu} style={{ ...SOLUK, fontSize: 12 }}>
                    {defterToplamOzeti(x, t('Rapor.Devir'), t('Rapor.Kapanis'))}
                  </span>
                ))}
              </div>
            </div>
          }
        />
      </div>
      {yerel && (
        <div data-yerel-kapama="" style={{ flex: 'none', fontSize: 12, margin: '8px 12px', color: 'var(--tb-text-secondary)' }}>
          {t('Ekstre.YerelKapamaBilgisi', yerelMetni(yerel.yerelFark), yerelMetni(yerel.acikYerelBorc), yerelMetni(yerel.acikYerelAlacak))}
        </div>
      )}
      {acici.ogesi}
    </div>
  )
}
