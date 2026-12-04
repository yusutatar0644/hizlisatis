// GÜNLÜK KASA RAPORU (Hızlı Satış `GunlukKasaRaporuDialog`): bir kullanıcının bir günü. Üstte ‹ tarih ›
// Bugün Dün ve kasiyer; solda ödeme yöntemi, kart mutabakatı, ciro ve açık uçlar kutuları; sağda hesap
// detayı / işlem türü dökümü / fişler sekmeleri; altta dışa aktarım, fiş, PDF, Kaydet ve Kapat.
// Metrik tanımları sunucudadır (G41); pencere aldığını gösterir. Çıktı ve arşiv kaydı ekrandaki ANLIK
// hâldir (gövde `anlikKur`); tutanak değildir, defteri etkilemez. Kasa raporu arşivi bu programda yoktur (Y10).
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import {
  Diyalog,
  EylemDugmesi,
  Izgara,
  IzgaraKarti,
  KasaAlan,
  KasaSecim,
  MesgulKatmani,
  SekmeSeridi,
  Simge,
  TarihKutusu,
  type IzgaraSutunu,
  type SimgeAdi,
} from '@/bilesen'
import { t, type MetinAnahtari } from '@/metin'
import { Para } from '@/govde/ortak/para'
import { paraMetni } from '@/govde/fis/fis-verisi'
import { disaAktarimDosyasi } from '@/govde/arka-ofis/ortak/disa-aktar'
import { bugunYerel, gunEkle } from '@/govde/arka-ofis/ortak/tarih-araligi'
import {
  adetMetni,
  anlikKur,
  ciktiKaynagiGetir,
  disaAktarimDosyaAdi,
  disaAktarimTablosu,
  dosyaAdi,
  fisTuruAdi,
  gunlukKasaHtml,
  gunlukKasaRulo,
  gunMetni,
  hesapTipiAdi,
  kartFarki,
  kasaRaporuKaydiKur,
  kasiyerSecenekleri,
  kullaniciAdi,
  saatMetni,
  tl,
  turBasligi,
  type GunlukKasaSekmesi,
} from '@/govde/arka-ofis/raporlar/gunluk-kasa'
import { basildiMi, sistemSecenegiVar, yazdirma } from '@/govde/yazdirma'
import { RpcHatasi } from '@/tel/api/connect'
import {
  aktifKullanicilariGetir,
  bosRapor,
  kasaRaporuJson,
  kasaRaporuKaydet,
  satisOzetiGetir,
  type SatisOzetiEvrak,
  type SatisOzetiFis,
  type SatisOzetiHesapDetay,
} from '@/tel/api/arka-ofis/raporlar/gunluk-kasa'
import { qk } from '@/tel/api/arka-ofis/raporlar/qk'
import { MesajBandi, dosyaKaydet, hataBandi, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { useOturum } from '@/kabuk/oturum/baglam'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'

const SEKMELER: readonly GunlukKasaSekmesi[] = ['hesapDetayi', 'islemTuru', 'fisler']
const YONETICI_ROLU = 1

export default function GunlukKasaRaporuPenceresi({ kapat }: PencereOzellikleri) {
  const oturum = useOturum()
  const ben = oturum.kullanici
  const benUid = ben?.uid ?? ''
  const benAdi = kullaniciAdi(ben?.adSoyad ?? '', ben?.kullaniciAdi ?? '')
  const is = useArkaOfisIsi()
  const { bantGoster } = is
  const qc = useQueryClient()

  const [gun, setGun] = useState(() => bugunYerel())
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [posMetni, setPosMetni] = useState('')
  const [aciklama, setAciklama] = useState('')
  const [sekme, setSekme] = useState(0)

  // Kullanıcı listesi yalnız yöneticiye açıktır; sunucunun reddi rapor hatası değildir — kendi adıyla sürer.
  const kasiyerSorgu = useQuery({
    queryKey: qk.kasiyerler(benUid),
    queryFn: async () => {
      if (ben?.rolTipi !== YONETICI_ROLU) return null
      try {
        return await aktifKullanicilariGetir()
      } catch (e) {
        if (e instanceof RpcHatasi) return null
        throw e
      }
    },
    staleTime: Infinity,
  })
  const secenekler = useMemo(() => kasiyerSecenekleri({ uid: benUid, ad: benAdi }, kasiyerSorgu.data ?? null), [benUid, benAdi, kasiyerSorgu.data])
  const kasiyerUid = seciliUid ?? benUid
  const kasiyerAdi = secenekler.find(k => k.uid === kasiyerUid)?.ad ?? (ben?.kullaniciAdi ?? '')

  // Rapor kasiyer seçenekleri kurulunca BİR KEZ yüklenir; gün ya da kasiyer değişince yeniden.
  const raporSorgu = useQuery({
    queryKey: qk.rapor(gun, kasiyerUid),
    queryFn: () => satisOzetiGetir(gun, kasiyerUid),
    enabled: !kasiyerSorgu.isPending && kasiyerUid.length > 0,
    placeholderData: onceki => onceki,
  })
  const bos = useMemo(() => bosRapor(), [])
  const rapor = raporSorgu.data ?? bos

  const hata = raporSorgu.error ?? kasiyerSorgu.error
  useEffect(() => {
    if (!hata) return
    const h = hataBandi(hata)
    bantGoster(h.mesaj, h.onem)
  }, [hata, bantGoster])

  const magazaUid = ben?.magazaUid ?? ''
  const kaynak = () => qc.fetchQuery({ queryKey: qk.magaza(magazaUid), queryFn: () => ciktiKaynagiGetir(magazaUid || undefined), staleTime: Infinity })
  const anlik = () => anlikKur(rapor, gun, kasiyerAdi, posMetni, aciklama, new Date())

  const mesgul = is.mesgul || raporSorgu.isFetching || kasiyerSorgu.isFetching
  const guvenliKapat = () => {
    if (!is.mesgul) kapat()
  }

  const disaAktar = (excel: boolean) =>
    is.calistir(async () => {
      const ad = disaAktarimDosyaAdi(gun)
      const d = disaAktarimDosyasi(disaAktarimTablosu(rapor, SEKMELER[sekme] ?? 'hesapDetayi'), excel)
      if (await dosyaKaydet(ad, d.veri, d.uzanti)) bantGoster(t('Rapor.Yazildi', `${ad}.${d.uzanti}`), 'basari')
    })

  // Anlık hâli rulo fişe basar (satış fişinin yazıcısı ve kâğıdı); doğrudan baskı durursa üç seçenekli soru sorulur.
  const fisYazdir = () =>
    is.calistir(async () => {
      const a = anlik()
      const k = await kaynak()
      const akis = await yazdirma().fisCiktisiBas(gunlukKasaRulo(a, k.magaza, k.genislikMm), k.genislikMm, t('Rapor.GunlukKasa'))
      if (basildiMi(akis)) bantGoster(t('Satis.FisBasildi'), 'bilgi')
      else if (akis.sistemHatasi) bantGoster(akis.sistemHatasi, 'hata')
      // Cihazda Fiş / Rulo yazıcısı yok: sonuç mesajsızdır, bant boş kalmasın diye neden açıkça söylenir.
      else if (akis.eslemeYok) bantGoster(t('FisTasarim.YaziciYok'), 'uyari')
      else if (!akis.sistemeGecildi && !sistemSecenegiVar(akis.son)) bantGoster(akis.son.mesaj, 'uyari')
    })

  // PDF'i seçilen yere kaydeder (e-posta ya da mesajla göndermek için).
  const pdfKaydet = () =>
    is.calistir(async () => {
      const a = anlik()
      const k = await kaynak()
      const ad = dosyaAdi(a)
      if (await yazdirma().pdfKaydet(ad, gunlukKasaHtml(a, k.magaza))) bantGoster(t('GunlukKasa.PdfYazildi', ad), 'basari')
    })

  // Raporun O ANKİ hâlini arşive yazar (web arşiv biçimi + aynı hâlin PDF kopyası); defteri etkilemez.
  const kaydet = () =>
    is.tekYazim(async () => {
      const a = anlik()
      const k = await kaynak()
      const pdf = await window.hizlipos.yazici.pdfUret(gunlukKasaHtml(a, k.magaza), JSON.stringify({ sayfa: 'A4' }))
      await kasaRaporuKaydet(kasaRaporuKaydiKur(kasiyerUid, gun, aciklama, posMetni, kasaRaporuJson(rapor), pdf))
      await qc.invalidateQueries({ queryKey: qk.kok })
    }, t('Rapor.Kaydedildi'))

  const fark = kartFarki(posMetni, rapor.kart)

  const detaySutunlari: IzgaraSutunu<SatisOzetiHesapDetay & { sira: number }>[] = [
    { kimlik: 'hesap', baslik: t('Rapor.Hesap'), deger: d => d.hesapAd, genislik: 180 },
    { kimlik: 'tip', baslik: turBasligi(), deger: d => hesapTipiAdi(d.tip), genislik: 70 },
    { kimlik: 'evrak', baslik: t('Rapor.EvrakTuru'), deger: d => d.evrakAd, genislik: 200 },
    { kimlik: 'adet', baslik: t('Rapor.BelgeAdedi'), deger: d => adetMetni(d.adet), genislik: 70, para: true },
    { kimlik: 'tutar', baslik: t('Satis.Toplam'), deger: d => paraMetni(d.tutar), genislik: 110, para: true },
  ]
  // İşlem türü dökümünün GENEL TOPLAMI YOKTUR: nakit satış hem satış hem tahsilat belgesi doğurur.
  const islemSutunlari: IzgaraSutunu<SatisOzetiEvrak & { sira: number }>[] = [
    { kimlik: 'evrak', baslik: t('Rapor.IslemTuru'), deger: e => e.ad, genislik: 300 },
    { kimlik: 'adet', baslik: t('Rapor.BelgeAdedi'), deger: e => adetMetni(e.adet), genislik: 90, para: true },
    { kimlik: 'tutar', baslik: t('Satis.Toplam'), deger: e => paraMetni(e.tutar), genislik: 130, para: true },
  ]
  const fisSutunlari: IzgaraSutunu<SatisOzetiFis & { sira: number }>[] = [
    { kimlik: 'zaman', baslik: t('GunlukKasa.Saat'), deger: f => saatMetni(f.zaman), genislik: 70 },
    { kimlik: 'belge', baslik: t('Ekstre.BelgeNo'), deger: f => f.belgeNo, genislik: 170 },
    {
      kimlik: 'tur',
      baslik: turBasligi(),
      deger: f => <span style={f.iade ? { color: 'var(--tb-danger)' } : undefined}>{fisTuruAdi(f.iade)}</span>,
      genislik: 70,
    },
    { kimlik: 'odeme', baslik: t('GunlukKasa.OdemeYontemi'), deger: f => f.odeme, genislik: 140 },
    { kimlik: 'tutar', baslik: t('Satis.Toplam'), deger: f => paraMetni(f.tutar), genislik: 110, para: true },
  ]
  const sirali = <T,>(l: readonly T[]) => l.map((x, sira) => ({ ...x, sira }))
  const kimlik = (s: { sira: number }) => String(s.sira)

  const sekmeler = [
    {
      baslik: t('Rapor.HesapDetayi'),
      icerik: (
        <IzgaraKarti
          style={{ flex: '1 1 auto' }}
          durum={
            <Toplamlar
              ogeler={[
                [t('Rapor.BelgeAdedi'), adetMetni(rapor.hesapDetaylari.reduce((s, d) => s + d.adet, 0))],
                [t('Satis.Toplam'), paraMetni(Para.topla(rapor.hesapDetaylari.map(d => d.tutar)))],
              ]}
            />
          }
        >
          <Izgara veri={sirali(rapor.hesapDetaylari)} sutunlar={detaySutunlari} satirKimligi={kimlik} secili={null} seciliDegisti={() => {}} yaziBoyu={14} />
        </IzgaraKarti>
      ),
    },
    {
      baslik: t('Rapor.IslemTuruDokumu'),
      icerik: (
        <IzgaraKarti style={{ flex: '1 1 auto' }}>
          <Izgara veri={sirali(rapor.islemTuruDokumu)} sutunlar={islemSutunlari} satirKimligi={kimlik} secili={null} seciliDegisti={() => {}} yaziBoyu={14} />
        </IzgaraKarti>
      ),
    },
    {
      baslik: t('Rapor.Fisler'),
      icerik: (
        <IzgaraKarti style={{ flex: '1 1 auto' }} durum={<Toplamlar ogeler={[[t('Satis.Toplam'), paraMetni(Para.topla(rapor.fisler.map(f => f.tutar)))]]} />}>
          <Izgara veri={sirali(rapor.fisler)} sutunlar={fisSutunlari} satirKimligi={kimlik} secili={null} seciliDegisti={() => {}} yaziBoyu={14} />
        </IzgaraKarti>
      ),
    },
  ]

  const satir: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8 }

  return (
    <Diyalog
      acik
      cerceve="pencere"
      olcu="kapla"
      baslik={t('Rapor.GunlukKasa')}
      aciklama={t('GunlukKasa.AltBaslik', gunMetni(gun), kasiyerAdi)}
      genislik={1360}
      yukseklik={840}
      enAzGenislik={1100}
      enAzYukseklik={640}
      dugmeler={{}}
      altSerit={false}
      vazgec={guvenliKapat}
      kaydir={false}
    >
      <div data-gunluk-kasa style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
        <MesajBandi bant={is.bant} kapat={is.bantKapat} style={{ marginBottom: 8 }} />

        {/* Üst çubuk: ‹ tarih › Bugün Dün … kişi simgesi + kasiyer */}
        <div style={{ ...satir, marginBottom: 16, flex: 'none' }}>
          <CubukDugmesi simge="ChevronLeft" ipucu={t('Rapor.OncekiGun')} data-gun-onceki onClick={() => setGun(g => gunEkle(g, -1))} />
          <div style={{ width: 200 }}>
            <TarihKutusu deger={gun} degisti={d => d && setGun(d)} aria-label={t('Ekstre.Tarih')} />
          </div>
          <CubukDugmesi simge="ChevronRight" ipucu={t('Rapor.SonrakiGun')} data-gun-sonraki onClick={() => setGun(g => gunEkle(g, 1))} />
          <CubukDugmesi metin={t('Rapor.Bugun')} data-bugun onClick={() => setGun(bugunYerel())} />
          <CubukDugmesi metin={t('Rapor.Dun')} data-dun onClick={() => setGun(gunEkle(bugunYerel(), -1))} />
          <div style={{ flex: '1 1 auto' }} />
          <Simge ad="AccountOutline" boyut={22} style={{ opacity: 0.7 }} />
          <div data-kasiyer style={{ minWidth: 240 }}>
            <KasaSecim
              olcu="form"
              ogeYaziBoyu={15}
              secenekler={secenekler.map(k => ({ deger: k.uid, etiket: k.ad, metin: k.ad }))}
              deger={kasiyerUid}
              degisti={u => setSeciliUid(u)}
              disabled={secenekler.length <= 1}
              style={{ fontSize: 15 }}
            />
          </div>
        </div>

        {/* Gövde: solda toplamlar (kayar), sağda detay sekmeleri */}
        <div style={{ display: 'grid', gridTemplateColumns: '540px 20px 1fr', flex: '1 1 auto', minHeight: 0 }}>
          <div style={{ overflowY: 'auto', overflowX: 'hidden', paddingRight: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <KartIzgarasi sutun={2}>
              <Kutu simge="CashMultiple" anahtar="Tahsilat.Nakit" deger={tl(rapor.nakit)} />
              <Kutu simge="CreditCardOutline" anahtar="GunlukKasa.KrediKarti" deger={tl(rapor.kart)} />
              <Kutu simge="Bank" anahtar="Rapor.Havale" deger={tl(rapor.havale)} />
              <Kutu simge="WalletOutline" anahtar="Rapor.Veresiye" deger={tl(rapor.veresiyeCiro)} />
            </KartIzgarasi>

            <Bolum anahtar="GunlukKasa.KartMutabakati" />
            <KartKutusu>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'auto auto 1fr auto auto', columnGap: 10, alignItems: 'center' }}>
                  <div style={satir}>
                    <SoluketiKet anahtar="GunlukKasa.Sistem" />
                    <span data-sistem-kart style={{ fontSize: 16, fontWeight: 700 }}>
                      {tl(rapor.kart)}
                    </span>
                  </div>
                  <SoluketiKet anahtar="Rapor.PosGunSonu" />
                  <KasaAlan
                    olcu="form"
                    data-pos-gun-sonu
                    ipucu="0,00"
                    value={posMetni}
                    onChange={e => setPosMetni(e.target.value)}
                    style={{ textAlign: 'right' }}
                  />
                  <SoluketiKet anahtar="GunlukKasa.Fark" />
                  <span
                    data-fark
                    style={{ fontSize: 16, fontWeight: 700, color: fark ? (fark.sifirMi() ? 'var(--tb-success)' : 'var(--tb-danger)') : undefined }}
                  >
                    {fark ? tl(fark) : '—'}
                  </span>
                </div>
                <KasaAlan olcu="form" data-aciklama ipucu={t('GunlukKasa.AciklamaIpucu')} value={aciklama} onChange={e => setAciklama(e.target.value)} />
              </div>
            </KartKutusu>
            <Not anahtar="GunlukKasa.PosNotu" />

            <Bolum anahtar="GunlukKasa.Ciro" />
            <KartIzgarasi sutun={2}>
              <Kutu simge="CashMultiple" anahtar="GunlukKasa.KapaliPesin" deger={tl(rapor.pesinCiro)} />
              <Kutu simge="WalletOutline" anahtar="GunlukKasa.AcikVeresiye" deger={tl(rapor.veresiyeCiro)} />
              <Kutu simge="Restore" anahtar="GunlukKasa.Iade" deger={tl(rapor.iadeler)} alt={t('GunlukKasa.IadeAdedi', adetMetni(rapor.iadeAdedi))} />
              <Kutu
                simge="ReceiptTextOutline"
                anahtar="Rapor.FisAdedi"
                deger={t('GunlukKasa.SatisAdedi', adetMetni(rapor.satisAdedi))}
                alt={t('GunlukKasa.Ortalama', tl(rapor.ortalamaFis))}
              />
            </KartIzgarasi>

            <Bolum anahtar="GunlukKasa.AcikUclar" />
            <KartIzgarasi sutun={3}>
              <Kutu simge="PauseCircleOutline" anahtar="Rapor.Askida" deger={tl(rapor.askidaTutar)} alt={t('GunlukKasa.SatisAdedi', adetMetni(rapor.askidaAdet))} />
              <Kutu simge="TrashCanOutline" anahtar="Rapor.SilinenSatir" deger={tl(rapor.silinenTutar)} alt={t('GunlukKasa.SatirAdedi', adetMetni(rapor.silinenAdet))} />
              <Kutu simge="Restore" anahtar="Rapor.IptalFis" deger={tl(rapor.iptalFisTutar)} alt={t('GunlukKasa.FisAdediKisa', adetMetni(rapor.iptalFisAdet))} />
            </KartIzgarasi>
            <Not anahtar="GunlukKasa.AskiNotu" />
          </div>
          <div />
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
            <SekmeSeridi sekmeler={sekmeler} secili={sekme} degisti={setSekme} style={{ flex: '1 1 auto', minHeight: 0 }} />
          </div>
        </div>

        {/* Alt satır: dışa aktarım solda (etkin sekme); Kaydet ve yeşil Kapat sağda */}
        <div style={{ ...satir, marginTop: 16, flex: 'none' }}>
          <CubukDugmesi metin={t('Rapor.Csv')} simge="FileDelimitedOutline" data-csv onClick={() => void disaAktar(false)} />
          <CubukDugmesi metin={t('Rapor.Excel')} simge="MicrosoftExcel" data-excel onClick={() => void disaAktar(true)} />
          <CubukDugmesi
            metin={t('GunlukKasa.FisYazdir')}
            simge="PrinterPointOfSaleOutline"
            ipucu={t('GunlukKasa.FisYazdir.Ipucu')}
            data-fis-yazdir
            onClick={() => void fisYazdir()}
          />
          <CubukDugmesi
            metin={t('GunlukKasa.PdfKaydet')}
            simge="ShareVariantOutline"
            ipucu={t('GunlukKasa.PdfKaydet.Ipucu')}
            data-pdf-kaydet
            onClick={() => void pdfKaydet()}
          />
          <div style={{ flex: '1 1 auto' }} />
          <CubukDugmesi metin={t('Rapor.Kaydet')} simge="ContentSaveOutline" data-kaydet disabled={is.yaziyor} onClick={() => void kaydet()} />
          <EylemDugmesi tur="onay" simge="Close" metin={t('GunlukKasa.Kapat')} style={{ height: 44 }} data-kapat onClick={guvenliKapat} />
        </div>

        <MesgulKatmani gorunur={mesgul} />
      </div>
    </Diyalog>
  )
}

