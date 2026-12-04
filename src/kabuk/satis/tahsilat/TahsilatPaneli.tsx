// TAHSİLAT — HizliPOS'un kendi düzeni (930 genişlik, Y10). Başlık yazısı yoktur: üstte koyu lacivert
// (iadede amber) toplam kutusu (Ödenecek / Satış Tutarı / İade Tutarı), müşteriye satışta müşteri kartı, "Ödeme yöntemi" başlığının
// sağında form ayarı düğmesi, üç yöntem kartı (Nakit / Kredi Kartı / Havale), renk şeritli ödeme
// satırları, iki özet kutusu (Ödenen · Kalan/Para Üstü), en altta Bilgi fişi yazdır ile İptal /
// Tamamla. Fiş alıcısı, açıklama ve personel bilgisi alınmaz. Sepetin panelidir: başka sepete
// geçilince gizlenir, satış bitene kadar işlem sürer.
//
// Kural gövdededir: satır kurma, çevrim, özet ve tamamlama denetimi `tahsilat-formu.ts`, kayıt
// `SatisTamamlayici`. Anahtar (`clientUid`) sepetin tahsilat anahtarıdır; içerik değişmedikçe aynı kalır,
// belirsiz sonuçta damga korunur ve yeniden deneme aynı anahtarla gider (G59/2, Y1). Ağ hatası
// "sunucuya ulaşılamıyor" ile kayıt durur; sunucu reddi nedeniyle bantta görünür (G35).
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Diyalog, KasaAlan, KasaDugme, KasaSecim, MesgulKatmani, OnayKutusu, Simge, useDegrade } from '@/bilesen'
import { MesajBandi, type BantDurumu } from '@/kabuk/arka-ofis/ortak'
import { Para } from '@/govde/ortak/para'
import {
  OdemeYontemi,
  bakiyeMetni,
  tahsilatHesaplariKur,
  tahsilatKalan,
  tlBicim,
  yabanciBicim,
  type HesapOzeti,
  type MusteriOzeti,
} from '@/govde/satis'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import { yazdirma } from '@/govde/yazdirma'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import { diyalogAc, type SatisDiyalogOzellikleri } from '../diyalog/diyalog-ac'
import MusteriSecDialog from '../diyalog/MusteriSecDialog'
import TahsilatFormAyariDialog from '../diyalog/TahsilatFormAyariDialog'
import { yeniMusteriEkleyici } from '../diyalog/YeniMusteri'
import { hataMetni, type TahsilatPanelSecenegi, type TahsilatPanelSonucu } from '../satis-denetcisi'
import { musteriBakiyesi, musteriSecimiOku, satisQk } from '../tel/satis-tel'
import {
  damgaSatiri,
  dovizDegisti,
  hesapDovizKilitli,
  hesapDegisti,
  kisaListe,
  satirHanesi,
  satirKur,
  tahsilatOzeti,
  taslakOdemeleri,
  tamamlamaDenetimi,
  tutarDegisti,
  yontemAnahtari,
  type OdemeTaslagi,
} from './tahsilat-formu'

/** Askı planının ödeme türü → yöntem. */
function niyetYontemi(tur: string): OdemeYontemi {
  if (tur === 'kart') return OdemeYontemi.Kart
  if (tur === 'havale') return OdemeYontemi.Havale
  return OdemeYontemi.Nakit
}

const YONTEM_KARTLARI = [
  { yontem: OdemeYontemi.Nakit, simge: 'WalletOutline', renk: 'var(--color-tb-success)', zemin: 'var(--color-tb-success-subtle)' },
  { yontem: OdemeYontemi.Kart, simge: 'CreditCardOutline', renk: 'var(--color-tb-info)', zemin: 'var(--color-tb-info-subtle)' },
  { yontem: OdemeYontemi.Havale, simge: 'OfficeBuildingOutline', renk: 'var(--color-tb-warning)', zemin: 'var(--color-tb-warning-subtle)' },
] as const

function yontemKarti(y: OdemeYontemi) {
  return YONTEM_KARTLARI.find((k) => k.yontem === y) ?? YONTEM_KARTLARI[0]
}

const KUTU: React.CSSProperties = { border: '1px solid var(--color-tb-border)', borderRadius: 14 }
const BOLUM: React.CSSProperties = { fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'var(--color-tb-text-secondary)' }

