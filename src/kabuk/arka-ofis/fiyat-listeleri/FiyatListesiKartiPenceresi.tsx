// FİYAT LİSTESİ KARTI (Hızlı Satış `FiyatListesiKartiDialog`, 640×780 yeni / 640×900 düzenleme, en az
// 560×560) — liste TANIMI ekle/düzenle. Setin alt bandı kapalıdır; düğmeler içerikte (Vazgeç · yeşil
// Ekle/Kaydet). Metin kutusunda Enter kaydeder (tarih ve ödeme koşulu kutuları hariç); Esc vazgeçer.
//
// - Liste iskontosu: varsayılan formül boşken bilgi notu ve "Kart fiyatını kullan (formül: s)" önerisi.
// - Hızlı Satışta göster: en çok 5 liste; dolu ise anahtar kapalıdır. Altıncı işaretin sunucu reddi
//   alan hatası KODUYLA okunur (G35) ve anahtarın altında görünür. SESSİZ KAYIP BEKÇİSİ: işareti
//   tanımayan sunucu alanı atıp "kaydedildi" derse pencere açık kalır ve neden söylenir.
// - Mağazaya özel: yalnız yeni listede (G71); düzenlemede kapsam notu.
// - Düzenlemede Ödeme Koşulu Fiyatları şeridi: koşul formülü kutudan çıkınca ya da Enter'da hemen
//   sunucuya yazılır (listeyi kaydetmez).
import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Anahtar, EylemDugmesi, KasaAlan, KasaSimgeleri, OnayKutusu, Simge, TarihKutusu } from '@/bilesen'
import { t } from '@/metin'
import { FormAlani, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { RpcHatasi } from '@/tel/api/connect'
import {
  fiyatListesiFormuCoz,
  fiyatListesiFormuDogrula,
  fiyatListesiGirdisi,
  HIZLI_SATIS_SINIRI_KODU,
  hizliSatisDolu,
  iskontoFormulsuz,
  magazaMetni,
  magazayaOzel,
  yeniFiyatListesiFormu,
  type FiyatListesiFormu,
  type FiyatListesiTanimi,
} from '@/govde/arka-ofis/fiyat-listeleri/fiyat-listesi'
import type { ListeOdemeKosulu } from '@/govde/arka-ofis/fiyat-listeleri/toplu-islem'
import { fiyatListeleri, fiyatListesiKaydet, listeOdemeKosullari, listeOdemeKosuluKaydet, qk } from '@/tel/api/arka-ofis/fiyat-listeleri/fiyat-listesi'
import { hataBandi } from '@/kabuk/arka-ofis/ortak'
import { AciklamaliPencere } from '../kategoriler/pencere-parcalari'

const MONO: CSSProperties = { fontFamily: 'Consolas, Menlo, monospace' }

export interface FiyatListesiKartiPenceresiOzellikleri {
  /** null = yeni liste. */
  liste: FiyatListesiTanimi | null
  kapat: () => void
  /** Sunucunun kaydettiği liste (başarıda; pencereyi çağıran kapatır). */
  kaydedildi: (l: FiyatListesiTanimi) => void
}

export function Not({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ fontSize: 12, color: 'var(--color-kasa-metin-ikincil)', overflowWrap: 'anywhere', ...style }}>{children}</div>
}

export function Sutun({ children, bosluk = 6 }: { children: ReactNode; bosluk?: number }) {
  return <div style={{ display: 'flex', flexDirection: 'column', gap: bosluk, minWidth: 0 }}>{children}</div>
}

/** Formun 44 px'lik eylem düğmesi (en az 120). */
export const FORM_DUGMESI: CSSProperties = { height: 44, minWidth: 120 }

/** Koşulun örnek hücresi: "100,00 → 98,00" ya da "—". */
const ornekMetni = (k: ListeOdemeKosulu) => (k.ornek.length > 0 ? t('FiyatListesiKarti.KosulOrnek', k.ornek) : '—')

