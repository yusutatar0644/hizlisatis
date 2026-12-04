import { Para } from '../ortak/para'
import type { FisEkSatiri, FisVerisi, VergiKirilimSatiri } from './cizim/fis-sablon'

/**
 * FATURA → FİŞ YER TUTUCULARI (kurulu kasa FisVerisi.cs alan adları).
 *
 * PARA HESABI YAPILMAZ (G5): tutarların hepsi sunucunun fatura okuma
 * yanıtındandır — satır KDV dahil tutarı, başlık matrah/KDV/toplam, vergi
 * özeti (KDV kırılımı) ve ödemeler. İstemci yalnız ödemeleri yönteme göre
 * toplar (sunucudan alınan satırların toplanması, G7) ve metne çevirir.
 * KDV kırılımı yalnız şablonun `VergiKirilimi` satırıyla basılır; burada
 * sunucunun vergi özetinden KDV oranı başına `{ad: 'KDV', oran, tutar}` olur.
 */

/** Fatura okuma yanıtının fişin kullandığı alanları (iki head'in InvoiceWire'ı uyar). */
export interface FaturaFisGirdisi {
  docNum: string
  issueDate: string
  issueTime: string
  partnerName: string
  partnerCode: string
  compName: string
  phone: string
  email: string
  invoiceAddress: string
  invoiceDistrict: string
  invoiceCity: string
  taxExcAmount: Para
  taxAmount: Para
  taxIncAmount: Para
  lines: {
    productName: string
    mfrCode: string
    barcode: string
    quantity: number
    unit: string
    vatIncPrice: Para
    taxInclAmount: Para
    discountAmount: Para
    vatRate?: string
    paramSummary?: string
  }[]
  vergiOzeti?: { tur: number; oran: string; matrah?: Para; tutar: Para }[]
  payments: { method: number; amount: Para; amountLocal: Para }[]
}

export interface FisMagazasi {
  ad: string
  vergiNo: string
  vergiDairesi: string
  telefon: string
  gsm: string
  email: string
  adres: string
  ilIlce: string
}

/** Para metni: 1.234,56 — ondalık metinden, kayan nokta yok. */
export function paraMetni(p: Para): string {
  const [t0, k0 = ''] = p.yuvarla(2).metin().split('.')
  const eksi = t0.startsWith('-')
  const tam = (eksi ? t0.slice(1) : t0).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const kurus = k0.padEnd(2, '0').slice(0, 2)
  const sifir = /^0*$/.test(tam.replace(/\./g, '')) && /^0*$/.test(kurus)
  return `${eksi && !sifir ? '-' : ''}${tam},${kurus}`
}

const adetBicim = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3, useGrouping: false })

/** Oran metni ("20.00" → "20", "1.5" → "1,5"). */
export function oranMetni(oran: string | undefined): string {
  if (!oran) return ''
  const n = oran.trim().replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
  return n.replace('.', ',')
}

function tarih(iso: string): string {
  const [y, m, d] = (iso ?? '').slice(0, 10).split('-')
  return d && m && y ? `${d}.${m}.${y}` : ''
}

/** Ödeme yöntemleri (payments[].method): 1 nakit, 2 kredi kartı. */
export const ODEME_NAKIT = 1
export const ODEME_KART = 2
/** Vergi özeti türü: 1 KDV. */
export const VERGI_KDV = 1

