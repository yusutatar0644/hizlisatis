import { listFisSablonlari, type EvrakSablonu } from '@/tel/api/evrak-sablon'
import { invoiceClient } from '@/tel/api/fatura'
import { listStores, type StoreItem } from '@/tel/api/store'
import { baskiSablonu, FIS_SABLON_TURU, fisSatirlari, sutunSayisi, type FisCiktiSatiri } from './cizim/fis-sablon'
import { faturaFisVerisi, IADE_TURLERI, paraBirimiAdi, type FisMagazasi } from './fis-verisi'

/**
 * Fişin verisi bu head'in mevcut okuma uçlarından toplanır: fatura
 * (EvrakServisi/FaturaGetir), fiş tasarımı (YonetimServisi/EvrakSablonListele,
 * tür `pos_receipt` / `pos_return_receipt` — Hızlı Satış'la ortak şablon
 * ailesi; varsayılan seçilir, yoksa ilki) ve mağaza künyesi. Tasarım ya da
 * mağaza okunamazsa fiş varsayılan düzenle YİNE basılır.
 */
export interface HazirFis {
  satirlar: FisCiktiSatiri[]
  sutun: number
  genislikMm: number
  belgeNo: string
}

export async function faturaFisiHazirla(uid: string, kasiyerAd: string, magazaUid?: string): Promise<HazirFis> {
  const f = (await invoiceClient.getInvoice({ uid })).item
  if (!f) throw new Error('Belge bulunamadı.')
  const tur = IADE_TURLERI.includes(f.transType) ? 'iade' : 'satis'
  const [tasarimlar, magaza] = await Promise.all([
    listFisSablonlari(FIS_SABLON_TURU[tur]).catch(() => [] as EvrakSablonu[]),
    magazaKunyesiGetir(magazaUid),
  ])
  const sablon = baskiSablonu(tasarimlar, tur)
  const veri = faturaFisVerisi(f, magaza, kasiyerAd, paraBirimiAdi(f.curCode))
  return { satirlar: fisSatirlari(sablon, veri), sutun: sutunSayisi(sablon.genislikMm), genislikMm: sablon.genislikMm, belgeNo: f.docNum }
}

/** Mağaza künyesi (fiş ve rulo belgenin [MAGAZA_*] alanları): kullanıcının mağazası, yoksa merkez, yoksa ilki. */
export function magazaKunyesi(magazalar: readonly StoreItem[], magazaUid?: string): FisMagazasi {
  const m = magazalar.find((s) => s.uid === magazaUid) ?? magazalar.find((s) => s.parentUid === '') ?? magazalar[0]
  return {
    ad: m?.storeName ?? '',
    vergiNo: m?.taxNumber ?? '',
    vergiDairesi: m?.taxOffice ?? '',
    telefon: m?.tel1 ?? '',
    gsm: m?.gsm ?? '',
    email: m?.email ?? '',
    adres: m?.address ?? '',
    ilIlce: [m?.city, m?.district].filter(Boolean).join(' '),
  }
}

/** Mağaza künyesini okur; okunamazsa boş künye (çıktı yine basılır). */
export async function magazaKunyesiGetir(magazaUid?: string): Promise<FisMagazasi> {
  return magazaKunyesi(await listStores().catch(() => [] as StoreItem[]), magazaUid)
}
