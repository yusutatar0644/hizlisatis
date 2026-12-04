// KASALAR / BANKALAR (Hızlı Satış `HesaplarDialog`; seçenek `kasa` | `banka`).
//
// - Liste penceresi: rozet + "Kasalar" + "Kasa hesapları ve nakit kartları · N kayıt", sağda yeşil Yeni Kasa; araç
//   çubuğunda arama, alan seçici (200; tüm alanlar, kod, ad, grup; bankada IBAN), Tümü · Aktif · Pasif ve Yenile.
// - Izgara: Kod · Ad · Grup Adı · (bankada Kapsam ve gizli IBAN) · Açıklama · Bakiye · Döviz (yalnız döviz modülü
//   açıkken, G69) · Durum. Bakiye sunucunun defter toplamıdır (G41), okunamazsa "—" (G32).
// - İşlem çubuğu: Sil (N) ve Düzelt (işaretli satır varken), Virman · Giriş Dekontu · Çıkış Dekontu (tek işaretli
//   hesapla — birden çoksa "tek hesapla çalışır" der).
// - Satıra dokunmak detayı LİSTENİN İÇİNDE açar (`HesapDetayPaneli`); Esc ve Listeye Dön ızgaraya döner.
// Liste sunucudan TanStack Query ile iner (G33); her yazımdan sonra `ao-hesaplar` kökü tazelenir.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { EylemDugmesi, HapSecici, KasaAlan, KasaSecim, KasaSimgeleri, Simge, sor } from '@/bilesen'
import { hesaplariSuz, type AramaAlani } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import { hesapKartiCoz, yeniHesapKarti, type HesapKarti, type HesapTuru } from '@/govde/arka-ofis/hesaplar/hesap-karti'
import { paraMetni } from '@/govde/ortak/bicim'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { ListePenceresi, WebIzgara, hataBandi, useArkaOfisIsi, type WebIzgaraSutunu } from '@/kabuk/arka-ofis/ortak'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import { hesapKaydiGetir, hesaplariListele, hesapSil, paraHanesi, qk, type HesapListeSatiri } from '@/tel/api/arka-ofis/hesaplar/hesaplar'
import { HesapDetayBasligi, HesapDetayPaneli } from './HesapDetayPaneli'
import HesapHareketPenceresi, { VirmanPenceresi, hareketSimgesi, hareketTurAdi, type HesapHareketTuru } from './HesapHareketPenceresi'
import HesapKartiPenceresi from './HesapKartiPenceresi'

const CUBUK = { height: 44, minWidth: 0 } as const

