import type { EvrakTip } from '@/tel/api/evrak-sablon'
import { ekstreYerlesimVerisi, ornekEkstreVerisi } from './ekstre'
import { EVRAK_TIPLERI, tutarYaziyla } from './tasarim'
import type { EvrakVerisi } from './render'

/**
 * Tasarımcı önizlemesi için örnek belge verisi — gerçek çıktıyla aynı motoru
 * besler. Gerçek belge verisi toplama (evrakVerisiGetir) HOST uygulamadadır:
 * belge listeleri ve compat istemcileri uygulamaya özgüdür, paket yalnız
 * tasarım + render + örnek veriyi taşır.
 */

const nf = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const para = (n: number) => nf.format(n) + ' ₺'

export function ornekEvrakVerisi(tip: EvrakTip): EvrakVerisi {
  if (tip === 'partner_statement') {
    const v = ekstreYerlesimVerisi(ornekEkstreVerisi(), '2026-07-24')
    return { ...v, alanlar: { ...v.alanlar, firmaKep: 'ornekticaret@hs01.kep.tr' } }
  }
  const belgeAdi = EVRAK_TIPLERI.find((x) => x.tip === tip)?.belgeAdi ?? 'BELGE'
  if (tip === 'collection_receipt' || tip === 'payment_receipt') {
    return {
      alanlar: { firmaAdi: 'Örnek Ticaret A.Ş.', firmaKep: 'ornekticaret@hs01.kep.tr', belgeAdi, belgeNo: 'TH-2026-0042', tarih: '07.10.2026',
        cariUnvan: 'Yıldız Market Ltd. Şti.', cariVkn: '1234567890', cariVergiDairesi: 'Kadıköy',
        cariAdres: 'Kadıköy / İstanbul', cariTel: '0216 555 44 33',
        belgeNotu: 'Cari hesaba mahsuben tahsil edilmiştir.', genelToplam: para(15000),
        genelToplamYaziyla: tutarYaziyla(15000), sayfa: '' },
      kalemler: [
        { sira: '1', kod: 'Nakit', ad: 'Genel Kasa', birim: 'TL', vade: '07.10.2026', tutar: nf.format(5000) },
        { sira: '2', kod: 'Havale', ad: 'Banka hesabı · HV-42', birim: 'TL', vade: '07.10.2026', tutar: nf.format(6000) },
        { sira: '3', kod: 'Alınan Çek', ad: 'Çek No: 123456', birim: 'TL', vade: '07.11.2026', tutar: nf.format(4000) },
      ],
    }
  }

  const urunler = [
    ['Portakal Suyu 1L', 'URN-001', 5, 108.25, 20],
    ['Elma Suyu 1L', 'URN-002', 12, 33.25, 20],
    ['Sütlü Çikolata 80g', 'URN-003', 24, 37.92, 10],
    ['Tam Yağlı Süt 1L', 'URN-004', 6, 42.5, 1],
    ['Beyaz Peynir 500g', 'URN-005', 3, 189.9, 1],
    ['Zeytinyağı 1L', 'URN-006', 2, 419.0, 20],
    ['Makarna 500g', 'URN-007', 18, 24.75, 1],
    ['Pirinç 1kg', 'URN-008', 4, 96.4, 1],
  ] as const

  let araToplam = 0
  let kdvToplam = 0
  const kalemler = urunler.map(([ad, kod, miktar, fiyat, kdvOran], i) => {
    const tutar = miktar * fiyat
    const kdv = (tutar * kdvOran) / 100
    araToplam += tutar
    kdvToplam += kdv
    return {
      sira: String(i + 1),
      kod,
      barkod: `869000000001${i}`,
      ad,
      miktar: nf.format(miktar),
      birim: 'Adet',
      birimFiyat: nf.format(fiyat),
      iskonto: '—',
      kdvOran: String(kdvOran),
      kdvTutar: nf.format(kdv),
      tutar: nf.format(tutar),
      tutarKdvli: nf.format(tutar + kdv),
    }
  })
  const genel = araToplam + kdvToplam

  return {
    alanlar: {
      firmaAdi: 'Örnek Ticaret A.Ş.',
      firmaKep: 'ornekticaret@hs01.kep.tr',
      belgeAdi,
      belgeNo: 'FT-2026-0042',
      tarih: '24.07.2026',
      vade: '31.08.2026',
      cariUnvan: 'Yıldız Market Ltd. Şti.',
      cariVkn: '1234567890',
      cariVergiDairesi: 'Kadıköy',
      cariAdres: 'Atatürk Cad. No:45 Kadıköy / İstanbul',
      cariTel: '0216 555 44 33',
      cariEposta: 'muhasebe@yildizmarket.com',
      belgeNotu: 'Teslimat hafta içi 09:00-17:00 arasında yapılır.',
      araToplam: para(araToplam),
      iskonto: para(0),
      kdv: para(kdvToplam),
      genelToplam: para(genel),
      genelToplamYaziyla: tutarYaziyla(genel),
      odenen: para(1000),
      kalan: para(genel - 1000),
      plaka: '34 ABC 123',
      sofor: 'Mehmet Kaya',
      sevkAdresi: 'Depo: Ankara Yolu 12. km No:8 Gebze / Kocaeli',
      sayfa: '',
      ...(tip === 'shipping_label' ? ORNEK_KARGO : {}),
    },
    kalemler: tip === 'shipping_label' ? kalemler.slice(0, 4) : kalemler,
  }
}

/** Kargo Fişi önizlemesinin kargo ve teslim alanları (sabit örnek; gerçek kayıt değildir). */
const ORNEK_KARGO: Record<string, string> = {
  belgeNo: 'SP-2026-0042',
  kargoFirmasi: 'Örnek Kargo A.Ş.',
  kargoVkn: '1111111111',
  kargoTakipKodu: 'KRG2026004200',
  kargoBedeli: para(89.9),
  kargoOdeyen: 'Alıcı',
  kargoNotu: 'Kırılacak eşya — dikkatli taşıyın.',
  sevkAlici: 'Ayşe Yıldız',
  sevkAdresi: 'Bağdat Cad. No:45 D:3 Kadıköy İstanbul',
  sevkIlce: 'Kadıköy',
  sevkIl: 'İstanbul',
  sevkUlke: 'Türkiye',
  sevkPostaKodu: '34710',
}
