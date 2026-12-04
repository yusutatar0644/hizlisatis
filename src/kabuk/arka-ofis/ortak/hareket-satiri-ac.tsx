// SATIRDAN BELGEYE (Hızlı Satış `MusteriDetayPaneli/HesapDetayPaneli.SatirAcAsync` + `HedefiAcAsync`) — cari ve
// kasa/banka detay panelleri bu kancayı paylaşır. Yolu gövde çözer (`duzeltmeHedefiCoz`, Hızlı Satış
// `HareketDuzeltme.CozAsync`):
//
// - POS evrakı → POS evrakı formu; satış (iade) faturası → satış faturası formu, düzeltme kipinde;
// - tahsilat/ödeme → cari hareket formu, düzeltme kipinde; kasa dekontu → hesap hareketi formu;
// - burada formu olmayan belge için nedeni ve yeri bantta (uyarı) söylenir.
//
// `ac(satir)`: devir/boş satırda bir şey yapmaz. Kaydedildiyse "Ekstre.Duzeltildi" bandı gösterilir, müşteri ve
// hesap sorguları tazelenir (G33) ve belge numarası döner; aksi null. `ogesi` çağıranın ağacına bir kez
// yerleştirilir. Hedef pencereler tembel yüklenir: pencere ağı ortak parçaları da kullandığından döngüsel içe
// aktarma doğmaz.
import { lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { t } from '@/metin'
import type { EkstreSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import type { ArkaOfisIsi } from './is-durumu'
import { devirMi } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import { duzeltmeHedefiCoz, duzeltilenCari, type DuzeltmeHedefi } from '@/govde/arka-ofis/hareket-duzeltme/hareket-duzeltme'
import { dekontHesabi, duzeltmeOkuyuculari, hareketHesaplari } from '@/tel/api/arka-ofis/musteriler/hareket'
import { qk } from '@/tel/api/arka-ofis/musteriler/qk'

const PosEvrakFormPenceresi = lazy(() => import('../fatura/PosEvrakFormPenceresi'))
const SatisFaturaFormPenceresi = lazy(() => import('../fatura/SatisFaturaFormPenceresi'))
const CariHareketPenceresi = lazy(() => import('../musteriler/CariHareketPenceresi'))
const HesapHareketPenceresi = lazy(() => import('../hesaplar/HesapHareketPenceresi'))

export interface HareketSatiriAcici {
  ac: (satir: EkstreSatiri | null) => Promise<string | null>
  ogesi: ReactNode
}

/** Açık hedef pencere ve onu bekleyen sözün çözücüsü. */
type AcikHedef = { hedef: DuzeltmeHedefi; hesap?: Awaited<ReturnType<typeof hareketHesaplari>> }

export function useHareketSatiriAc(is: ArkaOfisIsi): HareketSatiriAcici {
  const qc = useQueryClient()
  const [acik, setAcik] = useState<AcikHedef | null>(null)
  const coz = useRef<((belgeNo: string | null) => void) | null>(null)

  const bitir = useCallback((belgeNo: string | null) => {
    setAcik(null)
    const c = coz.current
    coz.current = null
    c?.(belgeNo)
  }, [])

  const ac = useCallback(
    async (satir: EkstreSatiri | null): Promise<string | null> => {
      if (!satir || devirMi(satir) || satir.transUid.length === 0) return null
      let hedef: DuzeltmeHedefi | null = null
      let hesaplar: AcikHedef['hesap']
      const tamam = await is.calistir(async () => {
        hedef = await duzeltmeHedefiCoz(satir, duzeltmeOkuyuculari(satir))
        if (hedef.tur === 'dekont') hesaplar = await qc.fetchQuery({ queryKey: qk.hesaplar(), queryFn: hareketHesaplari })
      })
      if (!tamam || !hedef) return null
      const h = hedef as DuzeltmeHedefi
      if (h.tur === 'engel') {
        is.bantGoster(h.mesaj.length > 0 ? h.mesaj : t('Ekstre.DuzeltilemezGenel'), 'uyari')
        return null
      }
      const belgeNo = await new Promise<string | null>(r => {
        coz.current = r
        setAcik({ hedef: h, hesap: hesaplar })
      })
      if (belgeNo === null) return null
      is.bantGoster(t('Ekstre.Duzeltildi', belgeNo), 'basari')
      await Promise.all([qc.invalidateQueries({ queryKey: qk.kok }), qc.invalidateQueries({ queryKey: ['ao-hesaplar'] })])
      return belgeNo
    },
    [is, qc],
  )

  let pencere: ReactNode = null
  if (acik) {
    const h = acik.hedef
    switch (h.tur) {
      case 'posFisi':
        pencere = <PosEvrakFormPenceresi uid={h.faturaUid} kapat={k => bitir(k ? h.belgeNo : null)} />
        break
      case 'satisFaturasi':
        pencere = (
          <SatisFaturaFormPenceresi
            acilis={{ kip: 'duzeltme', tur: h.faturaTuru, faturaUid: h.faturaUid }}
            kapat={s => bitir(s.kaydedildi ? (s.belgeNo ?? h.belgeNo) : null)}
          />
        )
        break
      case 'odeme':
        pencere = <CariHareketPenceresi musteri={duzeltilenCari(h.odeme)} evrakTuru={h.odeme.transType} duzeltilen={h.odeme} kapat={bitir} />
        break
      case 'dekont':
        pencere = <HesapHareketPenceresi hesap={dekontHesabi(h.dekont, acik.hesap ?? [])} tur={h.dekont.entry ? 'giris' : 'cikis'} duzeltilen={h.dekont} kapat={bitir} />
        break
    }
  }

  return { ac, ogesi: pencere ? <Suspense fallback={null}>{pencere}</Suspense> : null }
}
