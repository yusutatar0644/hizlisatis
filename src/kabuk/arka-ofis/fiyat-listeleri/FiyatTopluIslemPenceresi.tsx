// TOPLU İŞLEM (Hızlı Satış `FiyatTopluIslemDialog`, 700×680) — bir listede çok ürüne birden: formül ata ·
// net sabitle · iskonto öner · ana satırı sil. İskonto önerisi fiyatı değiştirmez (G10/G61); ana satırı sil
// kademe ve dönem satırlarını bırakır. Kategori kapsamı alt kategorileri de kapsar.
//
// ÖNİZLEME KAPISI zorunludur: önce Önizle (hiçbir şey yazılmaz), sonra Uygula. Form önizlenen formdan
// ayrılınca (imza) önizleme bayatlar ve Uygula yeniden önizleme ister. Uygulama iş kuyruğunda koşar
// (B14): iş kuyruklanır, bitişi beklenir; başarısız iş nedeniyle bantta kalır, pencere açık kalır.
// Açılışta imleç formülde; Enter (Uygula etkinken) uygular, Esc vazgeçer.
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { EylemDugmesi, Izgara, KasaAlan, KasaSecim, TAMAM_IPTAL, type IzgaraSutunu } from '@/bilesen'
import { t } from '@/metin'
import { FormAlani, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import type { FiyatListesiTanimi } from '@/govde/arka-ofis/fiyat-listeleri/fiyat-listesi'
import { fiyatBicimi, iskontoOraniMetni } from '@/govde/arka-ofis/fiyat-listeleri/iskonto-orani'
import {
  IS_BASARISIZ,
  YUVARLAMALAR,
  isEtkilenen,
  ornekIskontoMetni,
  topluGecerli,
  topluImza,
  topluIstegi,
  type FiyatTopluFormu,
  type FiyatTopluIslemi,
  type FiyatTopluKapsami,
  type FiyatTopluOrnegi,
  type FiyatTopluSonucu,
} from '@/govde/arka-ofis/fiyat-listeleri/toplu-islem'
import { kategoriTamAd } from '@/govde/arka-ofis/kategoriler/kategori'
import { fiyatTopluKuyrukla, fiyatTopluOnizle, isBekle } from '@/tel/api/arka-ofis/fiyat-listeleri/fiyat-listesi'
import { kategoriler, qk as kategoriQk } from '@/tel/api/arka-ofis/kategoriler/kategori'
import { AciklamaliPencere, Ton } from '../kategoriler/pencere-parcalari'
import { Not, Sutun } from './FiyatListesiKartiPenceresi'

const MONO = { fontFamily: 'Consolas, Menlo, monospace' } as const
const trSayi = (n: number) => n.toLocaleString('tr-TR')

export interface FiyatTopluIslemPenceresiOzellikleri {
  liste: FiyatListesiTanimi
  /** Çalışma sayfasında seçili ürünler — "Seçili ürünler" kapsamı. */
  secili: readonly string[]
  /** null = vazgeçildi; metin = başarı iletisi (çalışma sayfasının bandına). */
  kapat: (sonuc: string | null) => void
  /** İş kuyruğunu sorma aralığı (ms) — test beklemesin diye kısaltılır. */
  isAraligi?: number
}

const ISLEM_METNI: Record<FiyatTopluIslemi, Parameters<typeof t>[0]> = {
  formul: 'FiyatToplu.IslemFormul',
  sabitle: 'FiyatToplu.IslemSabitle',
  iskonto: 'FiyatToplu.IslemIskonto',
  miras: 'FiyatToplu.IslemMiras',
}

/** Çerçeveli bilgi/uyarı notu (setin renkli kenarlı açıklama kutusu). */
function NotKutusu({ renk, children, ...veri }: { renk: string; children: string; [k: `data-${string}`]: string }) {
  return (
    <div {...veri} style={{ borderRadius: 8, border: `1px solid ${renk}`, padding: '8px 12px', fontSize: 12, overflowWrap: 'anywhere' }}>
      {children}
    </div>
  )
}

const kodSutunu: IzgaraSutunu<FiyatTopluOrnegi> = { kimlik: 'kod', baslik: t('FiyatToplu.Sutun.Kod'), genislik: 120, deger: o => o.kod }
const adSutunu = (genislik: number): IzgaraSutunu<FiyatTopluOrnegi> => ({ kimlik: 'ad', baslik: t('FiyatToplu.Sutun.Urun'), genislik, deger: o => o.ad })
const FIYAT_SUTUNLARI: IzgaraSutunu<FiyatTopluOrnegi>[] = [
  kodSutunu,
  adSutunu(260),
  { kimlik: 'eski', baslik: t('FiyatToplu.Sutun.Eski'), genislik: 110, para: true, deger: o => <Ton ton="soluk">{fiyatBicimi(o.eskiFiyat)}</Ton> },
  { kimlik: 'yeni', baslik: t('FiyatToplu.Sutun.Yeni'), genislik: 110, para: true, deger: o => <Ton kalin>{fiyatBicimi(o.yeniFiyat)}</Ton> },
]
// İskonto işleminde fiyat değişmez: tek fiyat sütunu ve eski/yeni öneri; boş öneri "liste" yazar.
const ISKONTO_SUTUNLARI: IzgaraSutunu<FiyatTopluOrnegi>[] = [
  kodSutunu,
  adSutunu(190),
  { kimlik: 'fiyat', baslik: t('FiyatToplu.Sutun.Fiyat'), genislik: 100, para: true, deger: o => <Ton ton="soluk">{fiyatBicimi(o.yeniFiyat)}</Ton> },
  { kimlik: 'eskiIskonto', baslik: t('FiyatToplu.Sutun.EskiIskonto'), genislik: 90, para: true, deger: o => <Ton ton="soluk">{ornekIskontoMetni(o.eskiIskonto)}</Ton> },
  { kimlik: 'yeniIskonto', baslik: t('FiyatToplu.Sutun.YeniIskonto'), genislik: 90, para: true, deger: o => <Ton kalin>{ornekIskontoMetni(o.yeniIskonto)}</Ton> },
]

export default function FiyatTopluIslemPenceresi({ liste, secili, kapat, isAraligi = 1500 }: FiyatTopluIslemPenceresiOzellikleri) {
  const is = useArkaOfisIsi()
  const [form, setForm] = useState<FiyatTopluFormu>(() => ({
    kapsam: secili.length > 0 ? 'secili' : 'tumu',
    kategoriUid: '',
    seciliUrunler: secili,
    islem: 'formul',
    formul: '',
    tutar: false,
    deger: '',
    yuvarlama: 0,
    iskonto: '',
  }))
  const [onizleme, setOnizleme] = useState<{ sonuc: FiyatTopluSonucu; imza: string } | null>(null)
  const kategoriSorgu = useQuery({ queryKey: kategoriQk.liste(), queryFn: kategoriler })
  const yaz = <K extends keyof FiyatTopluFormu>(k: K, v: FiyatTopluFormu[K]) => setForm(f => ({ ...f, [k]: v }))

  // Bayatlık olaydan değil İMZADAN okunur: sonuç yalnız önizlendiği formla yaşar.
  const sonuc = onizleme && onizleme.imza === topluImza(form) ? onizleme.sonuc : null
  const gecerli = topluGecerli(form)
  const etkilenen = sonuc?.onizleme ? sonuc.etkilenen : 0
  const uygulanabilir = gecerli && !is.mesgul && sonuc !== null && sonuc.onizleme && sonuc.etkilenen > 0

  const onizle = async () => {
    if (!gecerli || is.mesgul) return
    const f = form
    let s: FiyatTopluSonucu | null = null
    const tamam = await is.calistir(async () => {
      s = await fiyatTopluOnizle(topluIstegi(f, liste.uid))
    })
    if (!tamam || s === null) return
    const r: FiyatTopluSonucu = s
    setOnizleme({ sonuc: r, imza: topluImza(f) })
    is.bantGoster(
      r.atlanan > 0 ? t('FiyatToplu.EtkilenecekAtlanacak', r.etkilenen, r.atlanan) : t('FiyatToplu.Etkilenecek', r.etkilenen),
      'bilgi',
    )
  }

  const uygula = async () => {
    if (is.mesgul) return
    if (!uygulanabilir) {
      is.bantGoster(t('FiyatToplu.OnceOnizle'), 'uyari')
      return
    }
    let ileti: string | null = null
    await is.tekYazim(async () => {
      try {
        const isUid = await fiyatTopluKuyrukla(topluIstegi(form, liste.uid))
        const d = await isBekle(isUid, isAraligi)
        if (d.durum === IS_BASARISIZ) {
          is.bantGoster(t('FiyatToplu.Basarisiz', d.hata.length > 0 ? d.hata : t('FiyatToplu.BilinmeyenHata')), 'hata')
          return
        }
        ileti = t('FiyatToplu.Guncellendi', isEtkilenen(d.sonucJson))
      } catch (e) {
        is.bantGoster(t('FiyatToplu.Basarisiz', e instanceof Error ? e.message : String(e)), 'hata')
      }
    })
    if (ileti !== null) kapat(ileti)
  }

  const kapsamSecenekleri: { deger: FiyatTopluKapsami; etiket: string; devreDisi?: boolean }[] = [
    { deger: 'secili', etiket: t('FiyatToplu.KapsamSecili', secili.length), devreDisi: secili.length === 0 },
    { deger: 'kategori', etiket: t('FiyatToplu.KapsamKategori') },
    { deger: 'tumu', etiket: t('FiyatToplu.KapsamTumu') },
  ]
  const kategoriSecenekleri = [
    { deger: '', etiket: t('FiyatToplu.KategoriSec') },
    ...(kategoriSorgu.data ?? []).map(k => ({ deger: k.uid, etiket: kategoriTamAd(k) })),
  ]
  const iskontoIpucu = liste.listeIskontosu !== null ? t('FiyatToplu.IskontoIpucuListe', iskontoOraniMetni(liste.listeIskontosu)) : t('FiyatToplu.IskontoIpucu')

  let sonucBasligi = ''
  if (sonuc) {
    sonucBasligi = t(sonuc.onizleme ? 'FiyatToplu.OnizlemeBaslik' : 'FiyatToplu.SonucBaslik', trSayi(sonuc.etkilenen))
    if (sonuc.atlanan > 0) sonucBasligi += t('FiyatToplu.Atlandi', trSayi(sonuc.atlanan))
  }

  return (
    <AciklamaliPencere
      baslik={t('FiyatToplu.Baslik', liste.ad)}
      aciklama={t('FiyatToplu.Aciklama')}
      kapat={() => kapat(null)}
      is={is}
      genislik={700}
      yukseklik={680}
      dugmeler={TAMAM_IPTAL}
      tamamMetni={t('FiyatToplu.Uygula', trSayi(etkilenen))}
      tamamEtkin={uygulanabilir}
      kabul={() => void uygula()}
      altIcerik={<EylemDugmesi metin={t('FiyatToplu.Onizle')} disabled={!gecerli || is.mesgul} onClick={() => void onizle()} />}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginRight: 4 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 12 }}>
          <FormAlani etiket={t('FiyatToplu.Kapsam')}>
            <KasaSecim olcu="form" secenekler={kapsamSecenekleri} deger={form.kapsam} degisti={v => yaz('kapsam', v)} aria-label={t('FiyatToplu.Kapsam')} />
          </FormAlani>
          <FormAlani etiket={t('FiyatToplu.Islem')}>
            <KasaSecim
              olcu="form"
              secenekler={(['formul', 'sabitle', 'iskonto', 'miras'] as const).map(i => ({ deger: i, etiket: t(ISLEM_METNI[i]) }))}
              deger={form.islem}
              degisti={v => yaz('islem', v)}
              aria-label={t('FiyatToplu.Islem')}
            />
          </FormAlani>
        </div>
        {form.kapsam === 'kategori' && (
          <FormAlani etiket={t('FiyatToplu.Kategori')}>
            <KasaSecim olcu="form" secenekler={kategoriSecenekleri} deger={form.kategoriUid} degisti={v => yaz('kategoriUid', v)} aria-label={t('FiyatToplu.Kategori')} />
          </FormAlani>
        )}
        {form.islem === 'formul' && (
          <Sutun>
            <FormAlani etiket={t('FiyatToplu.Formul')}>
              <KasaAlan olcu="form" data-ilk-odak="" value={form.formul} ipucu={t('FiyatToplu.FormulIpucu')} onChange={e => yaz('formul', e.target.value)} style={MONO} aria-label={t('FiyatToplu.Formul')} />
            </FormAlani>
            <Not>{t('FiyatToplu.FormulNotu')}</Not>
          </Sutun>
        )}
        {form.islem === 'iskonto' && (
          <>
            <Sutun>
              <FormAlani etiket={t('FiyatToplu.Iskonto')}>
                <KasaAlan olcu="form" value={form.iskonto} ipucu={iskontoIpucu} onChange={e => yaz('iskonto', e.target.value)} style={{ ...MONO, textAlign: 'right' }} aria-label={t('FiyatToplu.Iskonto')} />
              </FormAlani>
              <Not>{t('FiyatToplu.IskontoNotu')}</Not>
            </Sutun>
            <NotKutusu renk="var(--tb-info)" data-iskonto-bilgi="">
              {t('FiyatToplu.IskontoBilgi')}
            </NotKutusu>
          </>
        )}
        {form.islem === 'sabitle' && (
          <>
            <Sutun>
              <FormAlani etiket={t('FiyatToplu.Ayar')}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <KasaSecim
                    olcu="form"
                    secenekler={[
                      { deger: false, etiket: t('FiyatToplu.Yuzde') },
                      { deger: true, etiket: t('FiyatToplu.Tutar') },
                    ]}
                    deger={form.tutar}
                    degisti={v => yaz('tutar', v)}
                    style={{ width: 120, flex: '0 0 auto' }}
                    aria-label={t('FiyatToplu.Ayar')}
                  />
                  <KasaAlan olcu="form" value={form.deger} ipucu={t('FiyatToplu.DegerIpucu')} onChange={e => yaz('deger', e.target.value)} kutuStili={{ flex: '1 1 auto' }} style={{ textAlign: 'right' }} aria-label={t('FiyatToplu.DegerIpucu')} />
                </div>
              </FormAlani>
              <FormAlani etiket={t('FiyatToplu.Yuvarlama')}>
                <KasaSecim
                  olcu="form"
                  secenekler={YUVARLAMALAR.map(y => ({ deger: y.deger, etiket: y.ad }))}
                  deger={form.yuvarlama}
                  degisti={v => yaz('yuvarlama', v)}
                  aria-label={t('FiyatToplu.Yuvarlama')}
                />
              </FormAlani>
            </Sutun>
            <NotKutusu renk="var(--tb-warning)" data-sabitle-uyari="">
              {t('FiyatToplu.SabitleUyari')}
            </NotKutusu>
          </>
        )}
        {form.islem === 'miras' && (
          <NotKutusu renk="var(--tb-warning)" data-miras-uyari="">
            {t('FiyatToplu.MirasUyari')}
          </NotKutusu>
        )}
        {sonuc && (
          <div data-sonuc="" style={{ borderRadius: 8, border: '1px solid var(--tb-border)', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span data-sonuc-baslik="" style={{ fontSize: 12, fontWeight: 600 }}>
                {sonucBasligi}
              </span>
              <span style={{ fontSize: 11, opacity: 0.7 }}>{sonuc.ornekler.length < sonuc.etkilenen ? t('FiyatToplu.IlkOrnek', trSayi(sonuc.ornekler.length)) : ''}</span>
            </div>
            {sonuc.ornekler.length > 0 && (
              <div style={{ height: Math.min(220, 36 + sonuc.ornekler.length * 32), display: 'flex', flexDirection: 'column' }}>
                <Izgara
                  veri={sonuc.ornekler}
                  sutunlar={form.islem === 'iskonto' ? ISKONTO_SUTUNLARI : FIYAT_SUTUNLARI}
                  satirKimligi={o => o.urunUid}
                  secili={null}
                  seciliDegisti={() => undefined}
                  yogunluk="sik"
                  aria-label={sonucBasligi}
                  style={{ flex: '1 1 auto', minHeight: 0 }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </AciklamaliPencere>
  )
}
