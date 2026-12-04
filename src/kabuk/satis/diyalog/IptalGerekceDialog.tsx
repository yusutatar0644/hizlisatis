// İPTAL GEREKÇESİ — sepetten satır silme/azaltma ve kasa fişi iptali bu pencereden geçer
// (Hızlı Satış IptalGerekceDialog). Üstte sebep düğmeleri (sunucu kataloğu), altta açıklama kutusu:
// seçilen düğme sebep kodudur; seçim yokken yazılan metin `other` koduyla nottur. Kural gövdededir
// (`gerekceCoz`); pencere yalnız sorar ve gösterir.
//
// Sebepler dokunmatik düğmedir (2 sütun, 56 px): tek dokunuş seçer ve imleci açıklamaya verir,
// seçili düğmeye yeniden dokunmak seçimi kaldırır. Rakam tuşu (1–9) da seçer ama imleci yerinde
// bırakır; "Diğer" gibi açıklama isteyen sebep kutuya geçirir. Satır az önce okutulduysa
// ("hizli") "yanlış okuttum" ön seçili gelir ve Enter onaylar. Gerekçe zorunlu değilse
// "Gerekçesiz sil" sol altta durur; zorunluysa (kartta "gerekçe sor") çizilmez.
//
// Seçenek (C# kurucu sırasıyla): `baslik` başlık metin anahtarı, `aciklama` ne siliniyor
// ("Su 0.5 LT × 2" / "3 satır"), `sebepler` sunucu kataloğu (boşsa yalnız açıklama kutusu),
// `sebepZorunlu` kullanıcı kartında "gerekçe sor" (boş geçilemez), `notZorunlu` metin gerekçe her
// hâlde zorunlu (fiş iptali), `hizli` satır az önce eklendi, `okAnahtari` onay düğmesi metin
// anahtarı (varsayılan `Gerekce.Sil`).
// Sonuç: `{ gerekce, gerekcesiz }`; "Gerekçesiz sil"de `gerekce` GEREKCE_YOK ve `gerekcesiz` true.
import { useRef, useState, type KeyboardEvent } from 'react'
import { Diyalog, EylemDugmesi, KasaAlan, KasaDugme } from '@/bilesen'
import { KasaSimgeleri } from '@/bilesen/simge/kasa-simgeleri'
import {
  GEREKCE_YOK,
  gerekceCoz,
  iptalGerekceIstegi,
  type IptalGerekcesi,
  type IptalSebebi,
} from '@/govde/satis'
import { t, type MetinAnahtari } from '@/metin'
import { FormAlani } from '@/kabuk/arka-ofis/ortak/FormAlani'
import { MesajBandi } from '@/kabuk/arka-ofis/ortak/MesajBandi'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'

export interface IptalGerekceDialogSecenek {
  baslik: MetinAnahtari
  aciklama: string
  sebepler: readonly IptalSebebi[]
  sebepZorunlu: boolean
  notZorunlu?: boolean
  hizli?: boolean
  okAnahtari?: MetinAnahtari
}
export interface IptalGerekceDialogSonuc {
  gerekce: IptalGerekcesi
  gerekcesiz: boolean
}

/** Klavye rakamından sebep sırası (1–9 → 0–8); rakam değilse -1. */
export function sebepSirasi(tus: string): number {
  return /^[1-9]$/.test(tus) ? Number(tus) - 1 : -1
}