/** Çubuk düğmesi: çerçeveli, 44'lük kasa eylem düğmesi; metin ya da simge boş olabilir. */
function CubukDugmesi({
  metin,
  simge,
  ipucu,
  ...kalan
}: { metin?: string; simge?: SimgeAdi; ipucu?: string; onClick: () => void; disabled?: boolean } & Record<`data-${string}`, unknown>) {
  return (
    <EylemDugmesi
      simge={simge}
      metin={metin ?? null}
      title={ipucu}
      aria-label={metin ? undefined : ipucu}
      style={{ height: 44, minWidth: metin ? 90 : 44, padding: metin ? undefined : 0 }}
      {...kalan}
    />
  )
}

/** Bölüm başlığı: aralıklı büyük harf ("KART MUTABAKATI"). */
function Bolum({ anahtar }: { anahtar: MetinAnahtari }) {
  return (
    <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: 1.2, opacity: 0.7, marginTop: 8 }}>{t(anahtar).toLocaleUpperCase('tr-TR')}</div>
  )
}

function SoluketiKet({ anahtar }: { anahtar: MetinAnahtari }) {
  return <span style={{ fontSize: 14, opacity: 0.7, whiteSpace: 'nowrap' }}>{t(anahtar)}</span>
}

function Not({ anahtar }: { anahtar: MetinAnahtari }) {
  return <div style={{ fontSize: 12, opacity: 0.65 }}>{t(anahtar)}</div>
}

