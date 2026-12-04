// KASA / BANKA DETAYI (Hızlı Satış `HesapDetayPaneli`): Kasalar/Bankalar penceresinin İÇİNDE açılır.
//
// - Başlık (`HesapDetayBasligi`, pencerenin başlık şeridine çıkar): 44'lük rozet + hesap adı (20) + Aktif/Pasif +
//   eş aralıklı kod. Düzenle ve Listeye Dön düğmelerini liste penceresi koyar.
// - Bilgi şeridi (tek satır): kasada Kasa Kodu · Kasa Adı · Grup · Giriş Toplam · Çıkış Toplam · Açıklama; bankada
//   Banka Kodu · Hesap Adı · Grup · Hesap No · IBAN · Giriş/Çıkış Toplam · Açıklama; en sağda ince çizgiyle ayrılmış
//   30'luk Bakiye. Toplamlar ve bakiye SUNUCUNUN dönem toplamıdır (G41); para başına ayrı satır (G27); okunmadan "—".
// - "Kasa/Hesap Hareketleri" + sayı rozeti; defter ızgarası (Tarih · İşlem Türü · Evrak No · Ünvanı · Açıklama ·
//   Giriş · Çıkış · Bakiye · çöp), araç çubuğunda tarih aralığı (Bu Yıl), Listele ve "Devir · Kapanış" özetleri.
//   Satıra dokunmak belgeyi açar (ortak `useHareketSatiriAc`), çöp kutusu onaylı siler; devir satırı bir şey yapmaz.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { EylemDugmesi, KasaSimgeleri, Simge, sor } from '@/bilesen'
import { defterToplamOzeti, defterTutari, devirMi, hareketSayisi, islemTuruAdi, silinebilir, type DefterToplami } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import type { HesapTuru } from '@/govde/arka-ofis/hesaplar/hesap-karti'
import { bugunYerel, onAyar } from '@/govde/arka-ofis/ortak/tarih-araligi'
import { tarih as tarihMetni } from '@/govde/ortak/bicim'
import { TarihAraligiKutusu, WebIzgara, hataBandi, useHareketSatiriAc, type ArkaOfisIsi, type TarihAraligi, type WebIzgaraSutunu } from '@/kabuk/arka-ofis/ortak'
import { t } from '@/metin'
import type { EkstreSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import { hareketBelgesiSil, hesapDefteri, qk, type HesapListeSatiri } from '@/tel/api/arka-ofis/hesaplar/hesaplar'

const MONO: CSSProperties = { fontFamily: 'var(--font-mono)' }
const SOLUK: CSSProperties = { fontWeight: 500, color: 'var(--tb-text-secondary)' }

/** Detayın başlık bilgisi: rozet, ad, durum çipi ve kod. */
export function HesapDetayBasligi({ satir, tur }: { satir: HesapListeSatiri; tur: HesapTuru }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
      <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--tb-accent-subtle)', display: 'grid', placeItems: 'center', flex: 'none' }}>
        <Simge ad={tur === 'kasa' ? KasaSimgeleri.Kasalar : KasaSimgeleri.KrediKarti} boyut={22} style={{ color: 'var(--tb-accent)' }} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span data-detay-ad="" style={{ fontSize: 20, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {satir.ad}
          </span>
          <span
            style={{
              borderRadius: 6,
              padding: '3px 8px',
              fontSize: 12,
              fontWeight: 600,
              background: satir.aktif ? 'var(--tb-accent-subtle)' : 'var(--tb-surface-sunken)',
              color: satir.aktif ? 'var(--tb-accent)' : 'var(--tb-text-secondary)',
            }}
          >
            {t(satir.aktif ? 'Hesaplar.Aktif' : 'Hesaplar.Pasif')}
          </span>
        </div>
        <div style={{ ...MONO, fontSize: 13, color: 'var(--tb-text-secondary)' }}>{satir.kod.length > 0 ? satir.kod : '—'}</div>
      </div>
    </div>
  )
}

function BilgiAlani({ etiket, deger, mono, genis }: { etiket: string; deger: string; mono?: boolean; genis?: boolean }) {
  const bos = deger.trim().length === 0
  return (
    <div style={{ marginRight: 22, minWidth: 0, maxWidth: mono || genis ? undefined : 260, flex: genis ? '1 1 auto' : 'none' }}>
      <div style={{ ...SOLUK, fontSize: 12 }}>{etiket}</div>
      <div
        title={bos ? undefined : deger}
        style={{
          fontSize: 16,
          marginTop: 2,
          whiteSpace: 'pre',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          color: bos ? 'var(--tb-text-secondary)' : undefined,
          ...(mono ? MONO : {}),
        }}
      >
        {bos ? '—' : deger}
      </div>
    </div>
  )
}

export interface HesapDetayPaneliOzellikleri {
  satir: HesapListeSatiri
  tur: HesapTuru
  is: ArkaOfisIsi
  /** Bir belge düzeltildi ya da silindi (listeye dönünce bakiye tazelenir). */
  degisti: () => void
}

export function HesapDetayPaneli({ satir, tur, is, degisti }: HesapDetayPaneliOzellikleri) {
  const kasa = tur === 'kasa'
  const sorgu = useQueryClient()
  const [aralik, setAralik] = useState<TarihAraligi>(() => onAyar('buYil', bugunYerel()))
  const [secili, setSecili] = useState<string | null>(null)
  const seciliSatir = useRef<EkstreSatiri | null>(null)
  const acici = useHareketSatiriAc(is)
  const bugun = bugunYerel()
  const bas = aralik.baslangic ?? `${bugun.slice(0, 4)}-01-01`
  const bit = aralik.bitis ?? bugun

  const defter = useQuery({ queryKey: qk.defter(satir.uid, bas, bit), queryFn: () => hesapDefteri(satir.uid, bas, bit), retry: false })
  const { bantGoster } = is
  useEffect(() => {
    if (defter.error) bantGoster(hataBandi(defter.error).mesaj, 'hata')
  }, [defter.error, bantGoster])

  const toplamlar: DefterToplami[] = defter.data?.toplamlar ?? []
  const satirlar = defter.data?.satirlar ?? []
  const coklu = toplamlar.length > 1
  const tutarlar = (sec: (x: DefterToplami) => DefterToplami['borc']) =>
    toplamlar.map(x => defterTutari(sec(x), x.kucukBirim, coklu ? x.dovizKodu : '')).join('\n')

  const alanlar: Array<{ etiket: string; deger: string; mono?: boolean; genis?: boolean }> = [
    { etiket: t(kasa ? 'Hesaplar.Sutun.KasaKodu' : 'Hesaplar.Sutun.BankaKodu'), deger: satir.kod, mono: true },
    { etiket: t(kasa ? 'Hesaplar.Sutun.KasaAdi' : 'Hesaplar.Sutun.HesapAdi'), deger: satir.ad },
    { etiket: t('CariHesap.Alan.Grup'), deger: satir.grup },
    ...(kasa
      ? []
      : [
          { etiket: t('CariHesap.Alan.HesapNo'), deger: satir.hesapNo, mono: true },
          { etiket: t('CariHesap.Sutun.Iban'), deger: satir.iban, mono: true },
        ]),
    { etiket: t('CariHesap.Alan.GirisToplam'), deger: tutarlar(x => x.borc), mono: true },
    { etiket: t('CariHesap.Alan.CikisToplam'), deger: tutarlar(x => x.alacak), mono: true },
    { etiket: t('Hesaplar.Sutun.Aciklama'), deger: satir.aciklama, genis: true },
  ]
  const bakiyeler: Array<{ tutar: DefterToplami['kapanis'] | null; metin: string }> =
    toplamlar.length === 0
      ? [{ tutar: null, metin: '—' }]
      : toplamlar.map(x => ({ tutar: x.kapanis, metin: defterTutari(x.kapanis, x.kucukBirim, coklu ? x.dovizKodu : satir.doviz) }))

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

  const kimlik = (s: EkstreSatiri) => (s.movementUid.length > 0 ? s.movementUid : `${s.transUid}|${s.belgeNo}|${s.tarih ?? ''}`)

  const sutunlar: WebIzgaraSutunu<EkstreSatiri>[] = [
    { kimlik: 'tarih', baslik: t('Ekstre.Tarih'), deger: s => tarihMetni(s.tarih), metin: s => tarihMetni(s.tarih), genislik: 110 },
    { kimlik: 'islemTuru', baslik: t('CariHesap.Sutun.IslemTuru'), deger: s => islemTuruAdi(s.tur), metin: s => islemTuruAdi(s.tur), genislik: 180 },
    { kimlik: 'evrakNo', baslik: t('CariHesap.Sutun.EvrakNo'), deger: s => s.belgeNo, metin: s => s.belgeNo, genislik: 120 },
    { kimlik: 'unvani', baslik: t('CariHesap.Sutun.Unvani'), deger: s => s.unvan, metin: s => s.unvan, genislik: 220 },
    { kimlik: 'aciklama', baslik: t('Ekstre.Aciklama'), deger: s => s.hamAciklama ?? s.aciklama, metin: s => s.hamAciklama ?? s.aciklama, genislik: 260 },
    {
      kimlik: 'giris',
      baslik: t('CariHesap.Sutun.Giris'),
      para: true,
      genislik: 130,
      deger: s => defterTutari(s.borc, s.kucukBirim, s.paraKodu, true),
      metin: s => defterTutari(s.borc, s.kucukBirim, s.paraKodu, true),
    },
    {
      kimlik: 'cikis',
      baslik: t('CariHesap.Sutun.Cikis'),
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
      <div
        data-bilgi-seridi=""
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          borderRadius: 12,
          border: '1px solid var(--tb-border)',
          background: 'var(--tb-surface-raised)',
          padding: '14px 20px',
          marginBottom: 12,
          flex: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
          {alanlar.map(a => (
            <BilgiAlani key={a.etiket} {...a} />
          ))}
        </div>
        <div style={{ borderLeft: '1px solid var(--tb-border)', paddingLeft: 24, marginLeft: 8, display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'center' }}>
          {bakiyeler.map((b, i) => (
            <div key={i} style={{ textAlign: 'right' }}>
              <div style={{ ...SOLUK, fontSize: 13 }}>{t('CariHesap.Bakiye')}</div>
              <div data-bakiye="" style={{ fontSize: 30, fontWeight: 800, color: b.tutar?.negatifMi() ? 'var(--tb-danger)' : 'var(--tb-text-primary)' }}>
                {b.metin}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flex: 'none' }}>
        <span style={{ fontSize: 16, fontWeight: 600 }}>{t(kasa ? 'CariHesap.KasaHareketleri' : 'CariHesap.HesapHareketleri')}</span>
        <span data-hareket-sayisi="" style={{ borderRadius: 4, padding: '1px 6px', background: 'var(--tb-surface-sunken)', color: 'var(--tb-text-secondary)', fontSize: 12, fontWeight: 500 }}>
          {(defter.data ? hareketSayisi(defter.data) : 0).toLocaleString('tr-TR')}
        </span>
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
          dosyaAdi={kasa ? 'kasa-hareketleri' : 'banka-hareketleri'}
          aria-label={t(kasa ? 'CariHesap.KasaHareketleri' : 'CariHesap.HesapHareketleri')}
          secimEylemleri={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TarihAraligiKutusu deger={aralik} degisti={setAralik} buyuk style={{ width: 280 }} yerTutucu={t('TarihAraligi.Aralik')} />
              <EylemDugmesi simge={KasaSimgeleri.Ara} metin={t('Hesaplar.Listele')} tur="secili" onClick={() => void defter.refetch()} />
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
      {acici.ogesi}
    </div>
  )
}
