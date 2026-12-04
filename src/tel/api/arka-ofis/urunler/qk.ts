// G33: ÜRÜNLER penceresi ailesinin sorgu anahtarları tek kökten (`ao-urunler`); her yazımdan sonra köke
// invalidate edilir. Kategori, KDV departmanı ve döviz listeleri kendi modüllerinin anahtarlarıyla iner
// (o pencerelerin yazımı buradaki kartı da tazeler).
import type { UrunListeSuzgeci } from '@/govde/arka-ofis/urunler/liste'

export const qk = {
  kok: ['ao-urunler'] as const,
  liste: (p: { arama: string; durum: number; kategoriUid: string; sayfa: number; suzgec: UrunListeSuzgeci }) => [...qk.kok, 'liste', p] as const,
  kart: (uid: string) => [...qk.kok, 'kart', uid] as const,
  genel: (uid: string) => [...qk.kok, 'genel', uid] as const,
  stok: (uid: string) => [...qk.kok, 'stok', uid] as const,
  fiyatlar: (uid: string) => [...qk.kok, 'fiyatlar', uid] as const,
  birimler: (uid: string) => [...qk.kok, 'birimler', uid] as const,
  hareketler: (uid: string, baslangic: string, bitis: string) => [...qk.kok, 'hareketler', uid, baslangic, bitis] as const,
  tanim: (anahtar: number) => [...qk.kok, 'tanim', anahtar] as const,
  koleksiyonlar: () => [...qk.kok, 'koleksiyonlar'] as const,
  sayaclar: () => [...qk.kok, 'sayaclar'] as const,
  firmaBirimleri: () => [...qk.kok, 'firma-birimleri'] as const,
  formVarsayilani: () => [...qk.kok, 'form-varsayilani'] as const,
}
