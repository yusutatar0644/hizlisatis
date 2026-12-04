// MÜŞTERİLER (Hızlı Satış `MusterilerDialog`).
//
// - Liste penceresi: rozet + "Müşteriler" + "N kayıt", sağda yeşil Yeni Müşteri; araç çubuğunda arama (300 ms
//   gecikmeli sunucu araması), Tümü · Aktif · Pasif ve mavi Listele.
// - Izgara SUNUCUDA sayfalanır (100'lük): Kod · Ünvan · (gizli Resmi Adı) · Yetkili · Vergi No · Grup · Bölge · Cep Tel
//   · (gizli E-posta) · Bakiye (eksi kırmızı) · Risk Limiti · Döviz (yalnız döviz modülü açıkken, G69) · (gizli Şehir,
//   Sınıflandırma) · Durum. Süzgeç daralıp sayfa boşaldıysa başa dönülür.
// - Hareket paneli (araç çubuğunun altında, açılır menü yok): Tahsilat (Nakit · Kredi Kartı · Havale Al · Alacak
//   Dekontu) ve Ödeme (Nakit · Kredi Kartı · Havale Gönder · Borç Dekontu) düğmeleri; Ekstre arama satırındadır. Tek müşterilik işler
//   birden çok işaretlide "tek müşteriyle çalışır" der. Izgaranın işlem çubuğunda Sil (N) ve Düzelt (işaretli
//   satır varken) kalır. Fatura kesilmez: satış/iade faturası girişi yoktur (Y10).
// - Satıra dokunmak detayı LİSTENİN İÇİNDE açar (`MusteriDetayPaneli`); Esc ve Listeye Dön ızgaraya döner.
// Liste TanStack Query ile iner (G33); her yazımdan sonra `ao-musteriler` kökü tazelenir.
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { EylemDugmesi, HapSecici, KasaAlan, KasaSimgeleri, Simge, sor } from '@/bilesen'
import { defterSayisi } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import { ALACAK_DEKONTU, BORC_DEKONTU, HAVALE_AL, HAVALE_GONDER, KART_ODEME, KART_TAHSILAT, NAKIT_ODEME, NAKIT_TAHSILAT, cariHareketSimgesi } from '@/govde/arka-ofis/musteriler/cari-hareket'
import { musteriKartiCoz, yeniMusteriKarti, type MusteriKarti } from '@/govde/arka-ofis/musteriler/musteri-karti'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { ListePenceresi, WebIzgara, hataBandi, useArkaOfisIsi, type WebIzgaraSutunu } from '@/kabuk/arka-ofis/ortak'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t, type MetinAnahtari } from '@/metin'
import { SAYFA_BOYU, cariOzeti, musteriGetir, musteriSayfasi, musteriSil, type MusteriListeSatiri } from '@/tel/api/arka-ofis/musteriler/liste'
import { qk } from '@/tel/api/arka-ofis/musteriler/qk'
import type { Partner } from '@/tel/rpc/ticari/v1/cari/ortak_cari_pb'
import CariHareketPenceresi from './CariHareketPenceresi'
import EkstrePenceresi from './EkstrePenceresi'
import { MusteriDetayBasligi, MusteriDetayPaneli } from './MusteriDetayPaneli'
import MusteriKartiPenceresi from './MusteriKartiPenceresi'
import { cariHareketTurAdi } from './makbuz-basimi'

const CUBUK = { height: 40, minWidth: 0 } as const
const ARAMA_GECIKMESI = 300

const TAHSILAT_TURLERI: readonly number[] = [NAKIT_TAHSILAT, KART_TAHSILAT, HAVALE_AL, ALACAK_DEKONTU]
const ODEME_TURLERI: readonly number[] = [NAKIT_ODEME, KART_ODEME, HAVALE_GONDER, BORC_DEKONTU]

/** Hareket panelinin bir grubu: renkli başlık (Tahsilat / Ödeme) ve türlerin düğmeleri. Düğmenin metni kısa
 *  ad ("Nakit"), ipucu ve erişilebilir adı tam evrak türü adıdır ("Nakit Tahsilat"). */
