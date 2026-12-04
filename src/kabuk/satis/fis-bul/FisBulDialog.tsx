// FİŞ BUL — iade sepetinin "Fiş bul" hapı, Ctrl+F8 ve okutulan fiş barkodu (Hızlı Satış FisBulDialog,
// 760×480). Belge numarasıyla fatura sunucudan okunur; aynı numaralı birden çok fiş varsa adaylar listelenir
// ve kasiyer çift tıklayarak seçer. İade edilebilir satırlar gövdenin kuralıyla çıkar (`fistenIadeSatirlari`:
// daha önce iade edilen miktar düşülür, satır kaynak fiş satırına bağlanır — G61 §9). Seçim yoksa
// bütün satırlar iade edilir.
//
// Seçenek: `baslangicNo` fiş barkodundan gelen belge no (doluysa açılışta kendiliğinden sorgulanır) ve
// isteğe bağlı `sorgu` (testler sahtesini verir). Sonuç: iade sepetine eklenecek satırlar; vazgeçte null.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Diyalog, Izgara, KasaAlan, KasaDugme, MesgulKatmani, type IzgaraSutunu, type Onem } from '@/bilesen'
import { Para } from '@/govde/ortak/para'
import { fisAciklamasi, fistenIadeSatirlari, iadeEdilecekler, miktarGoster, tlBicim, type SepetSatiri } from '@/govde/satis'
import { faturaBelgeNoIleBul, faturaGetir } from '@/govde/satis/satis-sunucusu'
import { MesajBandi } from '@/kabuk/arka-ofis/ortak'
import { t } from '@/metin'
import type { Invoice, InvoiceListItem } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import type { SatisDiyalogOzellikleri } from '../diyalog/diyalog-ac'
import { hataMetni } from '../satis-denetcisi'

export interface FisBulSorgusu {
  belgeNoIleBul: (no: string) => Promise<{ fatura: Invoice | null; adaylar: readonly InvoiceListItem[] }>
  getir: (uid: string) => Promise<Invoice | null>
}

export interface FisBulDialogSecenek {
  baslangicNo: string
  sorgu?: FisBulSorgusu
}
export type FisBulDialogSonuc = readonly SepetSatiri[]

const VARSAYILAN_SORGU: FisBulSorgusu = { belgeNoIleBul: faturaBelgeNoIleBul, getir: faturaGetir }

function Isaret({ isaretli }: { isaretli: boolean }) {
  return (
    <span
      aria-hidden
      data-isaretli={isaretli ? 'true' : undefined}
      style={{
        width: 18,
        height: 18,
        borderRadius: 3,
        border: '1px solid var(--tb-control-border)',
        background: isaretli ? 'var(--tb-accent)' : 'var(--tb-input)',
        color: 'var(--tb-accent-fg, #fff)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 12,
      }}
    >
      {isaretli ? '✓' : ''}
    </span>
  )
}

