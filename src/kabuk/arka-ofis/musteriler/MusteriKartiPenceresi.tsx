// MÜŞTERİ KARTI (Hızlı Satış `MusteriKartiDialog`, 1000×760, en az 860×560). Kaydırılan kart yığını:
//   1 — rozetli başlık (Kullanıcı simgesi; alt yazı ünvanı izler) + kimlik: Kod (yeni kartta önek + kod + "Sıradaki
//       kodu al"; düzenlemede düz metin) · Ünvanı * (2 sütun) / Firma Adı · Yetkili / Vergi No · Vergi Dairesi · e-Fatura
//   2 — yan yana iki kart: sabit + cep telefonu ve "Ekstra Telefon Ekle" listesi · Bölge / Grup (liste kutusu), ara/alt grup
//   3 — E-posta, Web, Sınıflandırma, (personel servisi açıksa) Sorumlu Personel, Fiyat Listesi, Ödeme Koşulu
//   4 — Fatura adresi paneli · 5 — Sevk adresi paneli (varsayılan satırların editörü) · Diğer adresler (★/Düzenle/Sil)
//   6 — Döviz (modül kapalıyken TL kartta gizli; hareket görmüşse kilitli), Risk Limiti, Özel Açıklama, Uyarı Mesajı
//   Etiketler (G65) — cari kartına açılmış etkin boyutlar varsa görünür; değer listeden seçilir.
// Altta solda Kart Durumu, sağda İptal ve yeşil Kaydet/Güncelle. Seçenek listeleri sunucudan gelir; okunamazsa seçici
// "— Yok —" ve kayıtlı bağla kalır, kart yine kaydedilir. Tel girdisini gövde kurar (`musteriKartiGirdisi`).
import { useQueries, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { EylemDugmesi, KasaAlan, KasaSecim, KasaSimgeleri, Simge, type SecimSecenegi } from '@/bilesen'
import {
  BOLGELER,
  DIGER_NOTU,
  GRUPLAR,
  ILCELER,
  SEHIRLER,
  SEVK_ADRESI,
  SINIFLANDIRMALAR,
  TL_KODU,
  adresOzeti,
  boyutAdi,
  boyutZorunlu,
  etiketDegeri,
  etiketMetni,
  etiketSec,
  kartBoyutlari,
  varsayilanYap,
  type MusteriAdresi,
  type MusteriKarti,
  type MusteriPanelAdresi,
} from '@/govde/arka-ofis/musteriler/musteri-karti'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import { modServisAcik } from '@/govde/yetki/mod'
import { ArkaOfisPenceresi, FormAlani, MenuDugmesi, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import { cariKoduUret, cariSayaclari, dovizBirimleri, etiketBoyutlari, etiketDegerleri, fiyatListeleri, odemeKosullari, personeller, type BagSecenegi } from '@/tel/api/arka-ofis/musteriler/destek'
import { musteriKaydet } from '@/tel/api/arka-ofis/musteriler/liste'
import { qk } from '@/tel/api/arka-ofis/musteriler/qk'
import type { Partner } from '@/tel/rpc/ticari/v1/cari/ortak_cari_pb'
import MusteriAdresiPenceresi from './MusteriAdresiPenceresi'

export interface MusteriKartiOzellikleri {
  /** `yeniMusteriKarti()` ya da sunucunun tam kaydından `musteriKartiCoz(...)`. */
  kart: MusteriKarti
  /** Kaydedilen kart; vazgeçte null. */
  kapat: (sonuc: Partner | null) => void
}

type Anahtar = Parameters<typeof t>[0]

const MONO: CSSProperties = { fontFamily: 'var(--font-mono)' }
const DUGME = { height: 44, minWidth: 120 } as const
const KART: CSSProperties = {
  background: 'var(--color-kasa-kart)',
  border: '1px solid var(--tb-border)',
  borderRadius: 14,
  boxShadow: '0 1px 3px #0F172A14',
  overflow: 'hidden',
}
const IKILI: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 16, rowGap: 12 }
const SUTUN: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 }
const BOLUM_ADI: CSSProperties = { fontSize: 13, fontWeight: 600, opacity: 0.7 }
const SATIR_DUGMESI: CSSProperties = { height: 40, minWidth: 44, padding: '0 12px', borderRadius: 8, border: '1px solid var(--tb-border)', background: 'var(--color-kasa-kart)', cursor: 'pointer', font: 'inherit' }
const SIMGE_DUGMESI: CSSProperties = { width: 36, height: 36, padding: 0, border: 0, background: 'transparent', display: 'grid', placeItems: 'center', cursor: 'pointer' }

