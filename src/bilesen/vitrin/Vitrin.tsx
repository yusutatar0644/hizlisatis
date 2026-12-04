// Bileşen vitrini: setin her parçasını iki görünümde ve yedi vurgu paletinde gösterir. Kare
// karşılaştırması ve elle bakış içindir; satış ekranına bağlanmaz. Kabuk bunu geliştirme kipinde
// ayrı bir yoldan açabilir.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Anahtar,
  AlanSecimliKutu,
  BarkodKutusu,
  BosDurum,
  CizgiEtiketi,
  Diyalog,
  EylemDugmesi,
  HapSecici,
  Izgara,
  IzgaraKarti,
  KasaAlan,
  KasaAyrac,
  KasaDugme,
  KasaKart,
  KasaSecim,
  KasaSegment,
  KasaSimgeleri,
  MesajKutusuKatmani,
  MesgulKatmani,
  Numpad,
  OnayKutusu,
  PALETLER,
  Rozet,
  SekmeSeridi,
  SetDugme,
  Simge,
  SimgeliAlan,
  TarihKutusu,
  TostKatmani,
  VARSAYILAN_PALET,
  gorunumAyarla,
  mesajGoster,
  paletAyarla,
  paraBicimle,
  sor,
  tostGoster,
  type DiyalogOlcusu,
  type Gorunum,
  type IzgaraSutunu,
  type SimgeAdi,
} from '..'

function Bolum({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--tb-text-secondary)' }}>{baslik}</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' }}>{children}</div>
    </section>
  )
}

interface OrnekSatir {
  kod: string
  ad: string
  miktar: string
  fiyat: string
}

const SATIRLAR: OrnekSatir[] = Array.from({ length: 200 }, (_, i) => ({
  kod: `U${String(i + 1).padStart(5, '0')}`,
  ad: `Örnek ürün ${i + 1}`,
  miktar: String((i % 7) + 1),
  fiyat: `${(i * 13.75 + 9.9).toFixed(2)}`,
}))

const SUTUNLAR: IzgaraSutunu<OrnekSatir>[] = [
  { kimlik: 'kod', baslik: 'Kod', deger: s => s.kod, genislik: 110 },
  { kimlik: 'ad', baslik: 'Ad', deger: s => s.ad, enAzGenislik: 160 },
  { kimlik: 'miktar', baslik: 'Miktar', deger: s => s.miktar, genislik: 80, para: true },
  { kimlik: 'fiyat', baslik: 'Fiyat', deger: s => paraBicimle(s.fiyat), genislik: 110, para: true },
]