export default function IptalGerekceDialog({ secenek, bitir }: SatisDiyalogOzellikleri<IptalGerekceDialogSecenek, IptalGerekceDialogSonuc>) {
  const { sebepler, sebepZorunlu } = secenek
  const notZorunlu = secenek.notZorunlu ?? false
  const istek = iptalGerekceIstegi(secenek.aciklama, sebepler, sebepZorunlu, secenek.hizli ?? false)
  const [seciliKod, setSeciliKod] = useState<string | null>(istek.onSecim)
  const [not, setNot] = useState('')
  const [uyari, setUyari] = useState<string | null>(null)
  const notKutusu = useRef<HTMLInputElement>(null)
  const sebepDugmeleri = useRef<(HTMLButtonElement | null)[]>([])

  const gerekcesizAcik = !sebepZorunlu && !notZorunlu
  const secili = sebepler.find((s) => s.kod === seciliKod)
  const notIstenir = notZorunlu || (secili?.notZorunlu ?? false)

  const sec = (sira: number, kutuyaGec: boolean) => {
    const s = sebepler[sira]
    if (!s) return
    const yeni = s.kod === seciliKod ? null : s.kod
    setSeciliKod(yeni)
    setUyari(null)
    if (kutuyaGec || (yeni !== null && s.notZorunlu)) notKutusu.current?.focus()
  }

  const kabul = () => {
    const sonuc = gerekceCoz(seciliKod, not, sebepler, sebepZorunlu, notZorunlu)
    if (sonuc.gerekce === null) {
      setUyari(sonuc.hata)
      ;(sebepler.length > 0 && seciliKod === null ? sebepDugmeleri.current[0] : notKutusu.current)?.focus()
      return
    }
    bitir({ gerekce: sonuc.gerekce, gerekcesiz: false })
  }

  // Enter onaylar (düğme ya da kutu odaktayken de); açıklama dışındayken rakam sebebi seçer.
  const tus = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      kabul()
      return
    }
    if (e.target === notKutusu.current) return
    const sira = sebepSirasi(e.key)
    if (sira >= 0 && sira < sebepler.length) {
      e.preventDefault()
      e.stopPropagation()
      sec(sira, false)
    }
  }

  const ilkOdakSebepte = istek.onSecim === null && sebepler.length > 0

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t(secenek.baslik)}
      aciklama={secenek.aciklama}
      genislik={640}
      altSerit={false}
      kabul={kabul}
      vazgec={() => bitir(null)}
    >
      <div onKeyDownCapture={tus} style={{ display: 'flex', flexDirection: 'column', gap: 16, margin: '4px 0 8px' }}>
        <MesajBandi bant={uyari ? { mesaj: uyari, onem: 'uyari' } : null} kapat={() => setUyari(null)} />
        {secenek.hizli && istek.onSecim !== null && <div style={{ opacity: 0.75 }}>{t('Gerekce.HizliIpucu')}</div>}
        {sebepler.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{t('Gerekce.Sebep') + (sebepZorunlu ? ' *' : '')}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              {sebepler.map((s, i) => {
                const seciliMi = s.kod === seciliKod
                return (
                  <KasaDugme
                    key={s.kod}
                    ref={(el) => {
                      sebepDugmeleri.current[i] = el
                    }}
                    kip="eylem"
                    golge="sm"
                    zemin={seciliMi ? 'maviKoyu' : undefined}
                    className={seciliMi ? undefined : 'kd-kenarli'}
                    hiza="sol"
                    aria-pressed={seciliMi}
                    data-ilk-odak={ilkOdakSebepte && i === 0 ? '' : undefined}
                    onClick={() => sec(i, true)}
                    style={{ minHeight: 56, margin: '0 8px 8px 0', padding: '6px 16px', color: seciliMi ? 'var(--color-kasa-beyaz)' : undefined }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}>
                      <span style={{ fontSize: 13, fontWeight: 700, opacity: 0.55 }}>{i + 1}</span>
                      <span style={{ fontSize: 15, fontWeight: 600, whiteSpace: 'normal' }}>{s.etiket}</span>
                    </span>
                  </KasaDugme>
                )
              })}
            </div>
          </div>
        )}
        <FormAlani etiket={t('Gerekce.Not')} zorunlu={notIstenir} alan="not">
          <KasaAlan
            ref={notKutusu}
            olcu="alan"
            maxLength={200}
            value={not}
            ipucu={t(sebepler.length > 0 ? 'Gerekce.NotIpucu' : 'Gerekce.SerbestIpucu')}
            data-ilk-odak={ilkOdakSebepte ? undefined : ''}
            onChange={(e) => {
              setNot(e.target.value)
              setUyari(null)
            }}
          />
        </FormAlani>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', gap: 8, marginTop: 8 }}>
          <div>
            {gerekcesizAcik && (
              <EylemDugmesi simge={KasaSimgeleri.Cop} metin={t('Gerekce.Gerekcesiz')} onClick={() => bitir({ gerekce: GEREKCE_YOK, gerekcesiz: true })} />
            )}
          </div>
          <span />
          <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('Musteri.Iptal')} onClick={() => bitir(null)} />
          <EylemDugmesi simge={KasaSimgeleri.Sec} tur="silme" metin={t(secenek.okAnahtari ?? 'Gerekce.Sil')} onClick={kabul} />
        </div>
      </div>
    </Diyalog>
  )
}
