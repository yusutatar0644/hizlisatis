// KASA KARTI / BANKA KARTI (Hızlı Satış `KasaKartiDialog` 760×500, `BankaKartiDialog` 800×620). Tek kartlı form:
// rozetli başlık (Kasalar / Kredi kartı simgesi, başlık ve açıklama), iki sütunlu alanlar — Kod * (yeni kartta önek +
// kod + "Sıradaki kodu al"; düzenlemede düz metin), Ad *, bankada Hesap No ve IBAN (eş aralıklı), Grup, Açıklama
// (çok satır), bankada "Ortak hesap" ve notu, düzenlemede Durum anahtarı. Altta Vazgeç ve yeşil Kaydet/Güncelle.
// Tel girdisini gövde kurar (`hesapKartiGirdisi`); düzenleme sunucunun tam kaydından kurulur (çağıran getirir).
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Anahtar, EylemDugmesi, KasaAlan, KasaSecim, KasaSimgeleri, OnayKutusu } from '@/bilesen'
import { hesapKartiEksik, hesapKartiGirdisi, type HesapKarti, type HesapTuru } from '@/govde/arka-ofis/hesaplar/hesap-karti'
import { ArkaOfisPenceresi, FormAlani, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { t } from '@/metin'
import { hesapKaydet, hesapSayaclari, qk, sayacUret } from '@/tel/api/arka-ofis/hesaplar/hesaplar'
import { BolumKarti } from '../stok/BolumKarti'

export interface HesapKartiOzellikleri {
  tur: HesapTuru
  /** Düzenlenen kart (sunucunun tam kaydından) ya da `yeniHesapKarti()`. */
  kart: HesapKarti
  /** Kaydedildiyse true. */
  kapat: (kaydedildi: boolean) => void
}

const DUGME = { height: 44, minWidth: 120 } as const
const MONO: CSSProperties = { fontFamily: 'var(--font-mono)' }

export default function HesapKartiPenceresi({ tur, kart, kapat }: HesapKartiOzellikleri) {
  const is = useArkaOfisIsi()
  const kasa = tur === 'kasa'
  const duzenleme = kart.uid.length > 0
  const [k, setK] = useState<HesapKarti>(kart)
  const [onekUid, setOnekUid] = useState<string | null>(null)
  const kaydedildi = useRef(false)
  const kodKutusu = useRef<HTMLInputElement>(null)
  const adKutusu = useRef<HTMLInputElement>(null)

  const sayaclar = useQuery({ queryKey: qk.sayaclar(), queryFn: hesapSayaclari, enabled: !duzenleme, retry: false })
  useEffect(() => {
    if (onekUid === null && sayaclar.data && sayaclar.data.length > 0) setOnekUid(sayaclar.data[0].uid)
  }, [sayaclar.data, onekUid])

  useEffect(() => (duzenleme ? adKutusu : kodKutusu).current?.focus(), [duzenleme])

  const anahtar = (a: string) => (kasa ? `KasaKarti.${a}` : `BankaKarti.${a}`) as Parameters<typeof t>[0]
  const baslik = t(anahtar(duzenleme ? 'Duzenle' : 'Yeni'))

  const degistir = (alan: keyof HesapKarti, deger: string | boolean) => {
    setK(o => ({ ...o, [alan]: deger }))
    is.alanDegisti(alan)
  }

  const kodUret = async () => {
    let kod: string | null = null
    if (await is.calistir(async () => (kod = await sayacUret(onekUid ?? '')))) degistir('kod', kod ?? '')
  }

  const kaydet = async () => {
    if (kaydedildi.current) return
    switch (hesapKartiEksik(k)) {
      case 'kod':
        is.alanUyarisi(t(anahtar('KodZorunlu')), 'kod')
        kodKutusu.current?.focus()
        return
      case 'ad':
        is.alanUyarisi(t(anahtar('AdZorunlu')), 'ad')
        adKutusu.current?.focus()
        return
    }
    if (!(await is.tekYazim(() => hesapKaydet(tur, k.uid, hesapKartiGirdisi(k, tur))))) return
    kaydedildi.current = true
    kapat(true)
  }

  const kodAlani = duzenleme ? (
    <div style={{ ...MONO, fontSize: 15, height: 40, paddingTop: 10, boxSizing: 'border-box' }}>{kart.kod}</div>
  ) : (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', columnGap: 6 }}>
      <KasaSecim
        olcu="form"
        style={{ width: 100 }}
        ipucu={t('UrunKarti.OnekYok')}
        aria-label={t('UrunKarti.OnekIpucu')}
        secenekler={(sayaclar.data ?? []).map(s => {
          const metin = s.onek.length > 0 ? s.onek : t('UrunKarti.Oneksiz')
          return { deger: s.uid, etiket: metin, metin }
        })}
        deger={onekUid}
        degisti={setOnekUid}
      />
      <KasaAlan ref={kodKutusu} olcu="form" aria-label={t(anahtar('Kod'))} value={k.kod} onChange={e => degistir('kod', e.target.value)} />
      <EylemDugmesi simge="AutoFix" metin="" title={t('UrunKarti.KodUret')} aria-label={t('UrunKarti.KodUret')} style={{ height: 44, width: 44, minWidth: 44, padding: 0 }} onClick={() => void kodUret()} />
    </div>
  )

  const satirAlani = (sutun: string): CSSProperties => ({ gridColumn: sutun })

  return (
    <ArkaOfisPenceresi
      baslik={baslik}
      kapat={() => kapat(false)}
      is={is}
      genislik={kasa ? 760 : 800}
      yukseklik={kasa ? 500 : 620}
      enAzGenislik={600}
      enAzYukseklik={440}
      altSerit={false}
      kaydir={false}
    >
      <div style={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto' }}>
        <BolumKarti simge={kasa ? KasaSimgeleri.Kasalar : KasaSimgeleri.KrediKarti} baslik={baslik} altBaslik={t(anahtar('Aciklamasi'))}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 16, rowGap: 12 }}>
            <FormAlani etiket={t(anahtar('Kod'))} zorunlu alan="kod">
              {kodAlani}
            </FormAlani>
            <FormAlani etiket={t(anahtar('Ad'))} zorunlu alan="ad">
              <KasaAlan ref={adKutusu} olcu="form" aria-label={t(anahtar('Ad'))} ipucu={t(anahtar('AdIpucu'))} value={k.ad} onChange={e => degistir('ad', e.target.value)} />
            </FormAlani>
            {!kasa && (
              <>
                <FormAlani etiket={t('BankaKarti.HesapNo')}>
                  <KasaAlan olcu="form" aria-label={t('BankaKarti.HesapNo')} ipucu={t('BankaKarti.HesapNoIpucu')} style={MONO} value={k.hesapNo} onChange={e => degistir('hesapNo', e.target.value)} />
                </FormAlani>
                <FormAlani etiket={t('BankaKarti.Iban')}>
                  <KasaAlan olcu="form" aria-label={t('BankaKarti.Iban')} ipucu={t('BankaKarti.IbanIpucu')} style={MONO} value={k.iban} onChange={e => degistir('iban', e.target.value)} />
                </FormAlani>
              </>
            )}
            <FormAlani etiket={t(anahtar('Grup'))}>
              <KasaAlan olcu="form" aria-label={t(anahtar('Grup'))} ipucu={t(anahtar('GrupIpucu'))} value={k.grup} onChange={e => degistir('grup', e.target.value)} />
            </FormAlani>
            <div />
            <FormAlani etiket={t(anahtar('Aciklama'))} style={satirAlani('1 / span 2')}>
              <textarea
                className="kasa-kutu"
                aria-label={t(anahtar('Aciklama'))}
                placeholder={t(anahtar('AciklamaIpucu'))}
                value={k.aciklama}
                onChange={e => degistir('aciklama', e.target.value)}
                style={{ height: kasa ? 88 : 64, padding: '8px 12px', borderRadius: 8, fontSize: 15, resize: 'none', width: '100%', boxSizing: 'border-box', font: 'inherit' }}
              />
            </FormAlani>
            {!kasa && (
              <div style={{ ...satirAlani('1 / span 2'), display: 'flex', flexDirection: 'column', gap: 4 }}>
                <OnayKutusu isaretli={k.ortak} degisti={v => degistir('ortak', v)}>
                  <span style={{ fontSize: 15 }}>{t('BankaKarti.Ortak')}</span>
                </OnayKutusu>
                <div style={{ fontSize: 12, color: 'var(--color-kasa-metin-ikincil)' }}>{t('BankaKarti.OrtakNotu')}</div>
              </div>
            )}
            {duzenleme && (
              <FormAlani etiket={t(anahtar('Durum'))} style={satirAlani('1 / span 2')}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', borderRadius: 10, border: '1px solid var(--tb-border)', padding: '8px 14px' }}>
                  <span style={{ fontSize: 15 }}>{t(anahtar(k.aktif ? 'Aktif' : 'Pasif'))}</span>
                  <Anahtar acik={k.aktif} degisti={v => degistir('aktif', v)} />
                </div>
              </FormAlani>
            )}
          </div>
        </BolumKarti>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, flex: 'none' }}>
        <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('tb.Common.Cancel')} style={DUGME} onClick={() => !is.mesgul && kapat(false)} />
        <EylemDugmesi
          simge={KasaSimgeleri.Sec}
          metin={duzenleme ? t(anahtar('Guncelle')) : t('tb.Common.Save')}
          tur="onay"
          style={{ height: 44, minWidth: 140 }}
          onClick={() => void kaydet()}
        />
      </div>
    </ArkaOfisPenceresi>
  )
}