export default function FisBulDialog({ secenek, bitir }: SatisDiyalogOzellikleri<FisBulDialogSecenek, FisBulDialogSonuc>) {
  const sorgu = secenek.sorgu ?? VARSAYILAN_SORGU
  const [no, setNo] = useState(secenek.baslangicNo.trim())
  const [satirlar, setSatirlar] = useState<readonly SepetSatiri[]>([])
  const [adaylar, setAdaylar] = useState<readonly InvoiceListItem[] | null>(null)
  const [aciklama, setAciklama] = useState('')
  const [isaretli, setIsaretli] = useState<ReadonlySet<string>>(new Set())
  const [imlec, setImlec] = useState<string | null>(null)
  const [bant, setBant] = useState<{ mesaj: string; onem: Onem } | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const kutu = useRef<HTMLInputElement>(null)

  const yukle = (f: Invoice) => {
    setAdaylar(null)
    setSatirlar(fistenIadeSatirlari(f))
    setIsaretli(new Set())
    setAciklama(fisAciklamasi(f))
    setBant(null)
  }

  const calistir = async (is: () => Promise<void>) => {
    setMesgul(true)
    try {
      await is()
    } catch (e) {
      setBant({ mesaj: hataMetni(e), onem: 'hata' })
    } finally {
      setMesgul(false)
    }
  }

  const bul = (aranan = no) =>
    calistir(async () => {
      const n = aranan.trim()
      if (n.length === 0) return
      const y = await sorgu.belgeNoIleBul(n)
      if (y.adaylar.length > 1) {
        setSatirlar([])
        setAdaylar(y.adaylar)
        setAciklama('')
        setBant({ mesaj: t('FisBul.Adaylar', y.adaylar.length), onem: 'bilgi' })
        return
      }
      if (!y.fatura) {
        setSatirlar([])
        setAdaylar(null)
        setAciklama('')
        setBant({ mesaj: t('FisBul.Yok', n), onem: 'uyari' })
        return
      }
      yukle(y.fatura)
    })

  const adaySec = (a: InvoiceListItem) =>
    calistir(async () => {
      const f = await sorgu.getir(a.uid)
      if (!f) {
        setBant({ mesaj: t('FisBul.Yok', a.docNum), onem: 'uyari' })
        return
      }
      yukle(f)
    })

  useEffect(() => {
    kutu.current?.focus()
    if (secenek.baslangicNo.trim().length > 0) void bul(secenek.baslangicNo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const degistir = (kimlik: string) =>
    setIsaretli((o) => {
      const y = new Set(o)
      if (y.has(kimlik)) y.delete(kimlik)
      else y.add(kimlik)
      return y
    })

  const satirSutunlari = useMemo<IzgaraSutunu<SepetSatiri>[]>(
    () => [
      { kimlik: 'isaret', baslik: '', genislik: 44, hiza: 'orta', boyutlanir: false, deger: (s) => <Isaret isaretli={isaretli.has(s.kimlik)} /> },
      { kimlik: 'ad', baslik: t('Satis.Sutun.Urun'), genislik: 280, deger: (s) => s.ad },
      { kimlik: 'miktar', baslik: t('Satis.Sutun.Miktar'), genislik: 80, para: true, deger: (s) => miktarGoster(s.miktar) },
      { kimlik: 'fiyat', baslik: t('Satis.Sutun.Fiyat'), genislik: 100, para: true, deger: (s) => tlBicim(s.fiyat) },
      { kimlik: 'kdv', baslik: t('Urun.Kdv'), genislik: 70, para: true, deger: (s) => String(s.kdvOrani) },
    ],
    [isaretli],
  )
  const adaySutunlari = useMemo<IzgaraSutunu<InvoiceListItem>[]>(
    () => [
      { kimlik: 'no', baslik: t('Rapor.BelgeNo'), genislik: 160, deger: (a) => a.docNum },
      { kimlik: 'tarih', baslik: t('FisBul.Tarih'), genislik: 110, deger: (a) => a.issueDate },
      { kimlik: 'cari', baslik: t('FisBul.Cari'), genislik: 260, deger: (a) => a.partnerName },
      { kimlik: 'tutar', baslik: t('FisBul.Tutar'), genislik: 110, para: true, deger: (a) => tlBicim(Para.oku(a.docAmount || '0')) },
    ],
    [],
  )

  const kabul = () => {
    const s = iadeEdilecekler(
      satirlar.filter((x) => isaretli.has(x.kimlik)),
      satirlar,
    )
    if (!s) return
    bitir(s)
  }

  return (
    <Diyalog
      acik
      baslik={t('FisBul.Baslik')}
      aciklama={aciklama || undefined}
      genislik={760}
      yukseklik={480}
      kaydir={false}
      tamamMetni={t('FisBul.IadeEt')}
      iptalMetni={t('tb.Common.Cancel')}
      tamamEtkin={satirlar.length > 0 && adaylar === null}
      kabul={kabul}
      vazgec={() => bitir(null)}
    >
      <div data-fis-bul="" style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minHeight: 0, position: 'relative' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <KasaAlan
            ref={kutu}
            olcu="form"
            ipucu={t('Rapor.BelgeNo')}
            value={no}
            onChange={(e) => setNo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              e.stopPropagation()
              void bul()
            }}
            kutuStili={{ width: 220 }}
          />
          <KasaDugme kip="kenarli" onClick={() => void bul()} style={{ height: 40, padding: '0 16px' }}>
            {t('FisBul.Bul')}
          </KasaDugme>
        </div>
        <MesajBandi bant={bant} kapat={() => setBant(null)} />
        {adaylar !== null ? (
          <Izgara
            veri={adaylar}
            sutunlar={adaySutunlari}
            satirKimligi={(a) => a.uid}
            secili={imlec}
            seciliDegisti={(k) => setImlec(k)}
            etkinlestir={(a) => void adaySec(a)}
            style={{ flex: 1, minHeight: 0 }}
          />
        ) : (
          <Izgara
            veri={satirlar}
            sutunlar={satirSutunlari}
            satirKimligi={(s) => s.kimlik}
            secili={imlec}
            seciliDegisti={(k) => {
              setImlec(k)
              if (k !== null) degistir(k)
            }}
            etkinlestir={() => undefined}
            style={{ flex: 1, minHeight: 0 }}
          />
        )}
        <MesgulKatmani gorunur={mesgul} />
      </div>
    </Diyalog>
  )
}
