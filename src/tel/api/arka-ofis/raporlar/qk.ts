// Günlük Kasa Raporu sorgu anahtarları (G33): tek kök `ao-gunluk-kasa`; arşive kayıt sonrası köke
// invalidate edilir.
export const qk = {
  kok: ['ao-gunluk-kasa'] as const,
  rapor: (gun: string, kasiyerUid: string) => [...qk.kok, 'rapor', gun, kasiyerUid] as const,
  kasiyerler: (kullaniciUid: string) => [...qk.kok, 'kasiyerler', kullaniciUid] as const,
  magaza: (magazaUid: string) => [...qk.kok, 'magaza', magazaUid] as const,
}