export default function HesaplarPenceresi({ kapat, secenek }: PencereOzellikleri<'kasa' | 'banka'>) {
  const tur: HesapTuru = secenek === 'banka' ? 'banka' : 'kasa'
  const kasa = tur === 'kasa'
  const is = useArkaOfisIsi()
  const oturum = useOturum()
  const sorgu = useQueryClient()
  const dovizAcik = oturum.modulAcik(FIRMA_MODULU.Doviz)

  const [arama, setArama] = useState('')
  const [alan, setAlan] = useState<AramaAlani>('tumu')
  const [durum, setDurum] = useState(0)
  const [secili, setSecili] = useState<string | null>(null)
  const seciliSatir = useRef<HesapListeSatiri | null>(null)
  const [isaretli, setIsaretli] = useState<Set<string>>(new Set())
  const [detay, setDetay] = useState<HesapListeSatiri | null>(null)
  const detayDegisti = useRef(false)
  const [kart, setKart] = useState<{ kart: HesapKarti; detaydan: boolean } | null>(null)
  const [hareket, setHareket] = useState<{ hesap: HesapListeSatiri; tur: HesapHareketTuru } | null>(null)
  const aramaKutusu = useRef<HTMLInputElement>(null)

  const liste = useQuery({ queryKey: qk.liste(tur), queryFn: () => hesaplariListele(tur), retry: false })
  const tumu = useMemo(() => liste.data ?? [], [liste.data])
  const { bantGoster } = is
  useEffect(() => {
    if (liste.error) bantGoster(hataBandi(liste.error).mesaj, 'hata')
  }, [liste.error, bantGoster])
  const gorunen = useMemo(() => hesaplariSuz(tumu, arama, alan, durum, !kasa), [tumu, arama, alan, durum, kasa])
  // İşaretli satırlar (kutular); kutu yoksa imlecin satırı — ızgaranın "N seçili" sayısıyla aynı.
  const isaretliler = useMemo(() => {
    const kutulu = gorunen.filter(h => isaretli.has(h.uid))
    if (kutulu.length > 0) return kutulu
    const imlec = gorunen.find(h => h.uid === secili)
    return imlec ? [imlec] : []
  }, [gorunen, isaretli, secili])

  useEffect(() => aramaKutusu.current?.focus(), [])

  const tazele = () => sorgu.invalidateQueries({ queryKey: qk.kok })

  /** Tek satırlık işin hesabı: tam BİR satır işaretli olmalı. */
  const tek = (): HesapListeSatiri | null => {
    if (isaretliler.length > 1) {
      bantGoster(t('Hesaplar.TekSatir', isaretliler.length), 'bilgi')
      return null
    }
    const h = isaretliler[0] ?? null
    return is.secimVarMi(h) ? h : null
  }

  const detayAc = (s: HesapListeSatiri | null) => {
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

  /** Kart düzenlemesi sunucunun TAM kaydından kurulur. */
  const kartAc = async (s: HesapListeSatiri | null, detaydan = false) => {
    if (!s) {
      setKart({ kart: yeniHesapKarti(), detaydan })
      return
    }
    let k: HesapKarti | null = null
    let bulunamadi = false
    const ok = await is.calistir(async () => {
      const kayit = await hesapKaydiGetir(tur, s.uid)
      if (kayit) k = hesapKartiCoz(kayit)
      else bulunamadi = true
    })
    if (!ok) return
    if (bulunamadi || !k) {
      bantGoster(t('Hesaplar.Bulunamadi'), 'hata')
      return
    }
    setKart({ kart: k, detaydan })
  }

  const kartKapandi = async (kaydedildi: boolean) => {
    const acik = kart
    setKart(null)
    if (!kaydedildi || !acik) return
    bantGoster(t('Hesaplar.Kaydedildi'), 'basari')
    await tazele()
    // Detaydan düzenlendiyse detay güncel kayıtla yeniden açılır.
    if (acik.detaydan && detay) {
      const guncel = (await sorgu.fetchQuery({ queryKey: qk.liste(tur), queryFn: () => hesaplariListele(tur) })).find(h => h.uid === detay.uid)
      setDetay(guncel ?? null)
    }
  }

  const sil = async () => {
    const secilenler = isaretliler
    if (!is.secimVarMi(secilenler[0] ?? null)) return
    const soru = secilenler.length === 1 ? t('Hesaplar.SilSoru', secilenler[0].ad) : t('Hesaplar.TopluSilSoru', secilenler.length)
    if (!(await sor(t('Hesaplar.Sil'), soru))) return
    let silinen = 0
    const hatalar: string[] = []
    await is.calistir(async () => {
      for (const h of secilenler) {
        try {
          await hesapSil(tur, h.uid)
          silinen++
        } catch (e) {
          hatalar.push(`${h.ad}: ${hataBandi(e).mesaj}`)
        }
      }
    })
    if (hatalar.length === 0) bantGoster(secilenler.length === 1 ? t('Hesaplar.Silindi', secilenler[0].ad) : t('Hesaplar.TopluSilindi', silinen), 'basari')
    else bantGoster([t('Hesaplar.TopluSilKismi', silinen, hatalar.length), ...hatalar].join('\n'), 'uyari')
    if (silinen === 0) return
    setIsaretli(new Set())
    await tazele()
  }

  const hareketAc = (h: HesapHareketTuru) => {
    const s = tek()
    if (s) setHareket({ hesap: s, tur: h })
  }

  const hareketKapandi = async (belgeNo: string | null) => {
    const acik = hareket
    setHareket(null)
    if (belgeNo === null || !acik) return
    bantGoster(t('Hesaplar.HareketKaydedildi', hareketTurAdi(acik.tur), belgeNo), 'basari')
    await tazele()
  }

  const bakiyeMetni = (h: HesapListeSatiri) => (h.bakiye ? paraMetni(h.bakiye.yuvarla(paraHanesi(h.paraKodu)), paraHanesi(h.paraKodu)) : '—')

  const sutunlar: WebIzgaraSutunu<HesapListeSatiri>[] = [
    { kimlik: 'kod', baslik: t(kasa ? 'Hesaplar.Sutun.KasaKodu' : 'Hesaplar.Sutun.BankaKodu'), deger: h => h.kod, metin: h => h.kod, genislik: 130 },
    { kimlik: 'ad', baslik: t(kasa ? 'Hesaplar.Sutun.KasaAdi' : 'Hesaplar.Sutun.HesapAdi'), deger: h => h.ad, metin: h => h.ad, genislik: 220 },
    { kimlik: 'grup', baslik: t('Hesaplar.Sutun.Grup'), deger: h => h.grup, metin: h => h.grup, genislik: 160 },
    ...(kasa
      ? []
      : ([
          {
            kimlik: 'kapsam',
            baslik: t('Hesaplar.Sutun.Kapsam'),
            genislik: 110,
            metin: h => t(h.ortak ? 'Hesaplar.Ortak' : 'Hesaplar.Magazanin'),
            deger: h => (
              <span
                style={{
                  borderRadius: 6,
                  padding: '2px 8px',
                  background: h.ortak ? 'var(--tb-accent-subtle)' : undefined,
                  color: h.ortak ? 'var(--tb-accent)' : 'var(--tb-text-secondary)',
                }}
              >
                {t(h.ortak ? 'Hesaplar.Ortak' : 'Hesaplar.Magazanin')}
              </span>
            ),
          },
          { kimlik: 'iban', baslik: t('CariHesap.Sutun.Iban'), deger: h => h.iban, metin: h => h.iban, genislik: 220, gizli: true },
        ] satisfies WebIzgaraSutunu<HesapListeSatiri>[])),
    { kimlik: 'aciklama', baslik: t('Hesaplar.Sutun.Aciklama'), deger: h => h.aciklama, metin: h => h.aciklama, genislik: 260 },
    {
      kimlik: 'bakiye',
      baslik: t('Hesaplar.Sutun.Bakiye'),
      para: true,
      genislik: 140,
      metin: bakiyeMetni,
      deger: h => <span style={{ color: h.bakiye?.negatifMi() ? 'var(--tb-danger)' : undefined }}>{bakiyeMetni(h)}</span>,
    },
    ...(dovizAcik ? [{ kimlik: 'doviz', baslik: t('Rapor.Doviz'), deger: (h: HesapListeSatiri) => h.doviz, metin: (h: HesapListeSatiri) => h.doviz, genislik: 80 }] : []),
    {
      kimlik: 'aktif',
      baslik: t('Hesaplar.Sutun.Durum'),
      genislik: 110,
      metin: h => t(h.aktif ? 'Hesaplar.Aktif' : 'Hesaplar.Pasif'),
      deger: h => (
        <span
          style={{
            borderRadius: 6,
            padding: '2px 8px',
            background: h.aktif ? 'var(--tb-success-subtle)' : 'var(--tb-surface-sunken)',
            color: h.aktif ? 'var(--tb-success)' : 'var(--tb-text-secondary)',
          }}
        >
          {t(h.aktif ? 'Hesaplar.Aktif' : 'Hesaplar.Pasif')}
        </span>
      ),
    },
  ]

  const alanSecenekleri: Array<{ deger: AramaAlani; metin: string }> = [
    { deger: 'tumu', metin: t('CariHesap.TumAlanlar') },
    { deger: 'kod', metin: t(kasa ? 'Hesaplar.Sutun.KasaKodu' : 'Hesaplar.Sutun.BankaKodu') },
    { deger: 'ad', metin: t(kasa ? 'Hesaplar.Sutun.KasaAdi' : 'Hesaplar.Sutun.HesapAdi') },
    { deger: 'grup', metin: t('CariHesap.Alan.Grup') },
    ...(kasa ? [] : [{ deger: 'iban' as const, metin: t('CariHesap.Sutun.Iban') }]),
  ]

  // Satıra dokunmak detayı açar (C# RowClicked); kutu ve düğmeler açmaz.
  const satirTiklandi = (e: MouseEvent<HTMLDivElement>) => {
    const hedef = e.target as HTMLElement
    if (!hedef.closest('[role="row"].izgara-satir') || hedef.closest('button, input')) return
    detayAc(seciliSatir.current)
  }

  const n = isaretliler.length
  const secimEylemleri = (
    <>
      {n > 0 && (
        <>
          <EylemDugmesi
            simge={KasaSimgeleri.Cop}
            metin={n > 1 ? t('Hesaplar.SilSayili', n) : t('Hesaplar.Sil')}
            style={{ ...CUBUK, color: 'var(--tb-danger)', borderColor: 'var(--tb-danger)' }}
            onClick={() => void sil()}
          />
          <EylemDugmesi
            simge="PencilOutline"
            metin={t('Hesaplar.Duzelt')}
            style={CUBUK}
            onClick={() => {
              const h = tek()
              if (h) void kartAc(h)
            }}
          />
        </>
      )}
      <EylemDugmesi simge={hareketSimgesi('virman')} metin={t('Hesaplar.Virman')} style={CUBUK} onClick={() => hareketAc('virman')} />
      <EylemDugmesi simge={hareketSimgesi('giris')} metin={t('Hesaplar.GirisDekontu')} style={CUBUK} onClick={() => hareketAc('giris')} />
      <EylemDugmesi simge={hareketSimgesi('cikis')} metin={t('Hesaplar.CikisDekontu')} style={CUBUK} onClick={() => hareketAc('cikis')} />
    </>
  )

  const aracCubugu = (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto', columnGap: 8, alignItems: 'center' }}>
      <KasaAlan
        ref={aramaKutusu}
        aria-label={t(kasa ? 'Hesaplar.AraKasa' : 'Hesaplar.AraBanka')}
        ipucu={t(kasa ? 'Hesaplar.AraKasa' : 'Hesaplar.AraBanka')}
        solIcerik={<Simge ad={KasaSimgeleri.Ara} boyut={20} style={{ margin: '0 8px 0 14px', color: 'var(--color-kasa-metin-ikincil)', pointerEvents: 'none' }} />}
        value={arama}
        onChange={e => setArama(e.target.value)}
      />
      <KasaSecim
        style={{ width: 200 }}
        aria-label={t('CariHesap.TumAlanlar')}
        secenekler={alanSecenekleri.map(a => ({ deger: a.deger, etiket: a.metin, metin: a.metin }))}
        deger={alan}
        degisti={setAlan}
      />
      <HapSecici secenekler={[t('Hesaplar.Tumu'), t('Hesaplar.Aktif'), t('Hesaplar.Pasif')]} secili={durum} degisti={setDurum} buyuk />
      <EylemDugmesi
        simge={KasaSimgeleri.Yenile}
        metin={t('CariHesap.Yenile')}
        tur="secili"
        onClick={() => {
          setIsaretli(new Set())
          void tazele()
        }}
      />
    </div>
  )

  return (
    <ListePenceresi
      genislik={1240}
      yukseklik={720}
      baslik={t(kasa ? 'Hesaplar.Kasalar' : 'Hesaplar.Bankalar')}
      simge={kasa ? KasaSimgeleri.Kasalar : KasaSimgeleri.Bankalar}
      altBaslik={t(kasa ? 'Hesaplar.AltBaslik.Kasa' : 'Hesaplar.AltBaslik.Banka')}
      kayitSayisi={tumu.length}
      ozelBaslik={detay ? <HesapDetayBasligi satir={detay} tur={tur} /> : undefined}
      eylemler={
        detay ? (
          <>
            <EylemDugmesi simge="PencilOutline" metin={t('CariHesap.Duzenle')} title={t('CariHesap.DuzenleIpucu')} onClick={() => void kartAc(detay, true)} />
            <EylemDugmesi simge={KasaSimgeleri.SolOk} metin={t('CariHesap.ListeyeDon')} title={t('CariHesap.ListeyeDonIpucu')} onClick={listeyeDon} />
          </>
        ) : (
          <EylemDugmesi simge={KasaSimgeleri.Arti} metin={t(kasa ? 'Hesaplar.YeniKasa' : 'Hesaplar.YeniBanka')} tur="onay" onClick={() => void kartAc(null)} />
        )
      }
      aracCubugu={detay ? undefined : aracCubugu}
      kapat={() => (detay ? !is.mesgul && listeyeDon() : kapat())}
      is={is}
    >
      {detay ? (
        <HesapDetayPaneli
          key={detay.uid}
          satir={detay}
          tur={tur}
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
            if ((e.key === 'ArrowDown' || e.key === 'Enter') && e.target === aramaKutusu.current && gorunen.length > 0) {
              e.preventDefault()
              setSecili(s => s ?? gorunen[0].uid)
            }
          }}
        >
          <WebIzgara
            veri={gorunen}
            sutunlar={sutunlar}
            satirKimligi={h => h.uid}
            secili={secili}
            seciliDegisti={(k, s) => {
              seciliSatir.current = s
              setSecili(k)
            }}
            etkinlestir={h => detayAc(h)}
            coklu={isaretli}
            cokluDegisti={setIsaretli}
            secimEylemleri={<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{secimEylemleri}</div>}
            dosyaAdi={kasa ? 'kasalar' : 'bankalar'}
            aria-label={t(kasa ? 'Hesaplar.Kasalar' : 'Hesaplar.Bankalar')}
          />
        </div>
      )}
      {kart && <HesapKartiPenceresi tur={tur} kart={kart.kart} kapat={k => void kartKapandi(k)} />}
      {hareket &&
        (hareket.tur === 'virman' ? (
          <VirmanPenceresi hesap={hareket.hesap} kapat={b => void hareketKapandi(b)} />
        ) : (
          <HesapHareketPenceresi hesap={hareket.hesap} tur={hareket.tur} kapat={b => void hareketKapandi(b)} />
        ))}
    </ListePenceresi>
  )
}