export default function TahsilatPaneli({ secenek, bitir }: SatisDiyalogOzellikleri<TahsilatPanelSecenegi, TahsilatPanelSonucu>) {
  const { denetci, islem, sepet, cariliKip } = secenek
  const oturum = useOturum()
  const dovizAcik = oturum.modulAcik(FIRMA_MODULU.Doviz)
  const kurlar = denetci.kurlar.tanim
  const hesapKumesi = useMemo(() => tahsilatHesaplariKur(denetci.hesaplar, dovizAcik, kurlar), [denetci.hesaplar, dovizAcik, kurlar])
  const [ayar, setAyar] = useState(denetci.tahsilatFormAyari)
  const kasalar = kisaListe(hesapKumesi.kasalar, ayar.nakitHesaplar)
  const bankalar = kisaListe(hesapKumesi.bankalar, ayar.bankaHesaplar)
  const tumHesaplar = denetci.hesaplar

  const toplam = sepet.toplam
  const damga = sepet.tahsilat
  const musteri = sepet.musteri
  const carili = cariliKip || musteri !== null

  const ilkSatirlar = (): OdemeTaslagi[] => {
    if (damga) return []
    const kur = (yontem: OdemeYontemi, tl: Para) =>
      satirKur({
        yontem,
        tlTutar: tl,
        kasalar,
        bankalar,
        ayar,
        kullaniciVarsayilanKasa: oturum.kullanici.varsayilanKasaUid,
        etkinDoviz: denetci.etkinDoviz,
        dovizVar: dovizAcik && denetci.kurlar.kodlar.length > 0,
        kurlar,
      })
    if (sepet.askiOdemeNiyeti.length > 0) return sepet.askiOdemeNiyeti.map((n) => kur(niyetYontemi(n.tur), n.tutar))
    if (cariliKip || !toplam.pozitifMi()) return []
    return [kur(secenek.yontem, toplam)]
  }
  const [satirlar, setSatirlar] = useState<OdemeTaslagi[]>(ilkSatirlar)
  const [fisBas, setFisBas] = useState(false)
  const [mesgul, setMesgul] = useState<string | null>(null)
  const [bant, setBant] = useState<BantDurumu | null>(null)
  const toplamKutusu = useDegrade<HTMLDivElement>(sepet.iade ? 'amber' : 'bant')

  // Fiş bas kutusunun ön değeri kasa ayarındandır; okunamazsa kapalı kalır.
  useEffect(() => {
    let canli = true
    void (async () => {
      try {
        const a = await yazdirma().otomatikAyarlari()
        if (!canli) return
        setFisBas(a.fisOtomatikBas)
      } catch {
        // Ayar okunamadı: kutu kapalı kalır, satış etkilenmez.
      }
    })()
    return () => {
      canli = false
    }
  }, [])
  const bakiye = useQuery({
    queryKey: [...satisQk.musteriler(), 'bakiye', musteri?.uid ?? ''],
    queryFn: () => (musteri ? musteriBakiyesi(musteri) : Promise.resolve(null)),
    enabled: cariliKip && musteri !== null,
  })

  const odemeler = damga ? damga.odemeler : taslakOdemeleri(satirlar, tumHesaplar, kurlar)
  const ozet = tahsilatOzeti({ toplam, odemeler, cariliKip, carili, etkinDoviz: denetci.etkinDoviz, kurlar })

  const satirEkle = (yontem: OdemeYontemi) => {
    if (damga) return
    const kalan = tahsilatKalan(toplam, taslakOdemeleri(satirlar, tumHesaplar, kurlar))
    setSatirlar((s) => [
      ...s,
      satirKur({
        yontem,
        tlTutar: kalan,
        kasalar,
        bankalar,
        ayar,
        kullaniciVarsayilanKasa: oturum.kullanici.varsayilanKasaUid,
        etkinDoviz: denetci.etkinDoviz,
        dovizVar: dovizAcik && denetci.kurlar.kodlar.length > 0,
        kurlar,
      }),
    ])
  }
  const satirYaz = (kimlik: string, f: (s: OdemeTaslagi) => OdemeTaslagi) => setSatirlar((l) => l.map((s) => (s.kimlik === kimlik ? f(s) : s)))

  const formAyari = async () => {
    const yeni = await diyalogAc(TahsilatFormAyariDialog, {} as Record<string, never>)
    if (!yeni) return
    denetci.tahsilatFormAyari = yeni
    setAyar(yeni)
  }

  const musteriDegistir = async () => {
    const r = await diyalogAc(MusteriSecDialog, {
      musteriler: await musteriSecimiOku().catch(() => []),
      perakendeSecilebilir: false,
      musteriEkle: yeniMusteriEkleyici(),
    })
    if (!r?.secilen) return
    sepet.musteri = r.secilen as MusteriOzeti
    bitir({ tur: 'musteriDegisti' })
  }

  const tamamla = async () => {
    if (mesgul) return
    if (!damga) {
      const engel = tamamlamaDenetimi({
        toplam,
        odemeler,
        cariliKip,
        carili,
        etkinDoviz: denetci.etkinDoviz,
        kurlar,
        damgali: false,
        hesapsizSatir: satirlar.some((s) => (s.tutar?.pozitifMi() ?? false) && !s.hesapUid),
      })
      if (engel) {
        setBant({ mesaj: engel, onem: 'uyari' })
        return
      }
    }
    const tm = denetci.tamamlayici
    tm.alici = null
    tm.aciklama = ''
    tm.personelUid = ''
    tm.asamaDegisti = (m) => setMesgul(m)
    setMesgul(t('Tahsilat.Kaydediliyor'))
    setBant(null)
    const cariyeBorc = carili && !damga && ozet.kalan.pozitifMi() ? ozet.kalan : null
    try {
      const r = await tm.tamamla(sepet, odemeler, sepet.tahsilatAnahtari)
      if (r.basarili) {
        bitir({ tur: 'tamam', sonuc: r, cariyeBorc, cariAdi: musteri?.ad ?? '', fisBas })
        return
      }
      islem.asamaYaz(islem.asama)
      setBant({ mesaj: r.mesaj ?? t('Tahsilat.Hata'), onem: r.belirsiz ? 'uyari' : 'hata' })
    } catch (e) {
      setBant({ mesaj: hataMetni(e), onem: 'hata' })
    } finally {
      tm.asamaDegisti = null
      setMesgul(null)
    }
  }

  const baslik = cariliKip ? t('Tahsilat.MusteriBaslik') : sepet.iade ? t('Tahsilat.IadeBaslik') : t('Tahsilat.Baslik')
  const toplamEtiketi = cariliKip ? t('Tahsilat.SatisTutari') : sepet.iade ? t('Tahsilat.IadeTutari') : t('Tahsilat.Toplam')
  const dovizToplami = denetci.etkinDoviz !== 'TL' ? denetci.para(toplam) : null
  const kilitli = damga !== undefined
  const kalanTehlike = ozet.renk === 'tehlike'

  return (
    <Diyalog acik baslik={baslik} baslikSeridi={false} genislik={930} altSerit={false} dugmeler={{}} kabul={() => void tamamla()} vazgec={() => !mesgul && bitir(null)} dolgu="24px 28px">
      <div data-tahsilat-paneli="" style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 18, fontSize: 16 }}>
        <MesajBandi bant={bant} kapat={() => setBant(null)} style={{ borderRadius: 8 }} />

        {/* Toplam */}
        <div ref={toplamKutusu} style={{ borderRadius: 18, padding: '20px 28px', color: '#ffffff', display: 'flex', alignItems: 'center', gap: 18, boxShadow: '0 10px 24px -10px #0f172a80' }}>
          <span style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--color-kasa-beyaz-10)', display: 'grid', placeItems: 'center', flex: 'none' }}>
            <Simge ad={sepet.iade ? 'KeyboardReturn' : cariliKip ? 'AccountOutline' : 'CashRegister'} boyut={28} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.8, color: 'var(--color-kasa-beyaz-70)' }}>{toplamEtiketi.toLocaleUpperCase('tr-TR')}</div>
            {dovizToplami && <div style={{ marginTop: 4, fontSize: 15, fontWeight: 600, color: 'var(--color-kasa-beyaz-85)' }}>{dovizToplami}</div>}
          </div>
          <div data-tahsilat-toplam="" style={{ fontSize: 46, lineHeight: '54px', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
            {tlBicim(toplam)}
          </div>
        </div>

        {cariliKip && musteri && (
          <div style={{ ...KUTU, padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--color-tb-info-subtle)', color: 'var(--color-tb-info)', display: 'grid', placeItems: 'center', flex: 'none' }}>
              <Simge ad="AccountOutline" boyut={24} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 18, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{musteri.ad}</div>
              <div style={{ fontSize: 14, color: 'var(--color-tb-text-secondary)', fontFamily: 'var(--font-mono, monospace)' }}>{musteri.kod}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13, color: 'var(--color-tb-text-secondary)' }}>{t('Tahsilat.OncekiBakiye')}</div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{bakiyeMetni(Para.oku(bakiye.data ?? musteri.bakiye), t('Tahsilat.Borc'), t('Tahsilat.Alacak'))}</div>
            </div>
            <KasaDugme kip="kenarli" disabled={kilitli} onClick={() => void musteriDegistir()} style={{ height: 44, borderRadius: 10 }}>
              {t('Tahsilat.MusteriDegistir')}
            </KasaDugme>
          </div>
        )}

        {/* Ödeme yöntemi */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ ...BOLUM, flex: 1 }}>{t('Tahsilat.OdemeYontemi').toLocaleUpperCase('tr-TR')}</span>
            <button type="button" className="tahsilat-ayar" onClick={() => void formAyari()} title={t('TahsilatFormAyari.Baslik')} aria-label={t('TahsilatFormAyari.Baslik')}>
              <Simge ad="Tune" boyut={20} />
            </button>
          </div>
          {!kilitli && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
              {YONTEM_KARTLARI.map((k) => (
                <button key={k.yontem} type="button" className="tahsilat-yontem" data-yontem={k.yontem} onClick={() => satirEkle(k.yontem)}>
                  <span style={{ width: 44, height: 44, borderRadius: 12, background: k.zemin, color: k.renk, display: 'grid', placeItems: 'center', flex: 'none' }}>
                    <Simge ad={k.simge} boyut={24} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0, textAlign: 'left', fontSize: 17, fontWeight: 600 }}>{t(yontemAnahtari(k.yontem))}</span>
                  <Simge ad="Plus" boyut={20} style={{ color: 'var(--color-tb-text-secondary)' }} />
                </button>
              ))}
            </div>
          )}
          <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {kilitli &&
              damga.odemeler.map((o, i) => (
                <div key={i} style={{ ...KUTU, borderRadius: 12, padding: '12px 16px', fontSize: 16 }}>
                  {damgaSatiri(o, tumHesaplar)}
                </div>
              ))}
            {!kilitli &&
              satirlar.map((s) => (
                <OdemeSatiriGorunumu
                  key={s.kimlik}
                  satir={s}
                  hesaplar={s.yontem === OdemeYontemi.Nakit ? kasalar : bankalar}
                  tumHesaplar={tumHesaplar}
                  dovizler={dovizAcik ? denetci.kurlar.kodlar : []}
                  hesap={(h) => satirYaz(s.kimlik, (x) => hesapDegisti(x, h, kurlar))}
                  doviz={(d) => satirYaz(s.kimlik, (x) => dovizDegisti(x, d, kurlar))}
                  tutar={(p) => satirYaz(s.kimlik, (x) => tutarDegisti(x, p))}
                  sil={() => setSatirlar((l) => l.filter((x) => x.kimlik !== s.kimlik))}
                />
              ))}
          </div>
        </div>

        {/* Özet */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ ...KUTU, padding: '14px 20px', background: 'var(--color-tb-surface)', display: 'flex', alignItems: 'center' }}>
            <span style={{ flex: 1, fontSize: 15, color: 'var(--color-tb-text-secondary)' }}>{t('Tahsilat.Odenen')}</span>
            <span data-tahsilat-odenen="" style={{ fontSize: 24, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {tlBicim(ozet.odenen)}
            </span>
          </div>
          <div
            style={{
              borderRadius: 14,
              padding: '14px 20px',
              background: kalanTehlike ? 'var(--color-tb-danger-subtle)' : 'var(--color-tb-success-subtle)',
              color: kalanTehlike ? 'var(--color-tb-danger)' : 'var(--color-tb-success)',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <span style={{ flex: 1, fontSize: 15, fontWeight: 600 }}>{ozet.etiket.replace(/:\s*$/, '')}</span>
            <span data-tahsilat-kalan="" style={{ fontSize: 24, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {ozet.metin}
            </span>
          </div>
        </div>

        {/* Alt satır */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingTop: 18, borderTop: '1px solid var(--color-tb-divider)' }}>
          <div style={{ flex: 1, fontSize: 16 }}>
            <OnayKutusu isaretli={fisBas} degisti={setFisBas}>
              {t('Tahsilat.FisBas')}
            </OnayKutusu>
          </div>
          <KasaDugme kip="kenarli" disabled={mesgul !== null} onClick={() => bitir(null)} style={{ minWidth: 120, height: 52, borderRadius: 12, fontSize: 16 }}>
            {t('Musteri.Iptal')}
          </KasaDugme>
          <KasaDugme
            data-tahsilat-tamamla=""
            disabled={mesgul !== null}
            onClick={() => void tamamla()}
            style={{ minWidth: 220, height: 52, borderRadius: 12, fontSize: 17, background: '#059669', color: '#fff', border: 0, fontWeight: 700 }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Simge ad="Check" boyut={20} />
              {sepet.iade ? t('Tahsilat.IadeyiTamamla') : t('Tahsilat.SatisiTamamla')}
            </span>
          </KasaDugme>
        </div>
        <MesgulKatmani gorunur={mesgul !== null} ileti={mesgul ?? undefined} />
      </div>
    </Diyalog>
  )
}

function OdemeSatiriGorunumu({
  satir,
  hesaplar,
  tumHesaplar,
  dovizler,
  hesap,
  doviz,
  tutar,
  sil,
}: {
  satir: OdemeTaslagi
  hesaplar: readonly HesapOzeti[]
  tumHesaplar: readonly HesapOzeti[]
  dovizler: readonly string[]
  hesap: (h: HesapOzeti | null) => void
  doviz: (kod: string) => void
  tutar: (p: Para | null) => void
  sil: () => void
}) {
  const nakit = satir.yontem === OdemeYontemi.Nakit
  const secili = tumHesaplar.find((h) => h.uid === satir.hesapUid) ?? null
  const dovizKilitli = hesapDovizKilitli(secili)
  const hane = satirHanesi(satir)
  const k = yontemKarti(satir.yontem)
  return (
    <div
      data-odeme-satiri=""
      style={{
        border: '1px solid var(--color-tb-border)',
        borderLeft: `4px solid ${k.renk}`,
        borderRadius: 12,
        padding: '10px 12px 10px 14px',
        background: 'var(--color-tb-surface)',
        display: 'grid',
        gridTemplateColumns: '150px minmax(0, 1fr) auto 200px 44px',
        gap: 12,
        alignItems: 'center',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <span style={{ width: 32, height: 32, borderRadius: 9, background: k.zemin, color: k.renk, display: 'grid', placeItems: 'center', flex: 'none' }}>
          <Simge ad={k.simge} boyut={18} />
        </span>
        <span style={{ fontSize: 16, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t(yontemAnahtari(satir.yontem))}</span>
      </span>
      <KasaSecim
        olcu="form"
        ipucu={nakit ? t('Tahsilat.KasaSec') : t('Tahsilat.BankaSec')}
        secenekler={hesaplar.map((h) => ({ deger: h.uid, etiket: h.ad, metin: h.ad }))}
        deger={satir.hesapUid}
        degisti={(uid) => hesap(hesaplar.find((h) => h.uid === uid) ?? null)}
      />
      {dovizler.length > 0 ? (
        <KasaSecim
          olcu="form"
          disabled={dovizKilitli}
          secenekler={['TL', ...dovizler].map((k) => ({ deger: k, etiket: k }))}
          deger={satir.doviz.toUpperCase()}
          degisti={doviz}
          style={{ width: 96 }}
        />
      ) : (
        <span />
      )}
      <KasaAlan
        olcu="form"
        aria-label={t('Satis.Sutun.Tutar')}
        para={{
          deger: satir.tutar ? satir.tutar.metin() : null,
          degerDegisti: (d) => tutar(d === null || d === '' ? null : Para.oku(d)),
          hane,
          yalnizSayi: true,
          paraBirimi: satir.doviz.toUpperCase() === 'TL' ? undefined : satir.doviz.toUpperCase(),
        }}
      />
      <KasaDugme kip="acikYuzey" onClick={sil} aria-label={t('Tahsilat.SatirSil')} title={t('Tahsilat.SatirSil')} style={{ width: 44, height: 44, borderRadius: 10, color: 'var(--color-tb-danger)' }}>
        <Simge ad="TrashCanOutline" boyut={20} />
      </KasaDugme>
      {satir.cevrim && satir.doviz.toUpperCase() !== 'TL' && (
        <div style={{ gridColumn: '2 / span 4', fontSize: 13, color: 'var(--color-tb-text-secondary)' }}>
          {yabanciBicim(satir.doviz.toUpperCase(), satir.tutar ?? Para.SIFIR)} · {tlBicim(satir.cevrim.tl)}
        </div>
      )}
    </div>
  )
}