export function Vitrin() {
  const [gorunum, setGorunum] = useState<Gorunum>('gunduz')
  const [palet, setPalet] = useState(VARSAYILAN_PALET)
  useEffect(() => gorunumAyarla(gorunum), [gorunum])
  useEffect(() => paletAyarla(palet), [palet])

  const [segment, setSegment] = useState<'nakit' | 'kart'>('nakit')
  const [secim, setSecim] = useState<string | null>('TRY')
  const [tutar, setTutar] = useState<string | null>('1234.5')
  const [miktar, setMiktar] = useState<string | null>('2.5')
  const [tarih, setTarih] = useState<string | null>('2026-12-04')
  const [alan, setAlan] = useState(0)
  const [hap, setHap] = useState(0)
  const [hapBuyuk, setHapBuyuk] = useState(1)
  const [sekme, setSekme] = useState(0)
  const [seciliSatir, setSeciliSatir] = useState<string | null>(null)
  const [onay, setOnay] = useState<boolean | null>(true)
  const [anahtar, setAnahtar] = useState(true)
  const [numpadDegeri, setNumpadDegeri] = useState('')
  const [mesgul, setMesgul] = useState(false)
  const [diyalog, setDiyalog] = useState<null | { olcu: DiyalogOlcusu; cerceve: 'panel' | 'pencere' }>(null)
  const [solYuzde, setSolYuzde] = useState(55)
  const govde = useRef<HTMLDivElement>(null)
  const numpadHedefi = useRef<HTMLInputElement>(null)

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--tb-surface)',
        color: 'var(--tb-text-primary)',
        fontFamily: "'Inter', sans-serif",
        fontSize: 12,
        padding: 24,
        display: 'flex',
        flexDirection: 'column',
        gap: 28,
        boxSizing: 'border-box',
      }}
    >
      <Bolum baslik="Görünüm ve palet">
        <HapSecici
          secenekler={['Gündüz', 'Gece', 'Sistem']}
          secili={['gunduz', 'gece', 'sistem'].indexOf(gorunum)}
          degisti={i => setGorunum((['gunduz', 'gece', 'sistem'] as const)[i]!)}
        />
        <div style={{ display: 'flex', gap: 6 }}>
          {PALETLER.map(p => (
            <button
              key={p.kod}
              type="button"
              title={p.etiket}
              aria-pressed={p.kod === palet}
              onClick={() => setPalet(p.kod)}
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                background: p.ornek,
                border: p.kod === palet ? '2px solid var(--tb-text-primary)' : '1px solid var(--tb-border)',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>
      </Bolum>

      <Bolum baslik="Kasa düğmeleri">
        <KasaDugme kip="kenarli" golge="sm" style={{ height: 48, padding: '0 16px' }}>
          Kenarlı
        </KasaDugme>
        <KasaDugme kip="koyu" style={{ height: 48, padding: '0 16px' }}>
          Koyu
        </KasaDugme>
        <KasaDugme kip="tus" zemin="yesil" golge="md" style={{ width: 120, height: 64, color: '#fff', fontWeight: 700, fontSize: 16 }}>
          Nakit
        </KasaDugme>
        <KasaDugme kip="tus" zemin="mavi" golge="md" style={{ width: 120, height: 64, color: '#fff', fontWeight: 700, fontSize: 16 }}>
          Kart
        </KasaDugme>
        <KasaDugme kip="tus" zemin="amber" golge="md" style={{ width: 120, height: 64, color: '#fff', fontWeight: 700, fontSize: 16 }}>
          Askı
        </KasaDugme>
        <KasaDugme kip="tus" zemin="kirmizi" golge="md" style={{ width: 120, height: 64, color: '#fff', fontWeight: 700, fontSize: 16 }}>
          İptal
        </KasaDugme>
        <KasaDugme kip="morHap" zemin="mor" style={{ height: 32, padding: '0 14px', color: '#fff' }}>
          Mor hap
        </KasaDugme>
        <KasaDugme kip="hap" etkin style={{ height: 32, padding: '0 14px' }}>
          Hap (açık)
        </KasaDugme>
        <KasaDugme kip="doviz" etkin style={{ height: 40, padding: '0 14px' }}>
          USD
        </KasaDugme>
        <KasaDugme kip="kategori" etkin style={{ height: 40, padding: '0 14px' }}>
          Kategori
        </KasaDugme>
        <KasaDugme kip="numTus" style={{ width: 64, height: 56, fontSize: 22 }}>
          7
        </KasaDugme>
        <KasaSegment
          secenekler={[
            { deger: 'nakit', etiket: 'Nakit' },
            { deger: 'kart', etiket: 'Kart' },
          ]}
          deger={segment}
          degisti={setSegment}
        />
        <div style={{ background: 'var(--color-kasa-cekmece, #0f172a)', padding: 8, borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 4, width: 220 }}>
          <KasaDugme kip="cekmeceOge" etkin hiza="sol">
            <Simge ad={KasaSimgeleri.SatisEkrani as SimgeAdi} boyut={18} /> Satış ekranı
          </KasaDugme>
          <KasaDugme kip="cekmeceOge" hiza="sol">
            <Simge ad={KasaSimgeleri.Urunler as SimgeAdi} boyut={18} /> Ürünler
          </KasaDugme>
          <KasaDugme kip="cekmeceOge" kucuk tehlike hiza="sol">
            <Simge ad="Logout" boyut={16} /> Çıkış
          </KasaDugme>
        </div>
      </Bolum>

      <Bolum baslik="Eylem ve set düğmeleri">
        <EylemDugmesi tur="onay" simge="Check" metin="Kaydet" />
        <EylemDugmesi tur="secili" simge="CheckboxMarkedOutline" metin="Seç" />
        <EylemDugmesi tur="silme" simge="DeleteOutline" metin="Sil" />
        <EylemDugmesi simge="Close" metin="Vazgeç" />
        <SetDugme>Varsayılan</SetDugme>
        <SetDugme tur="vurgu">Vurgu</SetDugme>
        <SetDugme tur="sade">Sade</SetDugme>
        <SetDugme tur="tehlike">Tehlike</SetDugme>
        <SetDugme tur="baglanti">Bağlantı</SetDugme>
        <SetDugme disabled>Devre dışı</SetDugme>
      </Bolum>

      <Bolum baslik="Kutular">
        <div style={{ width: 420 }}>
          <BarkodKutusu ipucu="Barkod okutun ya da ürün arayın" solIcerik={<Simge ad="BarcodeScan" boyut={22} />} />
        </div>
        <div style={{ width: 260 }}>
          <KasaAlan ipucu="Alan kutusu (48)" />
        </div>
        <div style={{ width: 220 }}>
          <KasaAlan olcu="form" ipucu="Form kutusu (40)" />
        </div>
        <div style={{ width: 200 }}>
          <KasaAlan olcu="form" para={{ deger: tutar, degerDegisti: setTutar, paraBirimi: 'TRY' }} aria-label="Tutar" />
        </div>
        <div style={{ width: 160 }}>
          <KasaAlan olcu="form" para={{ deger: miktar, degerDegisti: setMiktar, hane: 3, sifirlariAt: true, yalnizSayi: true }} aria-label="Miktar" />
        </div>
        <div style={{ width: 200 }}>
          <KasaSecim
            olcu="form"
            secenekler={[
              { deger: 'TRY', etiket: 'TRY — Türk lirası' },
              { deger: 'USD', etiket: 'USD — ABD doları' },
              { deger: 'EUR', etiket: 'EUR — Euro' },
              { deger: 'GBP', etiket: 'GBP', devreDisi: true },
            ]}
            deger={secim}
            degisti={setSecim}
            aria-label="Para birimi"
          />
        </div>
        <TarihKutusu deger={tarih} degisti={setTarih} aria-label="Tarih" />
        <div style={{ width: 360 }}>
          <AlanSecimliKutu
            secenekler={['Ad', 'Kod', 'Barkod', 'Telefon']}
            seciliSira={alan}
            seciliDegisti={setAlan}
            okutuldu={m => tostGoster(`Aranan: ${m}`)}
            ipucu="Ara"
          />
        </div>
        <div style={{ width: 320, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SimgeliAlan etiket="Kullanıcı adı" simge="AccountOutline" ipucu="Kullanıcı adı" />
          <SimgeliAlan etiket="Parola" simge="LockOutline" parola baglanti={{ metin: 'Parolamı unuttum', tikla: () => tostGoster('Bağlantı') }} />
        </div>
        <KasaKart style={{ padding: 16, width: 260 }}>
          <CizgiEtiketi etiket="Çizgi etiketi" style={{ marginTop: 8 }}>
            <KasaAlan olcu="form" ipucu="Etiketli kutu" />
          </CizgiEtiketi>
        </KasaKart>
      </Bolum>

      <Bolum baslik="Seçiciler">
        <HapSecici secenekler={['Gün', 'Hafta', 'Ay']} secili={hap} degisti={setHap} />
        <HapSecici buyuk secenekler={['Satış', 'İade', 'Değişim']} secili={hapBuyuk} degisti={setHapBuyuk} />
        <OnayKutusu isaretli={onay} degisti={setOnay}>
          Onay kutusu
        </OnayKutusu>
        <OnayKutusu isaretli={null} degisti={() => undefined}>
          Belirsiz
        </OnayKutusu>
        <OnayKutusu isaretli={false} degisti={() => undefined} disabled>
          Devre dışı
        </OnayKutusu>
        <Anahtar acik={anahtar} degisti={setAnahtar} acikMetni="Açık" kapaliMetni="Kapalı" />
        <Rozet>Nötr</Rozet>
        <Rozet onem="bilgi" simge="InformationOutline">
          Bilgi
        </Rozet>
        <Rozet onem="basari">Başarılı</Rozet>
        <Rozet onem="uyari">Uyarı</Rozet>
        <Rozet onem="hata">Hata</Rozet>
      </Bolum>

      <Bolum baslik="Sekme şeridi">
        <div style={{ width: 520 }}>
          <SekmeSeridi
            sekmeler={[
              { baslik: 'Genel', icerik: <div style={{ padding: 12 }}>Genel sekmesi</div> },
              { baslik: 'Fiyatlar', icerik: <div style={{ padding: 12 }}>Fiyatlar sekmesi</div> },
              { baslik: 'Barkodlar', icerik: <div style={{ padding: 12 }}>Barkodlar sekmesi</div> },
            ]}
            secili={sekme}
            degisti={setSekme}
          />
        </div>
      </Bolum>

      <Bolum baslik="Kartlar, ayraç ve ızgara">
        <div ref={govde} style={{ display: 'flex', width: '100%', height: 360, background: 'var(--color-kasa-zemin, #f1f5f9)', padding: 8, boxSizing: 'border-box' }}>
          <KasaKart style={{ width: `${solYuzde}%`, display: 'flex', flexDirection: 'column' }}>
            <IzgaraKarti durum={`${SATIRLAR.length} satır`} style={{ flex: 1, border: 0, borderRadius: 0 }}>
              <Izgara
                veri={SATIRLAR}
                sutunlar={SUTUNLAR}
                satirKimligi={s => s.kod}
                secili={seciliSatir}
                seciliDegisti={k => setSeciliSatir(k)}
                etkinlestir={s => tostGoster({ mesaj: s.ad, onem: 'basari' })}
                aria-label="Örnek ızgara"
              />
            </IzgaraKarti>
          </KasaKart>
          <KasaAyrac govde={govde} yuzdeDegisti={setSolYuzde} />
          <KasaKart style={{ flex: 1 }}>
            <BosDurum simge="CartOutline" baslik="Sepet boş" aciklama="Ürün okuttuğunuzda satırlar burada görünür." eylem={<SetDugme tur="vurgu">Ürün ara</SetDugme>} />
          </KasaKart>
        </div>
      </Bolum>

      <Bolum baslik="Tuş takımı">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: 240 }}>
          <KasaAlan olcu="form" ref={numpadHedefi} ipucu="Hedef kutu" onKeyDown={e => e.key === 'Enter' && tostGoster(`Gir: ${e.currentTarget.value}`)} />
          <Numpad hedef={numpadHedefi} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: 240 }}>
          <div style={{ height: 24 }}>Kendi değeri: {numpadDegeri || '—'}</div>
          <Numpad deger={numpadDegeri} degerDegisti={setNumpadDegeri} girMetni="Tamam" />
        </div>
      </Bolum>

      <Bolum baslik="Diyalog, ileti, bildirim ve meşgul katmanı">
        <SetDugme onClick={() => setDiyalog({ olcu: 'sabit', cerceve: 'panel' })}>Diyalog (sabit)</SetDugme>
        <SetDugme onClick={() => setDiyalog({ olcu: 'oturt', cerceve: 'panel' })}>Diyalog (oturt)</SetDugme>
        <SetDugme onClick={() => setDiyalog({ olcu: 'kapla', cerceve: 'panel' })}>Diyalog (kapla)</SetDugme>
        <SetDugme onClick={() => setDiyalog({ olcu: 'sabit', cerceve: 'pencere' })}>Pencere diyaloğu</SetDugme>
        <SetDugme onClick={async () => tostGoster(`Yanıt: ${(await sor('Silinsin mi?', 'Seçili satır silinecek.', 'uyari')) ? 'Evet' : 'Hayır'}`)}>Sor</SetDugme>
        <SetDugme onClick={() => void mesajGoster({ mesaj: 'İşlem tamamlanamadı.', onem: 'hata' })}>Hata iletisi</SetDugme>
        <SetDugme onClick={() => void mesajGoster({ mesaj: 'Değişiklikler kaydedilsin mi?', dugmeler: 'evetHayirIptal', onem: 'bilgi' })}>Evet/Hayır/İptal</SetDugme>
        <SetDugme onClick={() => tostGoster({ baslik: 'Kaydedildi', mesaj: 'Ürün kartı kaydedildi.', onem: 'basari' })}>Bildirim</SetDugme>
        <SetDugme onClick={() => tostGoster({ mesaj: 'Satır silindi.', eylem: { metin: 'Geri al', calistir: () => tostGoster('Geri alındı') } })}>Eylemli bildirim</SetDugme>
        <SetDugme onClick={() => tostGoster({ baslik: 'Sunucuya ulaşılamıyor', mesaj: 'Bağlantıyı denetleyin.', onem: 'hata' })}>Hata bildirimi</SetDugme>
        <SetDugme
          onClick={() => {
            setMesgul(true)
            setTimeout(() => setMesgul(false), 2500)
          }}
        >
          Meşgul katmanı
        </SetDugme>
      </Bolum>

      <Diyalog
        acik={diyalog !== null}
        baslik="Örnek diyalog"
        aciklama="Açıklama satırı başlığın altında durur."
        cerceve={diyalog?.cerceve}
        olcu={diyalog?.olcu}
        genislik={diyalog?.olcu === 'sabit' ? 480 : undefined}
        yukseklik={diyalog?.olcu === 'sabit' ? 320 : undefined}
        kabul={() => setDiyalog(null)}
        vazgec={() => setDiyalog(null)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <KasaAlan olcu="form" ipucu="İlk odak burada" />
          <OnayKutusu isaretli={onay} degisti={setOnay}>
            Seçenek
          </OnayKutusu>
        </div>
      </Diyalog>

      <MesgulKatmani gorunur={mesgul} pencere ileti="Kaydediliyor…" iptal={() => setMesgul(false)} />
      <MesajKutusuKatmani />
      <TostKatmani />
    </div>
  )
}
