// FİYAT LİSTESİ ÇALIŞMA SAYFASI (Hızlı Satış `FiyatListesiCalismaDialog`, liste penceresi) — seçili
// listede TÜM ürünlerin fiyat durumu. Başlık: rozet + liste seçici + özet; eylemler Yenile ve Toplu
// İşlem (seçili sayısıyla). Araç çubuğu: Dönem · Durum şeridi (geçersiz listede uyarı), arama, KDV
// görünümü ve durum süzgeci (Tümü/Miras/Tanımsız/Formül/Özel sayılarıyla).
//
// İSTEMCİ FİYAT ÇÖZMEZ (G2/G10): liste fiyatı ve KDV görünümünün üç değeri sunucudan gelir; burada
// yalnız SEÇİLİR (G5). Tanımsız üründe liste fiyatı boştur. Satıra tıklamak fiyat satırı kartını açar,
// "↺" satırı siler (liste formülü varsa o geçerli olur). Hiç liste yoksa tek kısayol liste tanımlamaktır.
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { bugun, EylemDugmesi, HapSecici, KasaSecim, KasaSimgeleri, Simge } from '@/bilesen'
import { t } from '@/metin'
import { ListePenceresi, WebIzgara, hataBandi, useArkaOfisIsi, type WebIzgaraSutunu } from '@/kabuk/arka-ofis/ortak'
import { donemEtiketi, durumMetni, ilkSecim, listeGecerli, seciciAdi } from '@/govde/arka-ofis/fiyat-listeleri/fiyat-listesi'
import {
  durumGorunumu,
  durumSay,
  FIYAT_SATIR_DURUMLARI,
  gosterilenFiyat,
  hesaplanamadi,
  KDV_GORUNUMLERI,
  satirDurumu,
  satirIskontoMetni,
  satirIskontosu,
  satirSuz,
  type FiyatSatiri,
  type FiyatSatirDurumu,
} from '@/govde/arka-ofis/fiyat-listeleri/fiyat-satiri'
import { fiyatBicimi } from '@/govde/arka-ofis/fiyat-listeleri/iskonto-orani'
import { fiyatListeleri, fiyatSatirlari, fiyatSatirSil, qk } from '@/tel/api/arka-ofis/fiyat-listeleri/fiyat-listesi'
import { AramaKutusu, Ton, izgarayaGec, useSorguBandi, type HucreTonu } from '../kategoriler/pencere-parcalari'
import { HucreDugmesi } from './hucre-dugmesi'
import FiyatListesiKartiPenceresi from './FiyatListesiKartiPenceresi'
import FiyatSatiriPenceresi, { type FiyatSatiriSonucu } from './FiyatSatiriPenceresi'
import FiyatTopluIslemPenceresi from './FiyatTopluIslemPenceresi'

export interface FiyatListesiCalismaPenceresiOzellikleri {
  /** İlk açılışta seçilecek liste; yoksa ilk aktif liste. */
  ilkListeUid?: string | null
  kapat: () => void
}

const DURUM_TONU: Record<FiyatSatirDurumu, HucreTonu> = { ozel: 'basari', formul: 'bilgi', tanimsiz: 'uyari', miras: 'soluk' }

function SeritParcasi({ etiket, deger }: { etiket: string; deger: string }) {
  return (
    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
      <span style={{ color: 'var(--color-kasa-metin-ikincil)' }}>{etiket}</span>
      <span>{deger}</span>
    </span>
  )
}