/** Beyaz, 14 köşeli bölüm kartı; üst verilirse ince ayraçla içerikten ayrılır. */
function Kart({ ust, children, style }: { ust?: ReactNode; children: ReactNode; style?: CSSProperties }) {
  return (
    <section style={{ ...KART, ...style }}>
      {ust && <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--tb-border)' }}>{ust}</div>}
      <div style={{ padding: '16px 20px' }}>{children}</div>
    </section>
  )
}

/** Bağ seçicisinin satırları: "— Yok —", liste ve listede olmayan kayıtlı bağ ("Mevcut kayıt"). */
function bagSecenekleri(liste: readonly BagSecenegi[] | undefined, secili: string | null): SecimSecenegi<string>[] {
  const s: SecimSecenegi<string>[] = [{ deger: '', etiket: t('MusteriKarti.Yok') }]
  for (const b of liste ?? []) s.push({ deger: b.uid, etiket: b.ad + (b.aktif ? '' : t('MusteriKarti.PasifEki')) })
  if (secili && !s.some(x => x.deger === secili)) s.push({ deger: secili, etiket: t('MusteriKarti.MevcutKayit', secili) })
  return s
}

export default function MusteriKartiPenceresi({ kart, kapat }: MusteriKartiOzellikleri) {
  const is = useArkaOfisIsi()
  const oturum = useOturum()
  const duzenleme = kart.uid.length > 0
  const [k, setK] = useState<MusteriKarti>(kart)
  const [onekUid, setOnekUid] = useState<string | null>(null)
  const [ekNo, setEkNo] = useState('')
  const [ekNot, setEkNot] = useState('')
  const [adresFormu, setAdresFormu] = useState<{ mevcut: MusteriAdresi | null } | null>(null)
  const kaydedildi = useRef(false)
  const unvanKutusu = useRef<HTMLInputElement>(null)
  const ekNoKutusu = useRef<HTMLInputElement>(null)

  const personelAcik = modServisAcik(oturum.hak.programlar, 'cari.PersonelServisi', oturum.hak.moduller)
  const dovizGorunur = oturum.modulAcik(FIRMA_MODULU.Doviz) || kart.dovizKodu > TL_KODU

  const secenek = { retry: false, staleTime: 60_000 } as const
  const sayaclar = useQuery({ queryKey: qk.sayaclar(), queryFn: cariSayaclari, enabled: !duzenleme, ...secenek })
  const listeler = useQuery({ queryKey: qk.fiyatListeleri(), queryFn: fiyatListeleri, ...secenek })
  const kosullar = useQuery({ queryKey: qk.odemeKosullari(), queryFn: odemeKosullari, ...secenek })
  const personel = useQuery({ queryKey: qk.personel(), queryFn: personeller, enabled: personelAcik, ...secenek })
  const dovizler = useQuery({ queryKey: qk.dovizler(), queryFn: dovizBirimleri, ...secenek })
  const boyutlarSorgusu = useQuery({ queryKey: qk.etiketBoyutlari(), queryFn: etiketBoyutlari, ...secenek })
  const boyutlar = useMemo(() => kartBoyutlari(boyutlarSorgusu.data ?? []), [boyutlarSorgusu.data])
  const cariUid = kart.mevcut?.uid ?? ''
  const degerler = useQueries({
    queries: boyutlar.map(b => ({ queryKey: qk.etiketDegerleri(b.uid, cariUid), queryFn: () => etiketDegerleri(b, cariUid), ...secenek })),
  })

  useEffect(() => {
    if (onekUid === null && sayaclar.data && sayaclar.data.length > 0) setOnekUid(sayaclar.data[0].uid)
  }, [sayaclar.data, onekUid])

  useEffect(() => unvanKutusu.current?.focus(), [])

  const baslik = t(duzenleme ? 'MusteriKarti.Duzenle' : 'MusteriKarti.Yeni')
  const unvan = k.unvan.trim()

  const degistir = <A extends keyof MusteriKarti>(alan: A, deger: MusteriKarti[A]) => {
    setK(o => ({ ...o, [alan]: deger }))
    is.alanDegisti(alan)
  }
  const panel = (hangi: 'faturaPaneli' | 'sevkPaneli', alan: keyof MusteriPanelAdresi, deger: string) =>
    setK(o => ({ ...o, [hangi]: { ...o[hangi], [alan]: deger } }))

  // ── Kod ──
  const kodUret = async () => {
    let kod = ''
    if (!(await is.calistir(async () => (kod = await cariKoduUret(onekUid ?? ''))))) return
    degistir('kod', kod)
    is.bantGoster(t('MusteriKarti.KodUretildi', kod), 'basari')
  }

  // ── Ekstra telefonlar: numara boşsa eklenmez; açıklamasız numara "Diğer" notunu alır ──
  const ekstraEkle = () => {
    const no = ekNo.trim()
    if (no.length === 0) return
    const not = ekNot.trim()
    setK(o => ({ ...o, ekstraTelefonlar: [...o.ekstraTelefonlar, { rowKey: 0n, numara: no, not: not.length > 0 ? not : DIGER_NOTU }] }))
    setEkNo('')
    setEkNot('')
    ekNoKutusu.current?.focus()
  }
  const ekstraKaldir = (sira: number) => setK(o => ({ ...o, ekstraTelefonlar: o.ekstraTelefonlar.filter((_, i) => i !== sira) }))

  // ── Diğer adresler ──
  const digerAdresler = k.adresler.filter(a => !a.varsayilan)
  const adresKapandi = (yeni: MusteriAdresi | null) => {
    const f = adresFormu
    setAdresFormu(null)
    if (!yeni || !f) return
    setK(o => ({
      ...o,
      adresler: f.mevcut ? o.adresler.map(a => (a.anahtar === f.mevcut!.anahtar ? yeni : a)) : [...o.adresler, yeni],
    }))
  }
  const adresSil = (a: MusteriAdresi) => setK(o => ({ ...o, adresler: o.adresler.filter(x => x.anahtar !== a.anahtar) }))

  // ── Kaydet ──
  const kaydet = async () => {
    if (kaydedildi.current) return
    if (unvan.length === 0) {
      is.alanUyarisi(t('MusteriKarti.UnvanZorunlu'), 'unvan')
      unvanKutusu.current?.focus()
      return
    }
    let sonuc: Partner | null = null
    if (!(await is.tekYazim(async () => (sonuc = await musteriKaydet(k))))) return
    kaydedildi.current = true
    kapat(sonuc)
  }

  // ── Parçalar ──
  const kutu = (alan: keyof MusteriKarti & string, etiket: Anahtar, ipucu?: Anahtar, mono = false) => (
    <FormAlani etiket={t(etiket)} alan={alan}>
      <KasaAlan
        olcu="form"
        aria-label={t(etiket)}
        ipucu={ipucu ? t(ipucu) : undefined}
        style={mono ? MONO : undefined}
        value={k[alan] as string}
        onChange={e => degistir(alan, e.target.value as never)}
      />
    </FormAlani>
  )
  /** Düzenlenebilir liste kutusu (web `ListSelect`): serbest yazılır ya da sağdaki oktan hazır listeden seçilir. */
  const listeKutusu = (deger: string, degisti: (v: string) => void, etiket: Anahtar, liste: readonly string[], ipucu?: Anahtar) => (
    <FormAlani etiket={t(etiket)}>
      <KasaAlan
        olcu="form"
        aria-label={t(etiket)}
        ipucu={ipucu ? t(ipucu) : undefined}
        value={deger}
        onChange={e => degisti(e.target.value)}
        sagIcerik={
          <MenuDugmesi
            icerik={<Simge ad="ChevronDown" boyut={18} />}
            title={t(etiket)}
            style={{ ...SIMGE_DUGMESI, marginRight: 2 }}
            ogeler={liste.map(s => ({ metin: s, tik: () => degisti(s) }))}
          />
        }
      />
    </FormAlani>
  )
  const panelKutusu = (hangi: 'faturaPaneli' | 'sevkPaneli', alan: keyof MusteriPanelAdresi, etiket: Anahtar, ipucu?: Anahtar, mono = false) => (
    <FormAlani etiket={t(etiket)}>
      <KasaAlan olcu="form" aria-label={t(etiket)} ipucu={ipucu ? t(ipucu) : undefined} style={mono ? MONO : undefined} value={k[hangi][alan]} onChange={e => panel(hangi, alan, e.target.value)} />
    </FormAlani>
  )
  // "— Yok —" boş uid olarak yazılır: bağ açıkça kaldırılır (null = dokunulmadı, sunucu mevcut bağı korur).
  const bagSecici = (alan: 'fiyatListesiUid' | 'sorumluPersonelUid' | 'odemeKosuluUid', etiket: Anahtar, liste: readonly BagSecenegi[] | undefined) => (
    <FormAlani etiket={t(etiket)} alan={alan}>
      <KasaSecim olcu="form" aria-label={t(etiket)} secenekler={bagSecenekleri(liste, k[alan])} deger={k[alan] ?? ''} degisti={v => degistir(alan, v)} />
    </FormAlani>
  )

  // Sınıflandırma: sabit seçenekler; kayıttaki değer listede yoksa eklenir.
  const siniflar: string[] = [...SINIFLANDIRMALAR]
  if (k.siniflandirma.length > 0 && !siniflar.includes(k.siniflandirma)) siniflar.push(k.siniflandirma)

  // Döviz: firmanın SEÇİLİ birimleri; liste boşsa TL/USD/EUR; kartın birimi yoksa başa eklenir.
  const dovizSecenekleri = useMemo(() => {
    const secili = k.dovizKodu > 0 ? k.dovizKodu : TL_KODU
    const birimler = dovizler.data ?? []
    let liste = birimler.filter(b => b.secili).map(b => ({ deger: b.kod, etiket: b.ad }))
    if (liste.length === 0) liste = [{ deger: 1, etiket: 'TL' }, { deger: 2, etiket: 'USD' }, { deger: 3, etiket: 'EUR' }]
    if (!liste.some(b => b.deger === secili)) liste.unshift({ deger: secili, etiket: birimler.find(b => b.kod === secili)?.ad ?? String(secili) })
    return liste
  }, [dovizler.data, k.dovizKodu])

  const ustSatir = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--tb-accent-subtle)', display: 'grid', placeItems: 'center', flex: 'none' }}>
        <Simge ad={KasaSimgeleri.Kullanici} boyut={20} style={{ color: 'var(--tb-accent)' }} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 17, fontWeight: 600 }}>{baslik}</div>
        <div style={{ fontSize: 13, color: 'var(--tb-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {unvan.length > 0 ? unvan : t('MusteriKarti.Aciklamasi')}
        </div>
      </div>
    </div>
  )

  const kodAlani = duzenleme ? (
    <div style={{ ...MONO, fontSize: 15, height: 40, paddingTop: 10, boxSizing: 'border-box' }}>{kart.kod}</div>
  ) : (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', columnGap: 6 }}>
      <KasaSecim
        olcu="form"
        style={{ width: 100 }}
        ipucu={t('UrunKarti.OnekYok')}
        aria-label={t('UrunKarti.OnekIpucu')}
        secenekler={(sayaclar.data ?? []).map(s => {
          const metin = s.onek.length > 0 ? s.onek : t('UrunKarti.Oneksiz')
          return { deger: s.uid, etiket: metin, metin }
        })}
        deger={onekUid}
        degisti={setOnekUid}
      />
      <KasaAlan olcu="form" aria-label={t('MusteriKarti.Kod')} ipucu={t('MusteriKarti.KodIpucu')} style={MONO} value={k.kod} onChange={e => degistir('kod', e.target.value)} />
      <EylemDugmesi simge="AutoFix" metin="" title={t('UrunKarti.KodUret')} aria-label={t('UrunKarti.KodUret')} style={{ height: 40, width: 44, minWidth: 44, padding: 0 }} onClick={() => void kodUret()} />
    </div>
  )

  return (
    <ArkaOfisPenceresi
      baslik={baslik}
      kapat={() => kapat(null)}
      is={is}
      genislik={1000}
      yukseklik={760}
      enAzGenislik={860}
      enAzYukseklik={560}
      dugmeler={{}}
      altSerit={false}
      kaydir={false}
    >
      <div style={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginRight: 8 }}>
          {/* 1 — Temel kimlik */}
          <Kart ust={ustSatir}>
            <div style={SUTUN}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', columnGap: 16 }}>
                <FormAlani etiket={t('MusteriKarti.Kod')} alan="kod">
                  {kodAlani}
                </FormAlani>
                <FormAlani etiket={t('MusteriKarti.Unvan')} zorunlu alan="unvan" style={{ gridColumn: 'span 2' }}>
                  <KasaAlan ref={unvanKutusu} olcu="form" aria-label={t('MusteriKarti.Unvan')} ipucu={t('MusteriKarti.UnvanIpucu')} value={k.unvan} onChange={e => degistir('unvan', e.target.value)} />
                </FormAlani>
              </div>
              <div style={IKILI}>
                {kutu('firmaAdi', 'MusteriKarti.FirmaAdi', 'MusteriKarti.FirmaAdiIpucu')}
                {kutu('yetkiliKisi', 'MusteriKarti.YetkiliKisi', 'MusteriKarti.YetkiliIpucu')}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', columnGap: 16 }}>
                {kutu('vergiNo', 'MusteriKarti.VergiNo', 'MusteriKarti.VergiNoIpucu', true)}
                {kutu('vergiDairesi', 'MusteriKarti.VergiDairesi', 'MusteriKarti.VergiDairesiIpucu')}
                {kutu('eFaturaEtiketi', 'MusteriKarti.EFaturaEtiketi', 'MusteriKarti.EFaturaIpucu', true)}
              </div>
            </div>
          </Kart>

          {/* 2 — İletişim/telefonlar · Bölge/grup */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 16, alignItems: 'start' }}>
            <Kart>
              <div style={SUTUN}>
                {kutu('telefon', 'MusteriKarti.SabitTelefon', 'MusteriKarti.SabitTelefonIpucu', true)}
                {kutu('cepTelefonu', 'MusteriKarti.CepTelefonu', 'MusteriKarti.CepTelefonuIpucu', true)}
                <div style={BOLUM_ADI}>{t('MusteriKarti.EkTelefonEkle')}</div>
                <div
                  style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) auto', columnGap: 6 }}
                  onKeyDown={e => {
                    if (e.key !== 'Enter') return
                    e.preventDefault()
                    e.stopPropagation()
                    ekstraEkle()
                  }}
                >
                  <KasaAlan ref={ekNoKutusu} olcu="form" aria-label={t('MusteriKarti.EkTelefonIpucu')} ipucu={t('MusteriKarti.EkTelefonIpucu')} style={MONO} value={ekNo} onChange={e => setEkNo(e.target.value)} />
                  <KasaAlan olcu="form" aria-label={t('MusteriKarti.EkAciklamaIpucu')} ipucu={t('MusteriKarti.EkAciklamaIpucu')} value={ekNot} onChange={e => setEkNot(e.target.value)} />
                  <EylemDugmesi
                    simge={KasaSimgeleri.Arti}
                    metin=""
                    title={t('MusteriKarti.EkTelefonEkle')}
                    aria-label={t('MusteriKarti.EkTelefonEkle')}
                    disabled={ekNo.trim().length === 0}
                    style={{ height: 40, width: 44, minWidth: 44, padding: 0 }}
                    onClick={ekstraEkle}
                  />
                </div>
                {k.ekstraTelefonlar.length > 0 && (
                  <div style={{ border: '1px solid var(--tb-border)', borderRadius: 8, maxHeight: 132, overflow: 'auto' }}>
                    {k.ekstraTelefonlar.map((tel, i) => (
                      <div
                        key={i}
                        data-ek-telefon
                        style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', columnGap: 10, alignItems: 'center', padding: '2px 10px', borderTop: i === 0 ? undefined : '1px solid var(--tb-border)' }}
                      >
                        <span style={{ ...MONO, fontWeight: 600 }}>{tel.numara}</span>
                        <span style={{ fontSize: 13, opacity: 0.7, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>({tel.not})</span>
                        <button type="button" style={SIMGE_DUGMESI} title={t('MusteriKarti.Kaldir')} aria-label={t('MusteriKarti.Kaldir')} onClick={() => ekstraKaldir(i)}>
                          <Simge ad={KasaSimgeleri.Cop} boyut={18} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Kart>
            <Kart>
              <div style={SUTUN}>
                {listeKutusu(k.bolge, v => degistir('bolge', v), 'MusteriKarti.Bolge', BOLGELER, 'MusteriKarti.Seciniz')}
                {listeKutusu(k.grupAdi, v => degistir('grupAdi', v), 'MusteriKarti.GrupAdi', GRUPLAR, 'MusteriKarti.Seciniz')}
                {kutu('araGrupAdi', 'MusteriKarti.AraGrupAdi', 'MusteriKarti.AraGrupIpucu')}
                {kutu('altGrupAdi', 'MusteriKarti.AltGrupAdi', 'MusteriKarti.AltGrupIpucu')}
              </div>
            </Kart>
          </div>

          {/* 3 — İletişim ve ticari bağlar */}
          <Kart>
            <div style={IKILI}>
              {kutu('email', 'MusteriKarti.Email', 'MusteriKarti.EmailIpucu')}
              {kutu('webAdresi', 'MusteriKarti.WebAdresi', 'MusteriKarti.WebIpucu')}
              <FormAlani etiket={t('MusteriKarti.Siniflandirma')} alan="siniflandirma">
                <KasaSecim
                  olcu="form"
                  aria-label={t('MusteriKarti.Siniflandirma')}
                  secenekler={siniflar.map(s => ({ deger: s, etiket: s }))}
                  deger={k.siniflandirma.length > 0 ? k.siniflandirma : null}
                  degisti={v => degistir('siniflandirma', v)}
                />
              </FormAlani>
              {personelAcik && bagSecici('sorumluPersonelUid', 'MusteriKarti.SorumluPersonel', personel.data)}
              {bagSecici('fiyatListesiUid', 'MusteriKarti.FiyatListesi', listeler.data)}
              {bagSecici('odemeKosuluUid', 'MusteriKarti.OdemeKosulu', kosullar.data)}
            </div>
          </Kart>

          {/* 4 — Fatura adresi */}
          <Kart>
            <div style={SUTUN}>
              {panelKutusu('faturaPaneli', 'adres', 'MusteriKarti.FaturaAdresi', 'MusteriKarti.FaturaAdresiIpucu')}
              <div style={IKILI}>
                {listeKutusu(k.faturaPaneli.sehir, v => panel('faturaPaneli', 'sehir', v), 'MusteriKarti.Sehir', SEHIRLER, 'MusteriKarti.Seciniz')}
                {listeKutusu(k.faturaPaneli.ilce, v => panel('faturaPaneli', 'ilce', v), 'MusteriKarti.Ilce', ILCELER, 'MusteriKarti.Seciniz')}
                {panelKutusu('faturaPaneli', 'ulke', 'MusteriKarti.Ulke')}
                {panelKutusu('faturaPaneli', 'postaKodu', 'MusteriKarti.PostaKodu', undefined, true)}
              </div>
            </div>
          </Kart>

          {/* 5 — Sevk adresi */}
          <Kart>
            <div style={SUTUN}>
              {panelKutusu('sevkPaneli', 'adres', 'MusteriKarti.SevkAdresi', 'MusteriKarti.SevkAdresiIpucu')}
              <div style={IKILI}>
                {panelKutusu('sevkPaneli', 'sehir', 'MusteriKarti.SevkSehri')}
                {panelKutusu('sevkPaneli', 'ilce', 'MusteriKarti.SevkIlcesi')}
                {panelKutusu('sevkPaneli', 'ulke', 'MusteriKarti.SevkUlkesi')}
                {panelKutusu('sevkPaneli', 'postaKodu', 'MusteriKarti.SevkPostaKodu', undefined, true)}
              </div>
            </div>
          </Kart>

          {/* Diğer adresler — varsayılan olmayan satırlar */}
          <Kart>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 12, alignItems: 'center' }}>
                <div style={BOLUM_ADI}>{t('MusteriKarti.DigerAdresler')}</div>
                <EylemDugmesi simge={KasaSimgeleri.Arti} metin={t('MusteriKarti.AdresEkle')} style={DUGME} onClick={() => setAdresFormu({ mevcut: null })} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {digerAdresler.length === 0 ? (
                  <div style={{ fontSize: 13, fontStyle: 'italic', opacity: 0.7 }}>{t('MusteriKarti.EkAdresYok')}</div>
                ) : (
                  digerAdresler.map(a => {
                    const sevk = a.tur === SEVK_ADRESI
                    const ozet = adresOzeti(a)
                    return (
                      <div
                        key={a.anahtar}
                        data-diger-adres
                        style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto auto auto', columnGap: 8, alignItems: 'center', padding: '4px 10px', border: '1px solid var(--tb-border)', borderRadius: 8 }}
                      >
                        <span style={{ borderRadius: 6, padding: '3px 8px', fontSize: 11, fontWeight: 700, background: sevk ? 'var(--tb-warning-subtle)' : 'var(--tb-accent-subtle)' }}>
                          {t(sevk ? 'MusteriKarti.SevkRozet' : 'MusteriKarti.FaturaRozet')}
                        </span>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ozet.length > 0 ? ozet : t('MusteriKarti.BosAdres')}</span>
                        <button type="button" style={SATIR_DUGMESI} title={t('MusteriKarti.VarsayilanYapIpucu')} aria-label={t('MusteriKarti.VarsayilanYapIpucu')} onClick={() => setK(o => varsayilanYap(o, a.anahtar))}>
                          ★
                        </button>
                        <button type="button" style={SATIR_DUGMESI} onClick={() => setAdresFormu({ mevcut: a })}>
                          {t('MusteriKarti.SatirDuzenle')}
                        </button>
                        <button type="button" style={SATIR_DUGMESI} onClick={() => adresSil(a)}>
                          {t('MusteriKarti.SatirSil')}
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </Kart>

          {/* 6 — Döviz, risk limiti, açıklama, uyarı */}
          <Kart>
            <div style={SUTUN}>
              <div style={IKILI}>
                {dovizGorunur ? (
                  <FormAlani etiket={t('MusteriKarti.Doviz')} alan="dovizKodu">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <KasaSecim olcu="form" aria-label={t('MusteriKarti.Doviz')} secenekler={dovizSecenekleri} deger={k.dovizKodu} disabled={k.hareketVar} degisti={v => degistir('dovizKodu', v)} />
                      {k.hareketVar && <div style={{ fontSize: 12, opacity: 0.7 }}>{t('MusteriKarti.DovizKilitli')}</div>}
                    </div>
                  </FormAlani>
                ) : (
                  <div />
                )}
                <FormAlani etiket={t('MusteriKarti.RiskLimiti')} alan="riskLimiti">
                  <KasaAlan
                    olcu="form"
                    aria-label={t('MusteriKarti.RiskLimiti')}
                    ipucu="0,00"
                    para={{ deger: k.riskLimiti, hane: 2, degerDegisti: v => degistir('riskLimiti', v ?? '0') }}
                  />
                </FormAlani>
              </div>
              <FormAlani etiket={t('MusteriKarti.Aciklama')} alan="not">
                <textarea
                  className="kasa-kutu"
                  aria-label={t('MusteriKarti.Aciklama')}
                  placeholder={t('MusteriKarti.AciklamaIpucu')}
                  value={k.not}
                  onChange={e => degistir('not', e.target.value)}
                  style={{ height: 64, padding: '8px 12px', borderRadius: 8, fontSize: 15, resize: 'none', width: '100%', boxSizing: 'border-box', font: 'inherit' }}
                />
              </FormAlani>
              {kutu('uyariMesaji', 'MusteriKarti.UyariMesaji', 'MusteriKarti.UyariIpucu')}
            </div>
          </Kart>

          {/* Etiketler (G65) */}
          {boyutlar.length > 0 && (
            <Kart>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={BOLUM_ADI}>{t('MusteriKarti.Etiketler')}</div>
                <div style={IKILI}>
                  {boyutlar.map((b, i) => {
                    const liste = degerler[i]?.data ?? []
                    const simdiki = etiketDegeri(k.etiketler, b.slot)
                    const secenekler: SecimSecenegi<string>[] = [{ deger: '', etiket: t('MusteriKarti.EtiketYok') }, ...liste.map(d => ({ deger: d.degerUid, etiket: etiketMetni(d) }))]
                    if (simdiki && !secenekler.some(x => x.deger === simdiki.degerUid)) secenekler.push({ deger: simdiki.degerUid, etiket: etiketMetni(simdiki) })
                    return (
                      <FormAlani key={b.uid} etiket={boyutAdi(b)} zorunlu={boyutZorunlu(b)} alan={`etiket${b.slot}`}>
                        <KasaSecim
                          olcu="form"
                          aria-label={boyutAdi(b)}
                          secenekler={secenekler}
                          deger={simdiki?.degerUid ?? ''}
                          degisti={uid => {
                            const d = liste.find(x => x.degerUid === uid) ?? (simdiki && simdiki.degerUid === uid ? simdiki : null)
                            setK(o => ({ ...o, etiketler: etiketSec(o.etiketler, b.slot, uid.length === 0 ? null : d) }))
                          }}
                        />
                      </FormAlani>
                    )
                  })}
                </div>
              </div>
            </Kart>
          )}
        </div>
      </div>

      {/* Alt satır: solda Kart Durumu, sağda İptal ve Kaydet/Güncelle */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', columnGap: 12, marginTop: 16, flex: 'none', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 14, opacity: 0.7 }}>{t('MusteriKarti.Durum')}</span>
          <KasaSecim
            olcu="form"
            style={{ width: 140 }}
            aria-label={t('MusteriKarti.Durum')}
            secenekler={[
              { deger: true, etiket: t('MusteriKarti.Aktif') },
              { deger: false, etiket: t('MusteriKarti.Pasif') },
            ]}
            deger={k.aktif}
            degisti={v => degistir('aktif', v)}
          />
        </div>
        <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('tb.Common.Cancel')} style={DUGME} onClick={() => !is.mesgul && kapat(null)} />
        <EylemDugmesi
          simge={KasaSimgeleri.Sec}
          metin={duzenleme ? t('MusteriKarti.Guncelle') : t('tb.Common.Save')}
          tur="onay"
          style={{ height: 44, minWidth: 140 }}
          onClick={() => void kaydet()}
        />
      </div>

      {adresFormu && <MusteriAdresiPenceresi mevcut={adresFormu.mevcut} kapat={adresKapandi} />}
    </ArkaOfisPenceresi>
  )
}
