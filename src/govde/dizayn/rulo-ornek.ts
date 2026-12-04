// Rulo tasarımcısının ÖRNEK BELGE VERİSİ — önizleme ve "Test bas" bunu basar (Web Ticari
// rulo düzenleyicisinin örneği, Hızlı Satış `RuloVarsayilan.Ornek` düzeninde). Değerler sabit
// metindir (para TR yazımıyla, sunucu metni gibi); hesap yapılmaz (G5). Gerçek kayıt ya da
// kişisel veri taşımaz. Makbuz türleri üç ödeme satırı, evrak türleri üç kalem ve üç KDV oranlı
// vergi kırılımı taşır.
import { EVRAK_TIPLERI } from '../evrak/tasarim'
import type { RuloEvrakTipi } from '../evrak/rulo'
import type { RuloBelgeTuru, RuloBelgeVerisi } from '../fis/cizim/rulo-belge'

/** Rulo belge türünün evrak tipi. */
export const RULO_EVRAK_TIPI: Record<RuloBelgeTuru, RuloEvrakTipi> = {
  TahsilatMakbuzu: 'collection_receipt',
  OdemeMakbuzu: 'payment_receipt',
  Fatura: 'invoice',
  Irsaliye: 'despatch',
  Siparis: 'order',
  Teklif: 'offer',
}

const ONEK: Record<RuloEvrakTipi, string> = {
  invoice: 'FT',
  despatch: 'IR',
  order: 'SP',
  offer: 'TK',
  collection_receipt: 'TM',
  payment_receipt: 'OM',
}

const MAGAZA: RuloBelgeVerisi['magaza'] = {
  ad: 'Örnek Mağaza',
  vergiNo: '1234567890',
  vergiDairesi: 'Kadıköy',
  telefon: '0216 555 00 00',
  gsm: '0532 000 00 00',
  email: 'bilgi@ornek.com.tr',
  adres: 'Atatürk Cad. No:1',
  ilIlce: 'Kadıköy / İstanbul',
}

const CARI: RuloBelgeVerisi['cari'] = {
  unvan: 'Yıldız Market Ltd. Şti.',
  kod: 'C-0042',
  vkn: '9876543210',
  vergiDairesi: 'Üsküdar',
  adres: 'Bağdat Cad. No:45 Kadıköy İstanbul',
  tel: '0216 555 44 33',
  eposta: 'muhasebe@ornek.com.tr',
}

