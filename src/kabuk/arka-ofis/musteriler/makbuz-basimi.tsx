// MAKBUZ BASIMI (Hızlı Satış `CariHareketDialog.MakbuzBasAsync`) — kaydedilmiş tahsilat/ödemenin makbuzu.
// Makbuz verisi gerçektir: belge sunucudan okunur (numara, tutar, para birimi), firma künyesi mağazadan,
// cari künyesi kartından. Türün varsayılan (yoksa ilk) şablonu RULO ise makbuz Fiş / Rulo yazıcısına doğrudan
// gider: bayt gitmeden duran baskıda "Yeniden dene / Sistem yazıcısıyla yazdır / Vazgeç" sorulur; gönderim
// başladıktan sonraki hata tekrar edilmez. A4/A5 şablon önizleme penceresinde açılır. Tanınmayan (daha yeni
// sürümün) şablonu basılmaz, A4'e indirgenmez.
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { t } from '@/metin'
import { useOturum } from '@/kabuk/oturum/baglam'
import { baskiSecimiSor } from '@/kabuk/cihaz/BaskiSecimiKatmani'
import { basildiMi, yazdirma, yenidenDenenebilir } from '@/govde/yazdirma'
import { evrakSablonuCoz, basilacakRuloSablonu } from '@/govde/evrak/rulo'
import { makbuzEvrakVerisi, makbuzTipi } from '@/govde/evrak/makbuz'
import { evrakBasimHtml } from '@/govde/evrak/render'
import { RuloBelgeHatasi } from '@/govde/fis/cizim/rulo-belge'
import { SablonSurumHatasi } from '@/govde/ortak/sablon-surumu'
import { isoSaat } from '@/govde/ortak/bicim'
import { makbuzGirdisiOku, makbuzRuloVerisiKur, makbuzSablonlari } from '@/tel/api/arka-ofis/musteriler/hareket'
import type { MetinAnahtari } from '@/metin'
import type { ArkaOfisIsi } from '../ortak/is-durumu'
import { useBaskiSecimi } from '../ortak/baski-secimi'
import { DuzeltmeHatasi } from '@/govde/arka-ofis/hareket-duzeltme/girdi-hatasi'
import EvrakOnizlemePenceresi from './EvrakOnizlemePenceresi'

/** Yazıcının kendi iletisiyle biten baskı (önek eklenmez). */
class BaskiHatasi extends Error {}

/** Türün görünen adı ("Nakit Tahsilat"). */
export const cariHareketTurAdi = (tur: number) => t(`CariHareket.Tur.${tur}` as MetinAnahtari)

export interface MakbuzBasimi {
  /** Makbuzu basar; true = basıldı (ya da önizleme açılıp kapandı). Hata ve engel bantta söylenir. */
  bas: (uid: string, tur: number) => Promise<boolean>
  ogesi: ReactNode
}

export function useMakbuzBasimi(is: ArkaOfisIsi): MakbuzBasimi {
  const { kullanici } = useOturum()
  const secim = useBaskiSecimi()
  const [onizleme, setOnizleme] = useState<{ baslik: string; html: string; dosyaAdi: string } | null>(null)
  const onizlemeBitti = useRef<(() => void) | null>(null)

  const bas = useCallback(
    async (uid: string, tur: number): Promise<boolean> => {
      const tip = makbuzTipi(tur)
      let sonuc = false
      let a4: string | null = null
      const ok = await is.calistir(async () => {
        try {
          const g = await makbuzGirdisiOku(uid, tur, kullanici.magazaUid, kullanici.adSoyad, isoSaat(new Date()).slice(0, 5))
          const sablonlar = await makbuzSablonlari(tur)
          const sablon = sablonlar.find(s => s.isDefault) ?? sablonlar[0] ?? null
          let coz: ReturnType<typeof evrakSablonuCoz>
          let ruloSablon: ReturnType<typeof basilacakRuloSablonu> | null = null
          try {
            coz = evrakSablonuCoz(tip, sablon?.design ?? null)
            if (coz.tur === 'rulo') ruloSablon = basilacakRuloSablonu(coz.okuma)
          } catch (e) {
            const uyari = sablonUyarisi(e)
            throw uyari ? new DuzeltmeHatasi(uyari) : e
          }
          if (coz.tur === 'a4') {
            a4 = evrakBasimHtml(coz.tasarim, makbuzEvrakVerisi(g), cariHareketTurAdi(tur))
            return
          }
          const veri = await makbuzRuloVerisiKur(g, uid)
          const h = yazdirma()
          // Bu pencerenin sorusu (Fiş / Rulo başlığıyla); bitince genel katman geri bağlanır.
          h.soruAyarla(s => secim.sor({ mesaj: s.mesaj, yenidenDenenebilir: yenidenDenenebilir(s), baslikAnahtari: 'Yazici.Secim.BaslikRulo' }))
          let akis: Awaited<ReturnType<typeof h.ruloMakbuzBas>>
          try {
            akis = await h.ruloMakbuzBas(ruloSablon!, veri, cariHareketTurAdi(tur))
          } finally {
            h.soruAyarla(baskiSecimiSor)
          }
          if (basildiMi(akis)) sonuc = true
          else if (akis.sistemeGecildi) {
            if (akis.sistemHatasi) throw new BaskiHatasi(akis.sistemHatasi)
          } else if (akis.son.tur === 'durumEngeli') throw new DuzeltmeHatasi(akis.son.mesaj)
          else if (akis.son.tur !== 'tamam' && akis.son.mesaj) throw new BaskiHatasi(akis.son.mesaj)
        } catch (e) {
          if (e instanceof DuzeltmeHatasi || e instanceof BaskiHatasi) throw e
          throw new Error(t('CariHareket.MakbuzBasilamadi', e instanceof Error ? e.message : String(e)))
        }
      })
      if (!ok) return false
      if (a4 !== null) {
        const html: string = a4
        await new Promise<void>(r => {
          onizlemeBitti.current = r
          setOnizleme({ baslik: cariHareketTurAdi(tur), html, dosyaAdi: `${cariHareketTurAdi(tur)}.pdf` })
        })
        return true
      }
      return sonuc
    },
    [is, kullanici, secim],
  )

  const kapat = () => {
    setOnizleme(null)
    onizlemeBitti.current?.()
    onizlemeBitti.current = null
  }

  return {
    bas,
    ogesi: (
      <>
        {secim.ogesi}
        {onizleme && <EvrakOnizlemePenceresi baslik={onizleme.baslik} html={onizleme.html} dosyaAdi={onizleme.dosyaAdi} kapat={kapat} />}
      </>
    ),
  }
}

/** Şablon hatası mı (bantta uyarı): daha yeni sürümün şablonu ya da okunamayan rulo düzeni. */
export function sablonUyarisi(e: unknown): string | null {
  if (e instanceof RuloBelgeHatasi) return t('CariHareket.RuloSablonOkunamadi', e.hatalar.join(' '))
  if (e instanceof SablonSurumHatasi) return e.message
  return null
}