/** Ödeme koşulu satırı: ad + vade günü, formül kutusu (160), örnek (120). */
function KosulSatiri({ kosul, listeUid, hata }: { kosul: ListeOdemeKosulu; listeUid: string; hata: (m: string | null) => void }) {
  const [kayitli, setKayitli] = useState(kosul)
  const [metin, setMetin] = useState(kosul.formul)
  const [yaziyor, setYaziyor] = useState(false)
  const kaydet = async () => {
    const yeni = metin.trim()
    if (yeni === kayitli.formul || yaziyor) return
    hata(null)
    setYaziyor(true)
    try {
      const k = await listeOdemeKosuluKaydet(listeUid, kayitli.kosulUid, yeni)
      setKayitli(k)
      // Kutu artık sunucudan dönen değeri gösterir.
      setMetin(k.formul)
    } catch (e) {
      hata(hataBandi(e).mesaj)
    } finally {
      setYaziyor(false)
    }
  }
  return (
    <div data-kosul-satiri="" style={{ display: 'grid', gridTemplateColumns: '1fr auto 8px auto', alignItems: 'center' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 }}>
        <span>{kayitli.ad}</span>
        {kayitli.vadeGun > 0 && <span style={{ fontSize: 11, opacity: 0.7 }}>{t('FiyatListesiKarti.KosulGun', kayitli.vadeGun)}</span>}
      </div>
      <KasaAlan
        olcu="form"
        value={metin}
        ipucu={t('FiyatListesiKarti.KosulIpucu')}
        onChange={e => setMetin(e.target.value)}
        onBlur={() => void kaydet()}
        onKeyDown={e => {
          // Enter yalnız koşulu kaydeder; listeyi kaydedip pencereyi kapatmaz.
          if (e.key !== 'Enter') return
          e.preventDefault()
          e.stopPropagation()
          void kaydet()
        }}
        kutuStili={{ width: 160 }}
        aria-label={kayitli.ad}
      />
      <span />
      <span data-kosul-ornek="" style={{ width: 120, fontSize: 11, opacity: 0.7, textAlign: 'right' }}>
        {yaziyor ? '…' : ornekMetni(kayitli)}
      </span>
    </div>
  )
}