export default function FiyatListesiCalismaPenceresi({ ilkListeUid, kapat }: FiyatListesiCalismaPenceresiOzellikleri) {
  const qc = useQueryClient()
  const is0 = useArkaOfisIsi()
  const listelerSorgu = useQuery({ queryKey: qk.listeler(), queryFn: fiyatListeleri })
  const listeler = listelerSorgu.data ?? []
  const [listeUid, setListeUid] = useState<string | null>(null)
  const satirSorgu = useQuery({ queryKey: qk.satirlar(listeUid ?? ''), queryFn: () => fiyatSatirlari(listeUid!), enabled: listeUid !== null })
  const hataMetni = (m: string) => t('FiyatCalisma.Yuklenemedi', m)
  const is1 = useSorguBandi(is0, listelerSorgu, hataMetni)
  const is = useSorguBandi(is1, satirSorgu, hataMetni)

  const [arama, setArama] = useState('')
  const [kdvSira, setKdvSira] = useState(0)
  const [durumSira, setDurumSira] = useState(0)
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [coklu, setCoklu] = useState<Set<string>>(new Set())
  const [satirKarti, setSatirKarti] = useState<FiyatSatiri | null>(null)
  const [toplu, setToplu] = useState(false)
  const [listeKarti, setListeKarti] = useState(false)
  const izgaraKabi = useRef<HTMLDivElement>(null)
  const basilan = useRef<FiyatSatiri | null>(null)
  const istenen = useRef<string | null>(ilkListeUid ?? null)

  // Listeler inince (ya da seçili liste silinince) seçim: önceki, istenen, ilk aktif, ilki.
  useEffect(() => {
    if (!listelerSorgu.isSuccess) return
    if (listeUid !== null && listeler.some(l => l.uid === listeUid)) return
    const s = ilkSecim(listeler, istenen.current)
    istenen.current = null
    setListeUid(s?.uid ?? null)
  }, [listelerSorgu.isSuccess, listeler, listeUid])

  const liste = listeler.find(l => l.uid === listeUid) ?? null
  const satirlar = listeUid !== null ? (satirSorgu.data ?? []) : []
  const yuklendi = listelerSorgu.isSuccess && (listeUid === null || satirSorgu.isSuccess || satirSorgu.isError)
  const sayilar = durumSay(satirlar)
  const durum: FiyatSatirDurumu | null = durumSira === 0 ? null : (FIYAT_SATIR_DURUMLARI[durumSira - 1] ?? null)
  const gorunen = satirSuz(satirlar, durum, arama)
  const kdv = KDV_GORUNUMLERI[kdvSira] ?? 'orijinal'
  const secili = gorunen.find(s => s.urunUid === seciliUid) ?? null
  const seciliUrunler = satirlar.filter(s => coklu.has(s.urunUid)).map(s => s.urunUid)
  const listeYok = listelerSorgu.isSuccess && listeler.length === 0
  const altPencereAcik = satirKarti !== null || toplu || listeKarti

  const listeDegisti = (uid: string) => {
    setListeUid(uid)
    setCoklu(new Set())
    setSeciliUid(null)
  }

  const yenile = () => void qc.invalidateQueries({ queryKey: qk.kok })
  const satirlariTazele = () => Promise.all([qc.invalidateQueries({ queryKey: qk.satirlar(listeUid ?? '') }), qc.invalidateQueries({ queryKey: qk.listeler() })])

  const satirSil = async (s: FiyatSatiri) => {
    if (!liste || !s.satirVar) return
    let hata: unknown = null
    await is.tekYazim(async () => {
      try {
        await fiyatSatirSil(liste.uid, s.urunUid)
      } catch (e) {
        hata = e
      }
    })
    if (hata) {
      is.bantGoster(t('FiyatCalisma.SatirSilinemedi', hataBandi(hata).mesaj), 'hata')
      return
    }
    await satirlariTazele()
    is.bantGoster(t('FiyatCalisma.SatirSilindi', s.kod), 'basari')
  }

  const satirKartiKapandi = async (s: FiyatSatiriSonucu) => {
    setSatirKarti(null)
    if (!s.degisti) return
    await satirlariTazele()
    if (s.mesaj) is.bantGoster(s.mesaj, 'basari')
  }

  const sutunlar: WebIzgaraSutunu<FiyatSatiri>[] = [
    { kimlik: 'kod', baslik: t('FiyatCalisma.Sutun.Kod'), genislik: 130, metin: s => s.kod, deger: s => s.kod },
    { kimlik: 'ad', baslik: t('FiyatCalisma.Sutun.UrunAdi'), genislik: 300, metin: s => s.ad, deger: s => s.ad },
    {
      kimlik: 'kartFiyati',
      baslik: t('FiyatCalisma.Sutun.KartFiyati'),
      genislik: 120,
      para: true,
      metin: s => (s.kartFiyati ? fiyatBicimi(s.kartFiyati) : ''),
      deger: s => <Ton ton="soluk">{s.kartFiyati ? fiyatBicimi(s.kartFiyati) : ''}</Ton>,
    },
    {
      kimlik: 'durum',
      baslik: t('FiyatCalisma.Sutun.Durum'),
      genislik: 160,
      metin: s => durumGorunumu(s, liste?.varsayilanFormul),
      deger: s => {
        const d = satirDurumu(s)
        return (
          <Ton ton={DURUM_TONU[d]} kalin={d === 'ozel' || d === 'formul'}>
            {durumGorunumu(s, liste?.varsayilanFormul)}
          </Ton>
        )
      },
    },
    {
      kimlik: 'formul',
      baslik: t('FiyatCalisma.Sutun.Formul'),
      genislik: 140,
      metin: s => (hesaplanamadi(s) ? t('FiyatCalisma.FormulHatasi', s.formul, s.formulHatasi) : s.formul),
      deger: s => (
        <Ton ton={hesaplanamadi(s) ? 'uyari' : 'bilgi'}>{hesaplanamadi(s) ? t('FiyatCalisma.FormulHatasi', s.formul, s.formulHatasi) : s.formul}</Ton>
      ),
    },
    {
      kimlik: 'listeFiyati',
      baslik: t('FiyatCalisma.Sutun.ListeFiyati'),
      genislik: 130,
      para: true,
      metin: s => {
        const p = gosterilenFiyat(s, kdv)
        return p ? fiyatBicimi(p) : ''
      },
      deger: s => {
        const p = gosterilenFiyat(s, kdv)
        return (
          <Ton ton={hesaplanamadi(s) ? 'uyari' : s.satirVar ? undefined : 'soluk'} kalin={hesaplanamadi(s) || s.satirVar}>
            {p ? fiyatBicimi(p) : ''}
          </Ton>
        )
      },
    },
    {
      kimlik: 'ustuCizili',
      baslik: t('FiyatCalisma.Sutun.UstuCizili'),
      genislik: 110,
      para: true,
      metin: s => (s.karsilastirmaFiyati ? fiyatBicimi(s.karsilastirmaFiyati) : ''),
      deger: s => <Ton ton="soluk">{s.karsilastirmaFiyati ? fiyatBicimi(s.karsilastirmaFiyati) : ''}</Ton>,
    },
    {
      kimlik: 'iskonto',
      baslik: t('FiyatCalisma.Sutun.Iskonto'),
      genislik: 100,
      metin: s => satirIskontoMetni(s, liste),
      deger: s => {
        const kendi = satirIskontosu(s, liste)?.genel === false
        return (
          <Ton ton={kendi ? undefined : 'soluk'} kalin={kendi}>
            {satirIskontoMetni(s, liste)}
          </Ton>
        )
      },
    },
    {
      kimlik: 'duzenle',
      baslik: '',
      genislik: 48,
      hiza: 'orta',
      boyutlanir: false,
      deger: s => <HucreDugmesi simge="PencilOutline" ipucu={t('tb.Common.Edit')} tik={() => setSatirKarti(s)} />,
    },
    {
      kimlik: 'sil',
      baslik: '',
      genislik: 48,
      hiza: 'orta',
      boyutlanir: false,
      deger: s => (s.satirVar ? <HucreDugmesi simge="Restore" ipucu={t('FiyatCalisma.SatiriSilIpucu')} tehlike tik={() => void satirSil(s)} /> : null),
    },
  ]

  const aramaTusu = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    if (e.key !== 'ArrowDown' && e.key !== 'Enter') return
    if (izgarayaGec(izgaraKabi.current, gorunen, secili !== null, s => setSeciliUid(s.urunUid))) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const satirTiklandi = (e: MouseEvent<HTMLDivElement>) => {
    const hedef = e.target as HTMLElement
    const s = basilan.current
    basilan.current = null
    if (!s || altPencereAcik || hedef.closest('[data-hucre-dugmesi]') || hedef.closest('input') || !hedef.closest('[role="row"]')) return
    if (hedef.closest('[role="columnheader"]')) return
    setSatirKarti(s)
  }

  const sayi = (n: number) => String(n)
  const ozet = t('FiyatCalisma.Ozet', sayi(satirlar.length), sayi(sayilar.ozel), sayi(sayilar.formul), sayi(sayilar.miras), sayi(sayilar.tanimsiz))

  return (
    <>
      <ListePenceresi
        genislik={1240}
        yukseklik={760}
        baslik={t('FiyatCalisma.Baslik')}
        simge={KasaSimgeleri.FiyatListeleri}
        kapat={kapat}
        is={is}
        ozelBaslik={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--tb-accent-subtle)', display: 'grid', placeItems: 'center', flex: 'none' }}>
              <Simge ad={KasaSimgeleri.FiyatListeleri} boyut={18} style={{ color: 'var(--tb-accent)' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ width: 320, fontWeight: 600, fontSize: 15 }}>
                <KasaSecim
                  olcu="form"
                  secenekler={listeler.map(l => ({ deger: l.uid, etiket: seciciAdi(l) }))}
                  deger={listeUid}
                  degisti={listeDegisti}
                  ipucu={t('FiyatCalisma.ListeIpucu')}
                  aria-label={t('FiyatCalisma.ListeIpucu')}
                />
              </div>
              <div data-ozet="" style={{ fontSize: 12, margin: '4px 0 0 2px', color: 'var(--tb-text-secondary)' }}>
                {ozet}
              </div>
            </div>
          </div>
        }
        eylemler={
          <>
            <EylemDugmesi simge={KasaSimgeleri.Esitle} metin={t('FiyatListeleri.Yenile')} onClick={yenile} />
            <EylemDugmesi
              tur="secili"
              simge={KasaSimgeleri.Hesap}
              metin={seciliUrunler.length > 0 ? t('FiyatCalisma.TopluIslemSecili', seciliUrunler.length) : t('FiyatCalisma.TopluIslem')}
              disabled={liste === null || is.mesgul}
              onClick={() => liste && setToplu(true)}
            />
          </>
        }
        aracCubugu={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {liste && (
              <div
                data-serit=""
                style={{ borderRadius: 8, border: '1px solid var(--tb-border)', background: 'var(--tb-surface-sunken)', padding: '8px 12px', display: 'flex', flexWrap: 'wrap', columnGap: 24, rowGap: 6 }}
              >
                <SeritParcasi etiket={t('FiyatCalisma.DonemEtiket')} deger={donemEtiketi(liste)} />
                <SeritParcasi etiket={t('FiyatCalisma.DurumEtiket')} deger={durumMetni(liste)} />
                {!listeGecerli(liste, bugun()) && (
                  <span data-gecersiz="" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 13, color: 'var(--tb-warning)' }}>
                    <Simge ad="AlertOutline" boyut={16} />
                    <span>{t('FiyatCalisma.GecersizUyari')}</span>
                  </span>
                )}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 1fr) auto auto auto', columnGap: 8, alignItems: 'center' }}>
              <AramaKutusu data-ilk-odak="" value={arama} ipucu={t('FiyatCalisma.AraIpucu')} onChange={e => setArama(e.target.value)} onKeyDown={aramaTusu} aria-label={t('FiyatCalisma.AraIpucu')} />
              <span style={{ fontSize: 13, marginLeft: 8, color: 'var(--color-kasa-metin-ikincil)' }}>{t('FiyatCalisma.Kdv')}</span>
              <HapSecici
                buyuk
                secenekler={[t('FiyatCalisma.KdvOrijinal'), t('FiyatCalisma.KdvDahil'), t('FiyatCalisma.KdvHaric')]}
                ipuclari={[t('FiyatCalisma.KdvOrijinalIpucu'), t('FiyatCalisma.KdvDahilIpucu'), t('FiyatCalisma.KdvHaricIpucu')]}
                secili={kdvSira}
                degisti={setKdvSira}
              />
              <HapSecici
                buyuk
                style={{ marginLeft: 8 }}
                secenekler={[
                  t('FiyatCalisma.Tumu', sayi(satirlar.length)),
                  t('FiyatCalisma.Miras', sayi(sayilar.miras)),
                  t('FiyatCalisma.Tanimsiz', sayi(sayilar.tanimsiz)),
                  t('FiyatCalisma.Formul', sayi(sayilar.formul)),
                  t('FiyatCalisma.Ozel', sayi(sayilar.ozel)),
                ]}
                ipuclari={[undefined, undefined, t('FiyatCalisma.TanimsizIpucu'), undefined, undefined]}
                secili={durumSira}
                degisti={setDurumSira}
              />
            </div>
          </div>
        }
      >
        {listeYok ? (
          <div data-liste-yok="" style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <Simge ad={KasaSimgeleri.Urunler} boyut={40} style={{ opacity: 0.4 }} />
            <div style={{ opacity: 0.7 }}>{t('FiyatCalisma.Bos')}</div>
            <EylemDugmesi simge={KasaSimgeleri.Ayarlar} metin={t('FiyatCalisma.ListeTanimla')} onClick={() => setListeKarti(true)} />
          </div>
        ) : (
          <div ref={izgaraKabi} onClick={satirTiklandi} style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <WebIzgara
              veri={gorunen}
              sutunlar={sutunlar}
              satirKimligi={s => s.urunUid}
              secili={secili?.urunUid ?? null}
              seciliDegisti={(uid, s) => {
                setSeciliUid(uid)
                basilan.current = s
              }}
              etkinlestir={s => !altPencereAcik && setSatirKarti(s)}
              coklu={coklu}
              cokluDegisti={setCoklu}
              dosyaAdi="fiyat-listesi"
              aria-label={t('FiyatCalisma.Baslik')}
              bos={
                yuklendi ? (
                  <div data-bos="" style={{ opacity: 0.7, textAlign: 'center', padding: 24 }}>
                    {t('FiyatCalisma.AramaBos')}
                  </div>
                ) : null
              }
            />
          </div>
        )}
      </ListePenceresi>
      {satirKarti && liste && <FiyatSatiriPenceresi liste={liste} satir={satirKarti} kapat={s => void satirKartiKapandi(s)} />}
      {toplu && liste && (
        <FiyatTopluIslemPenceresi
          liste={liste}
          secili={seciliUrunler}
          kapat={async sonuc => {
            setToplu(false)
            if (sonuc === null) return
            setCoklu(new Set())
            await satirlariTazele()
            if (sonuc) is.bantGoster(sonuc, 'basari')
          }}
        />
      )}
      {listeKarti && (
        <FiyatListesiKartiPenceresi
          liste={null}
          kapat={() => setListeKarti(false)}
          kaydedildi={async yeni => {
            setListeKarti(false)
            istenen.current = yeni.uid
            setListeUid(null)
            await qc.invalidateQueries({ queryKey: qk.kok })
          }}
        />
      )}
    </>
  )
}

