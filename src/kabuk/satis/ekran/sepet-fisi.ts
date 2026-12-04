// AÇIK SEPETİN BİLGİ FİŞİ — F12 (Yazdır) ve askı fişi: kaydedilmemiş sepetin fiş yer tutucuları. Tutarlar
// gövdenin sepet kırılımındandır (`kirilimCoz`, G5); burada yalnız metne çevrilir. Kaydedilmiş satışın fişi
// sunucunun faturasından basılır (`fisiYenidenBas`), bu dosya ona dokunmaz.
import type { FisVerisi, VergiKirilimSatiri } from '@/govde/fis/cizim/fis-sablon'
import { oranMetni, paraMetni } from '@/govde/fis/fis-verisi'
import { Para } from '@/govde/ortak/para'
import { adetSayisi, kirilimCoz, miktarGoster, type Sepet } from '@/govde/satis'

export interface SepetFisiBaglami {
  kasiyerAd: string
  musteriAd?: string
  musteriKodu?: string
  musteriTelefon?: string
  askiNo?: string
  askiAciklama?: string
  an: Date
}

const iki = (n: number) => String(n).padStart(2, '0')

export function sepetFisVerisi(sepet: Sepet, b: SepetFisiBaglami): FisVerisi {
  const k = kirilimCoz(sepet)
  const kdvGruplari = new Map<number, Para>()
  for (const s of k.satirlar) kdvGruplari.set(s.satir.kdvOrani, (kdvGruplari.get(s.satir.kdvOrani) ?? Para.SIFIR).topla(s.kdv))
  const vergiKirilimi: VergiKirilimSatiri[] = [...kdvGruplari.entries()]
    .sort((a, b2) => a[0] - b2[0])
    .map(([oran, tutar]) => ({ ad: 'KDV', oran: oranMetni(String(oran)), tutar: paraMetni(tutar) }))
  const fis: Record<string, string> = {
    KASIYER_ADI: b.kasiyerAd,
    TARIH: `${iki(b.an.getDate())}.${iki(b.an.getMonth() + 1)}.${b.an.getFullYear()}`,
    SAAT: `${iki(b.an.getHours())}:${iki(b.an.getMinutes())}`,
    FIS_NO: '',
    Z_NO: '',
    ARA_TOPLAM: paraMetni(k.toplamMatrah),
    KDV_TOPLAM: paraMetni(k.toplamKdv),
    TOPLAM: paraMetni(k.toplamKdvDahil),
    NAKIT: '',
    KART: '',
    ADET_SAYISI: miktarGoster(adetSayisi(sepet)),
    PARA_BIRIMI: 'TL',
    MUSTERI_ADI: b.musteriAd ?? '',
    MUSTERI_KODU: b.musteriKodu ?? '',
    MUSTERI_TELEFON: b.musteriTelefon ?? '',
    MUSTERI_EMAIL: '',
    MUSTERI_ADRES: '',
    ASKI_NO: b.askiNo ?? '',
    ASKI_ACIKLAMA: b.askiAciklama ?? '',
  }
  const urunler = k.satirlar.map((s) => ({
    URUN_ADI: s.satir.ad,
    URUN_KODU: s.satir.kod,
    BARKOD: s.satir.barkod,
    ADET: miktarGoster(s.satir.miktar),
    BIRIM: s.satir.birim,
    BIRIM_FIYAT: paraMetni(s.satir.fiyat),
    SATIR_TOPLAM: paraMetni(s.kdvDahil),
    KDV_ORANI: `%${s.satir.kdvOrani}`,
  }))
  return { fis, urunler, vergiKirilimi }
}