function KosulSeridi({ listeUid }: { listeUid: string }) {
  const sorgu = useQuery({ queryKey: qk.odemeKosullari(listeUid), queryFn: () => listeOdemeKosullari(listeUid), retry: false })
  const [hata, setHata] = useState<string | null>(null)
  let icerik: ReactNode
  if (sorgu.isPending) icerik = <Not>{t('FiyatListesiKarti.KosulYukleniyor')}</Not>
  else if (sorgu.isError) icerik = <Not>{t('FiyatListesiKarti.KosulYuklenemedi')}</Not>
  else if (sorgu.data.length === 0) icerik = <Not>{t('FiyatListesiKarti.KosulYok')}</Not>
  else icerik = sorgu.data.map(k => <KosulSatiri key={k.kosulUid} kosul={k} listeUid={listeUid} hata={setHata} />)
  return (
    <div data-kosul="" style={{ borderRadius: 10, border: '1px solid var(--tb-border)', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Simge ad={KasaSimgeleri.KrediKarti} boyut={18} />
        <span style={{ fontSize: 14, fontWeight: 600 }}>{t('FiyatListesiKarti.KosulBaslik')}</span>
      </div>
      {hata && <div style={{ fontSize: 12, color: 'var(--tb-danger)' }}>{hata}</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{icerik}</div>
      <Not>{t('FiyatListesiKarti.KosulNotu')}</Not>
    </div>
  )
}

export default function FiyatListesiKartiPenceresi({ liste, kapat, kaydedildi }: FiyatListesiKartiPenceresiOzellikleri) {
  const is = useArkaOfisIsi()
  const [form, setForm] = useState<FiyatListesiFormu>(() => (liste ? fiyatListesiFormuCoz(liste) : yeniFiyatListesiFormu()))
  const [magazaIsareti, setMagazaIsareti] = useState(liste ? magazayaOzel(liste) : false)
  const [hizliHata, setHizliHata] = useState<string | null>(null)
  /** Kaydedilmiş liste: sessiz kayıptan sonra yeniden "Kaydet" ikinci liste açmasın, aynı listeyi güncellesin. */
  const kayitli = useRef<FiyatListesiTanimi | null>(liste)
  const tumListeler = useQuery({ queryKey: qk.listeler(), queryFn: fiyatListeleri })
  const dolu = tumListeler.isSuccess ? hizliSatisDolu(tumListeler.data, liste?.uid) : false

  const yaz = <K extends keyof FiyatListesiFormu>(k: K, v: FiyatListesiFormu[K]) => setForm(f => ({ ...f, [k]: v }))
  const hizliAcik = form.hizliSatistaGoster
  const siraGorunur = hizliAcik && liste !== null && liste.hizliSatistaGoster && liste.hizliSatisSirasi > 0

  const kaydet = async () => {
    if (is.mesgul) return
    const f: FiyatListesiFormu = { ...form, magazayaOzel: kayitli.current === null && magazaIsareti ? true : null }
    const sorun = fiyatListesiFormuDogrula(f)
    if (sorun) {
      is.bantGoster(sorun, 'uyari')
      return
    }
    setHizliHata(null)
    const girdi = fiyatListesiGirdisi(f)
    let sonuc: FiyatListesiTanimi | null = null
    const tamam = await is.tekYazim(async () => {
      try {
        sonuc = await fiyatListesiKaydet(kayitli.current?.uid ?? '', girdi)
      } catch (e) {
        // Altıncı işaret: sunucunun alan hatası anahtarın altında da görünür (kod okunur — G35).
        const ihlal = e instanceof RpcHatasi ? e.ihlaller.find(i => i.kod === HIZLI_SATIS_SINIRI_KODU) : undefined
        if (ihlal) setHizliHata(ihlal.mesaj.length > 0 ? ihlal.mesaj : t('FiyatListesiKarti.HizliSatisSiniri'))
        throw e
      }
    })
    const k = sonuc as FiyatListesiTanimi | null
    if (!tamam || !k) return
    // SESSİZ KAYIP BEKÇİSİ: istenen işaret sunucunun döndürdüğüyle tutmuyorsa pencere açık kalır.
    if (girdi.showInQuickSale !== undefined && k.hizliSatistaGoster !== girdi.showInQuickSale) {
      setForm(x => ({ ...x, hizliSatistaGosterIlk: k.hizliSatistaGoster }))
      kayitli.current ??= k
      setHizliHata(t('FiyatListesiKarti.HizliSatisKaydedilmedi'))
      is.bantGoster(t('FiyatListesiKarti.HizliSatisKaydedilmedi'), 'uyari')
      return
    }
    kaydedildi(k)
  }

  // Kutuda Enter kaydeder; tarih ve ödeme koşulu kutuları kendi Enter'ını kullanır.
  const govdeTusu = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const h = e.target as HTMLElement
    if (!(h instanceof HTMLInputElement) || h.type === 'checkbox') return
    if (h.closest('[data-tarih]') || h.closest('[data-kosul]')) return
    e.preventDefault()
    void kaydet()
  }

  const kapsamNotu = liste === null
    ? t('FiyatListesiKarti.MagazayaOzelNotu')
    : magazayaOzel(liste)
      ? t('FiyatListesiKarti.KapsamMagaza', magazaMetni(liste))
      : t('FiyatListesiKarti.KapsamOrtak')

  return (
    <AciklamaliPencere
      baslik={t(liste ? 'FiyatListesiKarti.DuzeltBaslik' : 'FiyatListesiKarti.YeniBaslik')}
      aciklama={liste?.ad ?? t('FiyatListesiKarti.YeniAciklama')}
      kapat={kapat}
      is={is}
      genislik={640}
      yukseklik={liste ? 900 : 780}
      enAzGenislik={560}
      enAzYukseklik={560}
      altSerit={false}
      kaydir={false}
    >
      <div onKeyDown={govdeTusu} style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginRight: 6 }}>
          <FormAlani etiket={t('FiyatListesiKarti.Ad')} zorunlu>
            <KasaAlan olcu="form" data-ilk-odak="" value={form.ad} ipucu={t('FiyatListesiKarti.AdIpucu')} onChange={e => yaz('ad', e.target.value)} aria-label={t('FiyatListesiKarti.Ad')} />
          </FormAlani>
          <FormAlani etiket={t('FiyatListesiKarti.Aciklama')}>
            <KasaAlan olcu="form" value={form.aciklama} onChange={e => yaz('aciklama', e.target.value)} aria-label={t('FiyatListesiKarti.Aciklama')} />
          </FormAlani>
          <Sutun>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 16 }}>
              <FormAlani etiket={t('FiyatListesiKarti.Baslangic')}>
                <div data-tarih="">
                  <TarihKutusu deger={form.baslangic || null} degisti={d => yaz('baslangic', d ?? '')} aria-label={t('FiyatListesiKarti.Baslangic')} />
                </div>
              </FormAlani>
              <FormAlani etiket={t('FiyatListesiKarti.Bitis')}>
                <div data-tarih="">
                  <TarihKutusu deger={form.bitis || null} degisti={d => yaz('bitis', d ?? '')} aria-label={t('FiyatListesiKarti.Bitis')} />
                </div>
              </FormAlani>
            </div>
            <Not>{t('FiyatListesiKarti.TarihNotu')}</Not>
          </Sutun>
          <Sutun>
            <FormAlani etiket={t('FiyatListesiKarti.Formul')}>
              <KasaAlan olcu="form" value={form.varsayilanFormul} ipucu={t('FiyatListesiKarti.FormulIpucu')} onChange={e => yaz('varsayilanFormul', e.target.value)} style={MONO} aria-label={t('FiyatListesiKarti.Formul')} />
            </FormAlani>
            <Not>{t('FiyatListesiKarti.FormulNotu')}</Not>
          </Sutun>
          <Sutun>
            <FormAlani etiket={t('FiyatListesiKarti.Iskonto')}>
              <KasaAlan
                olcu="form"
                value={form.listeIskontosu}
                ipucu={t('FiyatListesiKarti.IskontoIpucu')}
                onChange={e => yaz('listeIskontosu', e.target.value)}
                kutuStili={{ width: 160 }}
                style={{ ...MONO, textAlign: 'right' }}
                aria-label={t('FiyatListesiKarti.Iskonto')}
              />
            </FormAlani>
            <Not>{t('FiyatListesiKarti.IskontoNotu')}</Not>
            {iskontoFormulsuz(form.listeIskontosu, form.varsayilanFormul) && (
              <div data-formulsuz="" style={{ borderRadius: 8, border: '1px solid var(--tb-info)', background: 'var(--tb-info-subtle)', padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: 12, color: 'var(--tb-info)' }}>{t('FiyatListesiKarti.IskontoFormulsuz')}</span>
                <button type="button" className="tb-dugme" onClick={() => yaz('varsayilanFormul', 's')} style={{ alignSelf: 'flex-start', fontSize: 13, padding: '6px 12px' }}>
                  {t('FiyatListesiKarti.KartFiyatiniKullan')}
                </button>
              </div>
            )}
          </Sutun>
          <Anahtar acik={form.durum} degisti={v => yaz('durum', v)}>
            {t('FiyatListesiKarti.Aktif')}
          </Anahtar>
          <Sutun>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Anahtar
                acik={hizliAcik}
                disabled={!hizliAcik && dolu}
                degisti={v => {
                  setHizliHata(null)
                  yaz('hizliSatistaGoster', v)
                }}
              >
                {t('FiyatListesiKarti.HizliSatistaGoster')}
              </Anahtar>
              {siraGorunur && (
                <span style={{ borderRadius: 10, padding: '3px 10px', background: 'var(--tb-accent-subtle)', color: 'var(--tb-accent)', fontSize: 12, fontWeight: 600 }}>
                  {t('FiyatListesiKarti.HizliSatisSirasi', liste.hizliSatisSirasi)}
                </span>
              )}
            </div>
            {hizliHata && (
              <div data-hizli-hata="" style={{ fontSize: 12, color: 'var(--tb-danger)' }}>
                {hizliHata}
              </div>
            )}
            <Not>{dolu && !hizliAcik ? t('FiyatListesiKarti.HizliSatisSiniri') : t('FiyatListesiKarti.HizliSatisNotu')}</Not>
          </Sutun>
          <Sutun>
            <div style={{ fontSize: 15 }}>
              <OnayKutusu isaretli={magazaIsareti} degisti={setMagazaIsareti} disabled={liste !== null}>
                {t('FiyatListesiKarti.MagazayaOzel')}
              </OnayKutusu>
            </div>
            <Not>{kapsamNotu}</Not>
          </Sutun>
          {liste && <KosulSeridi listeUid={liste.uid} />}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', columnGap: 12, marginTop: 16 }}>
        <span />
        <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('FiyatSatiri.Vazgec')} onClick={() => !is.mesgul && kapat()} style={FORM_DUGMESI} />
        <EylemDugmesi
          tur="onay"
          simge={liste ? KasaSimgeleri.Sec : KasaSimgeleri.Arti}
          metin={t(liste ? 'tb.Common.Save' : 'FiyatListesiKarti.Ekle')}
          onClick={() => void kaydet()}
          style={FORM_DUGMESI}
        />
      </div>
    </AciklamaliPencere>
  )
}