function HareketGrubu({ baslik, simge, renk, turler, ac }: { baslik: string; simge: string; renk: string; turler: readonly number[]; ac: (tur: number) => void }) {
  return (
    <div
      data-hareket-grubu={baslik}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        flexWrap: 'wrap',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '0 6px 0 2px',
          fontSize: 13,
          fontWeight: 700,
          color: renk,
          whiteSpace: 'nowrap',
        }}
      >
        <Simge ad={simge} boyut={18} />
        {baslik}
      </span>
      {turler.map(tur => (
        <EylemDugmesi
          key={tur}
          data-hareket={tur}
          simge={cariHareketSimgesi(tur) as never}
          metin={t(`Musteriler.Menu.${tur}` as MetinAnahtari)}
          title={cariHareketTurAdi(tur)}
          aria-label={cariHareketTurAdi(tur)}
          onClick={() => ac(tur)}
          style={{
            ...CUBUK,
            padding: '0 12px',
            color: renk,
            borderColor: renk,
          }}
        />
      ))}
    </div>
  )
}

export default function MusterilerPenceresi({ kapat }: PencereOzellikleri) {
  const is = useArkaOfisIsi()
  const oturum = useOturum()
  const sorgu = useQueryClient()
  const dovizAcik = oturum.modulAcik(FIRMA_MODULU.Doviz)

  const [arama, setArama] = useState('')
  const [aranan, setAranan] = useState('')
  const [durum, setDurum] = useState(0)
  const [sayfa, setSayfa] = useState(1)
  const [secili, setSecili] = useState<string | null>(null)
  const seciliSatir = useRef<MusteriListeSatiri | null>(null)
  const [isaretli, setIsaretli] = useState<Set<string>>(new Set())
  const [detay, setDetay] = useState<MusteriListeSatiri | null>(null)
  const detayDegisti = useRef(false)
  const [kart, setKart] = useState<MusteriKarti | null>(null)
  const [hareket, setHareket] = useState<{
    musteri: MusteriListeSatiri
    tur: number
  } | null>(null)
  const [ekstre, setEkstre] = useState<MusteriListeSatiri | null>(null)
  const aramaKutusu = useRef<HTMLInputElement>(null)

  // Sunucu araması her tuşta gitmez: 300 ms sonra ilk sayfadan.
  useEffect(() => {
    const z = setTimeout(() => {
      setAranan(arama)
      setSayfa(1)
    }, ARAMA_GECIKMESI)
    return () => clearTimeout(z)
  }, [arama])

  const liste = useQuery({
    queryKey: qk.liste(aranan, durum, sayfa),
    queryFn: () => musteriSayfasi(aranan, durum, sayfa),
    placeholderData: keepPreviousData,
    retry: false,
  })
  const satirlar = useMemo(() => liste.data?.satirlar ?? [], [liste.data])
  const toplam = liste.data?.toplam ?? 0
  const { bantGoster } = is
  useEffect(() => {
    if (liste.error) bantGoster(hataBandi(liste.error).mesaj, 'hata')
  }, [liste.error, bantGoster])
  // Süzgeç daraldı ve sayfa boşaldıysa başa dön: boş ızgara görülmesin.
  useEffect(() => {
    if (!liste.isPlaceholderData && liste.data && liste.data.satirlar.length === 0 && liste.data.toplam > 0 && sayfa > 1) setSayfa(1)
  }, [liste.data, liste.isPlaceholderData, sayfa])

  // İşaretli satırlar (kutular); kutu yoksa imlecin satırı — ızgaranın "N seçili" sayısıyla aynı.
  const isaretliler = useMemo(() => {
    const kutulu = satirlar.filter(m => isaretli.has(m.uid))
    if (kutulu.length > 0) return kutulu
    const imlec = satirlar.find(m => m.uid === secili)
    return imlec ? [imlec] : []
  }, [satirlar, isaretli, secili])

  useEffect(() => aramaKutusu.current?.focus(), [])

  const tazele = () => sorgu.invalidateQueries({ queryKey: qk.kok })

  /** Tek satırlık işin müşterisi: tam BİR satır işaretli olmalı. */
  const tek = (): MusteriListeSatiri | null => {
    if (isaretliler.length > 1) {
      bantGoster(t('Musteriler.TekSatir', isaretliler.length), 'bilgi')
      return null
    }
    const m = isaretliler[0] ?? null
    return is.secimVarMi(m) ? m : null
  }

  const listele = () => {
    setAranan(arama)
    if (aranan === arama) void liste.refetch()
  }

  // ── Detay ──
  const detayAc = (s: MusteriListeSatiri | null) => {
    if (!s || detay) return
    detayDegisti.current = false
    is.bantKapat()
    setDetay(s)
  }

  const listeyeDon = () => {
    if (!detay) return
    const uid = detay.uid
    setDetay(null)
    is.bantKapat()
    setSecili(uid)
    if (detayDegisti.current) void tazele()
    setTimeout(() => aramaKutusu.current?.focus(), 0)
  }

  // ── Kart ──
  /** Kart formu (yeni ya da düzenleme); taban sunucudaki karttır, liste satırı değil. */
  const kartAc = async (s: MusteriListeSatiri | null) => {
    if (!s) {
      setKart(yeniMusteriKarti())
      return
    }
    let p: Partner | null = null
    if (!(await is.calistir(async () => (p = await musteriGetir(s.uid))))) return
    if (!p) {
      bantGoster(t('Musteriler.Bulunamadi'), 'hata')
      return
    }
    setKart(musteriKartiCoz(p))
  }

  const kartKapandi = async (sonuc: Partner | null) => {
    setKart(null)
    if (!sonuc) return
    bantGoster(t('Musteriler.Kaydedildi', sonuc.name ?? ''), 'basari')
    detayDegisti.current = true
    await tazele()
  }

  // ── Sil ──
  const sil = async () => {
    const secilenler = isaretliler
    if (!is.secimVarMi(secilenler[0] ?? null)) return
    const soru = secilenler.length === 1 ? t('Musteriler.SilSoru', secilenler[0].unvan) : t('Musteriler.TopluSilSoru', secilenler.length)
    if (!(await sor(t('Musteriler.Sil'), soru))) return
    let silinen = 0
    const hatalar: string[] = []
    await is.calistir(async () => {
      for (const m of secilenler) {
        try {
          await musteriSil(m.uid)
          silinen++
        } catch (e) {
          hatalar.push(`${m.unvan}: ${hataBandi(e).mesaj}`)
        }
      }
    })
    if (hatalar.length === 0) bantGoster(secilenler.length === 1 ? t('Musteriler.Silindi', secilenler[0].unvan) : t('Musteriler.TopluSilindi', silinen), 'basari')
    else bantGoster([t('Musteriler.TopluSilKismi', silinen, hatalar.length), ...hatalar].join('\n'), 'uyari')
    if (silinen === 0) return
    setIsaretli(new Set())
    await tazele()
  }

  // ── Tahsilat / Ödeme / Ekstre ──
  const hareketAc = (tur: number) => {
    const m = tek()
    if (m) setHareket({ musteri: m, tur })
  }
  const hareketKapandi = async (belgeNo: string | null) => {
    const acik = hareket
    setHareket(null)
    if (belgeNo === null || !acik) return
    bantGoster(t('CariHareket.Kaydedildi', cariHareketTurAdi(acik.tur), belgeNo), 'basari')
    await tazele()
  }

  const ekstreAc = () => {
    const m = tek()
    if (m) setEkstre(m)
  }

  // ── Izgara ──
  const tutarMetni = (p: MusteriListeSatiri['bakiye']) => (p ? defterSayisi(p, 2) : '—')
  const metinSutunu = (kimlik: keyof MusteriListeSatiri & string, baslik: MetinAnahtari, genislik: number, gizli = false): WebIzgaraSutunu<MusteriListeSatiri> => ({
    kimlik,
    baslik: t(baslik),
    deger: m => m[kimlik] as string,
    metin: m => m[kimlik] as string,
    genislik,
    gizli,
  })
  const sutunlar: WebIzgaraSutunu<MusteriListeSatiri>[] = [
    metinSutunu('kod', 'Musteri.Kod', 130),
    metinSutunu('unvan', 'CariHesap.Sutun.Unvan', 260),
    metinSutunu('resmiAd', 'CariHesap.Sutun.ResmiAd', 240, true),
    metinSutunu('yetkili', 'CariHesap.Sutun.Yetkili', 170),
    metinSutunu('vergiNo', 'CariHesap.Sutun.VergiNo', 150),
    metinSutunu('grupAdi', 'Hesaplar.Sutun.Grup', 150),
    metinSutunu('bolge', 'CariHesap.Sutun.Bolge', 140),
    metinSutunu('cepTel', 'CariHesap.Sutun.CepTel', 150),
    metinSutunu('email', 'Musteri.Email', 200, true),
    {
      kimlik: 'bakiye',
      baslik: t('Musteri.Bakiye'),
      para: true,
      genislik: 140,
      metin: m => tutarMetni(m.bakiye),
      deger: m => (
        <span
          style={{
            color: m.bakiye?.negatifMi() ? 'var(--tb-danger)' : undefined,
          }}
        >
          {tutarMetni(m.bakiye)}
        </span>
      ),
    },
    {
      kimlik: 'riskLimiti',
      baslik: t('CariHesap.Sutun.RiskLimiti'),
      para: true,
      genislik: 140,
      metin: m => tutarMetni(m.riskLimiti),
      deger: m => tutarMetni(m.riskLimiti),
    },
    ...(dovizAcik ? [metinSutunu('doviz', 'Rapor.Doviz', 90)] : []),
    metinSutunu('sehir', 'CariHesap.Sutun.Sehir', 140, true),
    metinSutunu('siniflandirma', 'CariHesap.Sutun.Siniflandirma', 140, true),
    {
      kimlik: 'durumu',
      baslik: t('Hesaplar.Sutun.Durum'),
      genislik: 100,
      metin: m => t(m.aktif ? 'Hesaplar.Aktif' : 'Hesaplar.Pasif'),
      deger: m => (
        <span
          style={{
            borderRadius: 6,
            padding: '2px 8px',
            background: m.aktif ? 'var(--tb-success-subtle)' : 'var(--tb-surface-sunken)',
            color: m.aktif ? 'var(--tb-success)' : 'var(--tb-text-secondary)',
          }}
        >
          {t(m.aktif ? 'Hesaplar.Aktif' : 'Hesaplar.Pasif')}
        </span>
      ),
    },
  ]

  // Satıra dokunmak detayı açar (C# RowClicked); kutu ve düğmeler açmaz.
  const satirTiklandi = (e: MouseEvent<HTMLDivElement>) => {
    const hedef = e.target as HTMLElement
    if (!hedef.closest('[role="row"].izgara-satir') || hedef.closest('button, input')) return
    detayAc(seciliSatir.current)
  }

  const n = isaretliler.length
  const secimEylemleri = (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      {n > 0 && (
        <>
          <EylemDugmesi
            simge={KasaSimgeleri.Cop}
            metin={n > 1 ? t('Musteriler.SilSayili', n) : t('Musteriler.Sil')}
            style={{
              ...CUBUK,
              color: 'var(--tb-danger)',
              borderColor: 'var(--tb-danger)',
            }}
            onClick={() => void sil()}
          />
          <EylemDugmesi
            simge="PencilOutline"
            metin={t('Musteriler.Duzenle')}
            style={CUBUK}
            onClick={() => {
              const m = tek()
              if (m) void kartAc(m)
            }}
          />
        </>
      )}
    </div>
  )

  const hareketPaneli = (
    <div
      data-hareket-paneli=""
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        flexWrap: 'wrap',
        marginTop: 10,
      }}
    >
      <HareketGrubu baslik={t('Musteriler.Tahsilat')} simge="ArrowBottomLeft" renk="var(--tb-success)" turler={TAHSILAT_TURLERI} ac={hareketAc} />
      <span
        aria-hidden
        style={{
          width: 1,
          alignSelf: 'stretch',
          background: 'var(--tb-divider)',
        }}
      />
      <HareketGrubu baslik={t('Musteriler.Odeme')} simge="ArrowTopRight" renk="var(--tb-danger)" turler={ODEME_TURLERI} ac={hareketAc} />
    </div>
  )

  const aracCubugu = (
    <div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto auto auto',
          columnGap: 8,
          alignItems: 'center',
        }}
      >
        <KasaAlan
          ref={aramaKutusu}
          aria-label={t('CariHesap.MusteriAra')}
          ipucu={t('CariHesap.MusteriAra')}
          solIcerik={
            <Simge
              ad={KasaSimgeleri.Ara}
              boyut={20}
              style={{
                margin: '0 8px 0 14px',
                color: 'var(--color-kasa-metin-ikincil)',
                pointerEvents: 'none',
              }}
            />
          }
          value={arama}
          onChange={e => setArama(e.target.value)}
        />
        <HapSecici
          secenekler={[t('Hesaplar.Tumu'), t('Hesaplar.Aktif'), t('Hesaplar.Pasif')]}
          secili={durum}
          degisti={d => {
            setDurum(d)
            setSayfa(1)
          }}
          buyuk
        />
        <EylemDugmesi simge="History" metin={t('Musteriler.Ekstre')} style={{ minWidth: 120 }} onClick={ekstreAc} />
        <EylemDugmesi simge={KasaSimgeleri.Ara} metin={t('Musteriler.Listele')} tur="secili" onClick={listele} />
      </div>
      {hareketPaneli}
    </div>
  )

  return (
    <ListePenceresi
      genislik={1240}
      yukseklik={720}
      baslik={t('Musteriler.Baslik')}
      simge={KasaSimgeleri.Musteriler}
      altBaslik=""
      kayitSayisi={toplam}
      ozelBaslik={detay ? <MusteriDetayBasligi satir={detay} /> : undefined}
      eylemler={
        detay ? (
          <>
            <EylemDugmesi simge="PencilOutline" metin={t('CariHesap.Duzenle')} title={t('CariHesap.DuzenleIpucu')} tur="onay" onClick={() => void kartAc(detay)} />
            <EylemDugmesi simge={KasaSimgeleri.SolOk} metin={t('CariHesap.ListeyeDon')} title={t('CariHesap.ListeyeDonIpucu')} onClick={listeyeDon} />
          </>
        ) : (
          <EylemDugmesi simge={KasaSimgeleri.Arti} metin={t('Musteriler.Yeni')} tur="onay" onClick={() => void kartAc(null)} />
        )
      }
      aracCubugu={detay ? undefined : aracCubugu}
      kapat={() => (detay ? !is.mesgul && listeyeDon() : kapat())}
      is={is}
    >
      {detay ? (
        <MusteriDetayPaneli
          key={detay.uid}
          satir={detay}
          is={is}
          degisti={() => {
            detayDegisti.current = true
          }}
        />
      ) : (
        <div
          style={{ display: 'flex', flex: '1 1 auto', minHeight: 0 }}
          onClick={satirTiklandi}
          onKeyDown={e => {
            // Aramada ↓ ya da Enter imleci listeye verir (C# ListeyeGec).
            if ((e.key === 'ArrowDown' || e.key === 'Enter') && e.target === aramaKutusu.current && satirlar.length > 0) {
              e.preventDefault()
              setSecili(s => s ?? satirlar[0].uid)
            }
          }}
        >
          <WebIzgara
            veri={satirlar}
            sutunlar={sutunlar}
            satirKimligi={m => m.uid}
            secili={secili}
            seciliDegisti={(k, s) => {
              seciliSatir.current = s
              setSecili(k)
            }}
            etkinlestir={m => detayAc(m)}
            coklu={isaretli}
            cokluDegisti={setIsaretli}
            secimEylemleri={secimEylemleri}
            sayfalama={{
              sayfa,
              toplam,
              sayfaBoyu: SAYFA_BOYU,
              sayfaIstendi: setSayfa,
            }}
            dosyaAdi="musteriler"
            aria-label={t('Musteriler.Baslik')}
          />
        </div>
      )}
      {kart && <MusteriKartiPenceresi kart={kart} kapat={s => void kartKapandi(s)} />}
      {hareket && <CariHareketPenceresi musteri={cariOzeti(hareket.musteri)} evrakTuru={hareket.tur} kapat={b => void hareketKapandi(b)} />}
      {ekstre && <EkstrePenceresi musteri={cariOzeti(ekstre)} kapat={() => setEkstre(null)} />}
    </ListePenceresi>
  )
}