function KartKutusu({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ padding: '14px 16px', borderRadius: 12, border: '1px solid var(--tb-border)', background: 'var(--color-kasa-kart)', ...style }}>
      {children}
    </div>
  )
}

function KartIzgarasi({ sutun, children }: { sutun: number; children: ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: `repeat(${sutun}, minmax(0, 1fr))`, columnGap: 10, rowGap: 10, marginRight: 10 }}>{children}</div>
}

/** Toplam kutusu: simge + etiket, büyük tutar, isteğe bağlı alt satır ("0 satış"). */
function Kutu({ simge, anahtar, deger, alt }: { simge: SimgeAdi; anahtar: MetinAnahtari; deger: string; alt?: string }) {
  return (
    <KartKutusu>
      <div data-kutu={anahtar} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Simge ad={simge} boyut={18} style={{ opacity: 0.7 }} />
          <span style={{ fontSize: 14, opacity: 0.75 }}>{t(anahtar)}</span>
        </div>
        <div data-deger style={{ fontSize: 22, fontWeight: 700 }}>
          {deger}
        </div>
        {alt !== undefined && <div style={{ fontSize: 12, opacity: 0.65 }}>{alt}</div>}
      </div>
    </KartKutusu>
  )
}

/** Izgaranın alt toplamları (ızgarada alt toplam satırı yoktur; kartın durum şeridinde durur). */
function Toplamlar({ ogeler }: { ogeler: ReadonlyArray<readonly [string, string]> }) {
  return (
    <div data-toplamlar style={{ display: 'flex', justifyContent: 'flex-end', gap: 24 }}>
      {ogeler.map(([ad, deger]) => (
        <span key={ad}>
          {ad}: <strong style={{ color: 'var(--tb-text)' }}>{deger}</strong>
        </span>
      ))}
    </div>
  )
}