export function faturaFisVerisi(
  f: FaturaFisGirdisi,
  magaza: FisMagazasi,
  kasiyerAd: string,
  paraBirimi: string,
): FisVerisi {
  const yerel = (p: { amount: Para; amountLocal: Para }) => (p.amountLocal.sifirMi() ? p.amount : p.amountLocal)
  const odeme = (yontem: number) => Para.topla(f.payments.filter((p) => p.method === yontem).map(yerel))
  const toplam = f.taxIncAmount
  const adet = f.lines.reduce((a, l) => a + (Number.isFinite(l.quantity) ? l.quantity : 0), 0)
  const fis: Record<string, string> = {
    MAGAZA_ADI: magaza.ad,
    VERGI_NO: magaza.vergiNo,
    VERGI_DAIRESI: magaza.vergiDairesi,
    MAGAZA_TELEFON: magaza.telefon,
    MAGAZA_GSM: magaza.gsm,
    MAGAZA_EMAIL: magaza.email,
    MAGAZA_ADRES: magaza.adres,
    MAGAZA_IL_ILCE: magaza.ilIlce,
    KASIYER_ADI: kasiyerAd,
    TARIH: tarih(f.issueDate),
    SAAT: (f.issueTime ?? '').slice(0, 5),
    FIS_NO: f.docNum ?? '',
    Z_NO: '',
    ARA_TOPLAM: paraMetni(f.taxExcAmount),
    KDV_TOPLAM: paraMetni(f.taxAmount),
    TOPLAM: paraMetni(toplam),
    NAKIT: paraMetni(odeme(ODEME_NAKIT)),
    KART: paraMetni(odeme(ODEME_KART)),
    ADET_SAYISI: adetBicim.format(Math.round(adet * 1000) / 1000),
    PARA_BIRIMI: paraBirimi,
    MUSTERI_ADI: f.compName || f.partnerName || '',
    MUSTERI_KODU: f.partnerCode ?? '',
    MUSTERI_TELEFON: f.phone ?? '',
    MUSTERI_EMAIL: f.email ?? '',
    MUSTERI_ADRES: [f.invoiceAddress, f.invoiceDistrict, f.invoiceCity].filter(Boolean).join(' '),
    ASKI_NO: '',
    ASKI_ACIKLAMA: '',
  }
  const urunler = f.lines.map((l) => ({
    URUN_ADI: (l.productName ?? '') + (l.paramSummary ? ` — ${l.paramSummary}` : ''),
    URUN_KODU: l.mfrCode ?? '',
    BARKOD: l.barcode ?? '',
    ADET: adetBicim.format(l.quantity ?? 0),
    BIRIM: l.unit ?? '',
    BIRIM_FIYAT: paraMetni(l.vatIncPrice),
    SATIR_TOPLAM: paraMetni(l.taxInclAmount),
    KDV_ORANI: l.vatRate ? `%${oranMetni(l.vatRate)}` : '',
  }))
  // Satır iskontosu kalemin altında: sunucunun gerçekleşen (KDV hariç) iskonto tutarı.
  const kalemNotlari = f.lines.map((l): FisEkSatiri | null =>
    l.discountAmount && !l.discountAmount.sifirMi() ? { sol: '  İskonto (KDV hariç)', sag: '-' + paraMetni(l.discountAmount.mutlak()) } : null,
  )
  const vergiKirilimi = (f.vergiOzeti ?? [])
    .filter((v) => v.tur === VERGI_KDV)
    .map((v): VergiKirilimSatiri => ({ ad: 'KDV', oran: oranMetni(v.oran), tutar: paraMetni(v.tutar) }))
  return {
    fis,
    urunler,
    kalemNotlari: kalemNotlari.some(Boolean) ? kalemNotlari : undefined,
    vergiKirilimi,
  }
}

/** Döviz kodu → fişte basılan birim (constants/doviz.ts DovizKodu sırası; 1 = TL). */
const PARA_KODLARI = ['', 'TL', 'USD', 'EUR', 'AUD', 'DKK', 'GBP', 'CHF', 'SEK', 'CAD', 'KWD', 'NOK', 'SAR', 'JPY', 'RON', 'RUB', 'CNY', 'PKR', 'QAR', 'KRW', 'AZN', 'AED', 'KZT']

export function paraBirimiAdi(curCode: number | undefined): string {
  return (curCode && PARA_KODLARI[curCode]) || 'TL'
}

/** Satış iadesi türleri (iade fişi türü pos_return_receipt): satış iade faturası, POS iadesi, iade makbuzları. */
export const IADE_TURLERI: readonly number[] = [1020, 1117, 1035, 1045, 1127]
/** Fiş basılabilen satış türleri (fatura, POS satışı, makbuz ve iadeleri). */
export const FIS_TURLERI: readonly number[] = [1019, 1021, 1034, 1044, 1126, ...IADE_TURLERI]
