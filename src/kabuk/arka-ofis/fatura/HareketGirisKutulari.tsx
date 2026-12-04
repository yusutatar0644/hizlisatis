// HAREKET GİRİŞ KUTULARI (Hızlı Satış `HareketGirisKutulari`) — evrak formunun hareket kartında okutma
// kutusunun sağındaki Miktar · Birim · Fiyat (F/T) · Listeye Ekle grubu. Durum ve hesap gövdededir
// (`HareketGirisi`, Y3); bu bileşen yalnız kutuları çizer ve durumu yazar/okur.
//
// Okutulan ya da Ürün Ara'dan seçilen ürün burada bekler; Listeye Ekle ya da Miktar/Fiyat kutusunda Enter
// satırı ekler (`ekleIstendi` — ekleme ve sonucun bildirimi formundur). F/T düğmesi kutunun anlamını
// değiştirir: F seçili birimin fiyatı, T miktar × fiyat tutarı. Kutulara odak gelince içerik seçili gelir.
// Bekleyen ürün yokken kutular pasiftir. Satış ekranı da bu bileşeni kullanabilir.
import { useEffect, useReducer, useRef, type KeyboardEvent, type Ref } from 'react'
import { CizgiEtiketi, EylemDugmesi, KasaAlan, KasaSecim, KasaSimgeleri } from '@/bilesen'
import { t } from '@/metin'
import type { HareketGirisi } from '@/govde/arka-ofis/fatura/hareket-girisi'

export interface HareketGirisKutulariOzellikleri {
  /** Kutuların durumu (gövde). */
  durum: HareketGirisi
  /** Listeye Ekle düğmesi ya da Miktar/Fiyat kutusunda Enter. */
  ekleIstendi: () => void
  /** Miktar kutusu (yeni ürün konunca odaklanmak için). */
  miktarRef?: Ref<HTMLInputElement>
  /** Kutuların çizgi etiket zemini (kartın rengi). */
  zemin?: string
}

function odaktaSec(e: { currentTarget: HTMLInputElement }) {
  const k = e.currentTarget
  queueMicrotask(() => k.select())
}

export function HareketGirisKutulari({ durum, ekleIstendi, miktarRef, zemin }: HareketGirisKutulariOzellikleri) {
  const [, yenile] = useReducer((x: number) => x + 1, 0)
  useEffect(() => durum.abone(yenile), [durum])
  const degerRef = useRef<HTMLInputElement>(null)

  const pasif = durum.bekleyen === null
  const tutar = durum.kip === 'tutar'
  const ad = durum.bekleyen?.ad ?? ''
  const birimler = durum.birimSecenekleri
  const enterEkle = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return
    e.preventDefault()
    e.stopPropagation() // formun Enter = Kaydet'ine gitmez
    ekleIstendi()
  }

  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <CizgiEtiketi etiket={t('BelgeFormu.Sutun.Miktar')} zemin={zemin}>
        <KasaAlan
          ref={miktarRef}
          olcu="form"
          aria-label={t('BelgeFormu.Sutun.Miktar')}
          kutuStili={{ width: 90 }}
          style={{ textAlign: 'right' }}
          inputMode="decimal"
          disabled={pasif}
          value={durum.miktarMetni}
          onChange={e => durum.miktarYaz(e.target.value)}
          onFocus={odaktaSec}
          onKeyDown={enterEkle}
        />
      </CizgiEtiketi>
      <CizgiEtiketi etiket={t('BelgeFormu.Sutun.Birim')} zemin={zemin}>
        <div
          style={{ width: 120 }}
          onKeyDown={e => {
            // Kapalı birim kutusunda Enter formu kaydetmesin: Fiyat kutusuna geçer.
            if (e.key !== 'Enter' || e.defaultPrevented) return
            e.preventDefault()
            e.stopPropagation()
            degerRef.current?.focus()
          }}
        >
          <KasaSecim
            olcu="form"
            ipucu={t('BelgeFormu.Sutun.Birim')}
            disabled={pasif}
            secenekler={birimler.map(b => ({ deger: b.birim, etiket: b.birim }))}
            deger={birimler.find(b => b.birim.toLocaleLowerCase('tr-TR') === durum.birim.toLocaleLowerCase('tr-TR'))?.birim ?? null}
            degisti={b => b !== null && durum.birimSec(b)}
          />
        </div>
      </CizgiEtiketi>
      <CizgiEtiketi
        etiket={`${t(tutar ? 'BelgeFormu.Sutun.Tutar' : 'BelgeFormu.Sutun.Fiyat')}${ad ? ` · ${ad}` : ''}`}
        zemin={zemin}
        style={{ maxWidth: 150 }}
      >
        <KasaAlan
          ref={degerRef}
          olcu="form"
          aria-label={t(tutar ? 'BelgeFormu.Sutun.Tutar' : 'BelgeFormu.Sutun.Fiyat')}
          title={ad || undefined}
          kutuStili={{ width: 150 }}
          style={{ textAlign: 'right', minWidth: 0 }}
          inputMode="decimal"
          disabled={pasif}
          value={durum.degerMetni}
          onChange={e => durum.degerYaz(e.target.value)}
          onFocus={odaktaSec}
          onKeyDown={enterEkle}
          sagIcerik={
            <button
              type="button"
              tabIndex={-1}
              disabled={pasif}
              title={t(tutar ? 'BelgeFormu.TutarGirisi' : 'BelgeFormu.FiyatGirisi')}
              aria-label={t(tutar ? 'BelgeFormu.TutarGirisi' : 'BelgeFormu.FiyatGirisi')}
              onClick={() => durum.kipDegistir()}
              style={{
                width: 30,
                height: 30,
                marginRight: 4,
                flex: 'none',
                borderRadius: 6,
                border: 0,
                fontWeight: 700,
                fontSize: 13,
                background: tutar ? 'var(--tb-accent)' : 'var(--tb-accent-subtle)',
                color: tutar ? 'var(--tb-text-inverse)' : 'var(--tb-text-primary)',
              }}
            >
              {tutar ? 'T' : 'F'}
            </button>
          }
        />
      </CizgiEtiketi>
      <EylemDugmesi
        simge={KasaSimgeleri.Arti}
        metin={t('BelgeFormu.ListeyeEkle')}
        disabled={pasif}
        style={{ height: 40, minWidth: 120 }}
        onClick={ekleIstendi}
      />
    </div>
  )
}
