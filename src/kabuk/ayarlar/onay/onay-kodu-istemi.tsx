// ONAY KODU GEREKLİ istemi (OnayKoduIstemi.cs). Sunucu korumalı bir işlemi onaysız reddedince connect.ts
// kancayı çağırır; kanca burada kuyruğa bir istem koyar, kullanıcı kodu girip doğrulayınca true döner ve çağrı
// kendiliğinden yinelenir. Gerekçe iki kipte de sorulur ve denetim defterine yazılır. Tek kullanımlık kipte kod
// OTOMATİK GÖNDERİLMEZ: gerekçe yazılıp "Kodu gönder"e basılır ki gerekçe mesajla birlikte onaylayana gitsin.
//
// BAĞLAMA (kabuk): açılışta `onayKancasiAyarla(onayKoduKancasi)`, kök bileşende bir kez `<OnayKoduIstemiKatmani />`
// (QueryClientProvider gerekmez); çıkışta `onayKancasiAyarla(null)`.
import { useState, useSyncExternalStore } from 'react'
import { Diyalog, MesgulKatmani } from '@/bilesen'
import { t } from '@/metin'
import { onayKoduDogrula, onayKoduGonder, ONAY_ISLEM_ETIKETI } from '@/tel/api/onay'
import type { OnayDetayi } from '@/tel/api/onay-kanca'
import { onayKanaliOtpMu } from '@/govde/ayar/onay-kodu'
import { hataBandi, type Bant } from '../ortak/ayar-pencere'
import { BantKutusu, FormAlani, Kutu } from '../ortak/AyarFormu'

interface Istem {
  detay: OnayDetayi
  coz: (onaylandi: boolean) => void
}

let kuyruk: readonly Istem[] = []
const dinleyiciler = new Set<() => void>()

function degistir(yeni: readonly Istem[]): void {
  kuyruk = yeni
  dinleyiciler.forEach((d) => d())
}

/** `onayKancasiAyarla`'ya verilir: istemi kuyruğa koyar, kullanıcı onaylarsa true, vazgeçerse false döner. */
export function onayKoduKancasi(detay: OnayDetayi): Promise<boolean> {
  return new Promise<boolean>((coz) => {
    degistir([...kuyruk, { detay, coz }])
  })
}

function bitir(istem: Istem, onaylandi: boolean): void {
  degistir(kuyruk.filter((i) => i !== istem))
  istem.coz(onaylandi)
}

function abone(d: () => void): () => void {
  dinleyiciler.add(d)
  return () => void dinleyiciler.delete(d)
}

/** Kök bileşende bir kez yerleştirilir; kuyruktaki ilk istemi gösterir. */
export function OnayKoduIstemiKatmani() {
  const ilk = useSyncExternalStore(abone, () => kuyruk[0] ?? null)
  if (!ilk) return null
  return <OnayKoduIstemi key={ilk.detay.purpose + kuyruk.indexOf(ilk)} istem={ilk} />
}

function OnayKoduIstemi({ istem }: { istem: Istem }) {
  const otp = onayKanaliOtpMu(istem.detay.channel)
  const [gerekce, setGerekce] = useState('')
  const [kod, setKod] = useState('')
  const [bant, setBant] = useState<Bant | null>(null)
  const [mesgul, setMesgul] = useState(false)

  const gonder = async () => {
    setMesgul(true)
    try {
      const ipucu = await onayKoduGonder(istem.detay.purpose, gerekce)
      setBant({ mesaj: t('Onay.Gonderildi', ipucu), onem: 'bilgi' })
    } catch (e) {
      setBant(hataBandi(e))
    } finally {
      setMesgul(false)
    }
  }

  const dogrula = async () => {
    if (mesgul) return
    if (kod.trim() === '') {
      setBant({ mesaj: t('Onay.KodYok'), onem: 'uyari' })
      return
    }
    setMesgul(true)
    try {
      await onayKoduDogrula(istem.detay.purpose, kod, gerekce)
      bitir(istem, true)
    } catch (e) {
      setBant(hataBandi(e))
      setKod('')
      setMesgul(false)
    }
  }

  const etiket = ONAY_ISLEM_ETIKETI[istem.detay.purpose] ?? istem.detay.purpose
  return (
    <Diyalog
      acik
      baslik={t('Onay.Baslik')}
      aciklama={t(otp ? 'Onay.AciklamaOtp' : 'Onay.AciklamaSabit', etiket)}
      genislik={440}
      tamamMetni={t('Onay.Onayla')}
      kabul={() => void dogrula()}
      vazgec={() => {
        if (!mesgul) bitir(istem, false)
      }}
    >
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <BantKutusu bant={bant} kapat={() => setBant(null)} />
        <FormAlani etiket={t('Gerekce.Not')}>
          <Kutu deger={gerekce} degisti={setGerekce} maxLength={200} ipucu="yanlış kesildi — müşteri vazgeçti" autoFocus />
        </FormAlani>
        {otp && (
          <button
            type="button"
            data-onay="kodu-gonder"
            onClick={() => void gonder()}
            disabled={mesgul}
            style={{
              height: 40,
              borderRadius: 8,
              border: '1px solid var(--tb-control-border)',
              background: 'var(--tb-input)',
              color: 'inherit',
              cursor: 'pointer',
            }}
          >
            {t('Onay.KoduGonder')}
          </button>
        )}
        <FormAlani etiket={t('Onay.Kod')} zorunlu>
          <Kutu deger={kod} degisti={setKod} type="password" />
        </FormAlani>
        <MesgulKatmani gorunur={mesgul} />
      </div>
    </Diyalog>
  )
}