export function ruloOrnekVerisi(tur: RuloBelgeTuru): RuloBelgeVerisi {
  const tip = RULO_EVRAK_TIPI[tur]
  const belgeAdi = EVRAK_TIPLERI.find((x) => x.tip === tip)?.belgeAdi ?? 'BELGE'
  const ortak = { belgeAdi, belgeNo: `MRK-${ONEK[tip]}-2026-000042`, tarih: '21.10.2026', saat: '14:35', duzenleyen: 'Ayşe Demir', paraBirimi: 'TL' }
  if (tip === 'collection_receipt' || tip === 'payment_receipt') {
    return {
      tur,
      magaza: MAGAZA,
      cari: CARI,
      belge: {
        ...ortak,
        vade: '',
        belgeNotu: tip === 'payment_receipt' ? 'Cari hesaba mahsuben ödenmiştir.' : 'Cari hesaba mahsuben tahsil edilmiştir.',
        araToplam: '',
        iskontoToplam: '',
        netToplam: '',
        kdvToplam: '',
        toplam: '15.000,00',
        odemeTipi: 'Karma',
        satisci: 'Ali Demir',
        toplamMiktar: '',
        kalanTutar: '',
        paylasimBaglantisi: '',
      },
      odemeSatirlari: [
        { odemeTuru: 'Nakit', aciklama: 'Genel Kasa', vade: '21.10.2026', tutar: '5.000,00', doviz: 'TL' },
        { odemeTuru: 'Havale', aciklama: 'Banka hesabı · HV-42', vade: '21.10.2026', tutar: '6.000,00', doviz: 'TL' },
        { odemeTuru: 'Çek', aciklama: 'Çek No: 123456 · Ekim ayı mal bedeline karşılık alınan vadeli çek', vade: '21.11.2026', tutar: '4.000,00', doviz: 'TL' },
      ],
      kalemler: [],
      vergiKirilimi: [],
      hesap:
        tip === 'collection_receipt'
          ? { paraBirimi: 'TL', oncekiBakiye: '18.250,00 (B)', belgeEtkisi: '15.000,00 (A)', belgeSonrasiBakiye: '3.250,00 (B)', cariBakiye: '3.250,00 (B)' }
          : { paraBirimi: 'TL', oncekiBakiye: '15.000,00 (A)', belgeEtkisi: '15.000,00 (B)', belgeSonrasiBakiye: '0,00', cariBakiye: '0,00' },
      odemeDokumu: [
        { ad: 'Nakit', tutar: '5.000,00', doviz: 'TL' },
        { ad: 'Havale/EFT', tutar: '6.000,00', doviz: 'TL' },
        { ad: 'Çek/Senet', tutar: '4.000,00', doviz: 'TL' },
      ],
    }
  }
  const fatura = tip === 'invoice'
  return {
    tur,
    magaza: MAGAZA,
    cari: CARI,
    belge: {
      ...ortak,
      vade: '20.11.2026',
      belgeNotu: 'Teslimat hafta içi 09:00-17:00 arasında yapılır.',
      araToplam: '2.001,33',
      iskontoToplam: '19,70',
      netToplam: '1.981,63',
      kdvToplam: '204,76',
      toplam: '2.206,09',
      odemeTipi: fatura ? 'Karma' : '',
      satisci: 'Ali Demir',
      toplamMiktar: '32',
      kalanTutar: fatura ? '1.206,09 TL' : '',
      paylasimBaglantisi: fatura ? 'https://ornek.example.test/api/belge/ornek/0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' : '',
    },
    odemeSatirlari: [],
    kalemler: [
      { urunKodu: 'URN-001', urunAdi: 'Portakal Suyu 1L', barkod: '8690000000010', adet: '5', birim: 'Adet', birimFiyat: '108,25', satirIskonto: '', kdvOrani: '%20', kdvTutari: '108,25', satirToplam: '649,50' },
      { urunKodu: 'URN-003', urunAdi: 'Sütlü Çikolata 80g Fındıklı Aile Boyu Paket', barkod: '8690000000034', adet: '24', birim: 'Adet', birimFiyat: '37,92', satirIskonto: '', kdvOrani: '%10', kdvTutari: '91,01', satirToplam: '1.001,09' },
      { urunKodu: 'URN-005', urunAdi: 'Beyaz Peynir 500g', barkod: '8690000000058', adet: '3', birim: 'Adet', birimFiyat: '189,90', satirIskonto: '19,70', kdvOrani: '%1', kdvTutari: '5,50', satirToplam: '555,50' },
    ],
    vergiKirilimi: [
      { ad: 'KDV', oran: '20', tutar: '108,25' },
      { ad: 'KDV', oran: '10', tutar: '91,01' },
      { ad: 'KDV', oran: '1', tutar: '5,50' },
    ],
    hesap: fatura
      ? { paraBirimi: 'TL', oncekiBakiye: '2.500,00 (B)', belgeEtkisi: '1.206,09 (B)', belgeSonrasiBakiye: '3.706,09 (B)', cariBakiye: '3.706,09 (B)' }
      : { paraBirimi: 'TL', oncekiBakiye: '', belgeEtkisi: '', belgeSonrasiBakiye: '', cariBakiye: '2.500,00 (B)' },
    odemeDokumu: fatura ? [{ ad: 'Nakit', tutar: '1.000,00', doviz: 'TL' }] : [],
  }
}
