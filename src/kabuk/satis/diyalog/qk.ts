// Satış diyaloglarının sorgu anahtarları (G33): her biri tek kökten türer; invalidation köke bağlanır.
export const satisDiyalogQk = {
  kok: ['satis-diyalog'] as const,
  aski: {
    kok: ['satis-diyalog', 'aski'] as const,
    liste: () => ['satis-diyalog', 'aski', 'liste'] as const,
    detay: (uid: string) => ['satis-diyalog', 'aski', 'detay', uid] as const,
  },
  musteriler: () => ['satis-diyalog', 'musteriler'] as const,
  urunler: () => ['satis-diyalog', 'urunler'] as const,
  kdv: () => ['satis-diyalog', 'kdv'] as const,
  birimler: () => ['satis-diyalog', 'birimler'] as const,
  hesaplar: (tur: string) => ['satis-diyalog', 'hesaplar', tur] as const,
  fiyatListeleri: () => ['satis-diyalog', 'fiyat-listeleri'] as const,
  ayar: (ad: string) => ['satis-diyalog', 'ayar', ad] as const,
}
