// Fatura ailesinin sorgu anahtarları (G33): tek kök `ao-fatura`. Belge yazımından sonra köke ve
// etkilenen ailelerin köklerine (`ao-musteriler`, `ao-hesaplar`, `ao-stok`) invalidate edilir.
export const qk = {
  kok: ['ao-fatura'] as const,
  fatura: (uid: string) => [...qk.kok, 'fatura', uid] as const,
  kurTaslagi: (uid: string) => [...qk.kok, 'kur-taslagi', uid] as const,
  dovizler: () => [...qk.kok, 'dovizler'] as const,
  dovizKurlari: () => [...qk.kok, 'doviz-kurlari'] as const,
  odemeKosullari: () => [...qk.kok, 'odeme-kosullari'] as const,
  personeller: () => [...qk.kok, 'personeller'] as const,
  hesaplar: () => [...qk.kok, 'hesaplar'] as const,
  vergiKatalogu: () => [...qk.kok, 'vergi-katalogu'] as const,
  istisnaKodlari: () => [...qk.kok, 'istisna-kodlari'] as const,
  kdvDepartmanlari: () => [...qk.kok, 'kdv-departmanlari'] as const,
  birimler: (urunUid: string) => [...qk.kok, 'birimler', urunUid] as const,
  urunArama: (arama: string) => [...qk.kok, 'urun-arama', arama] as const,
  musteriArama: (arama: string) => [...qk.kok, 'musteri-arama', arama] as const,
}

/** Belge yazımının değiştirdiği ailelerin kökleri. */
export const YAZIM_KOKLERI = [['ao-fatura'], ['ao-musteriler'], ['ao-hesaplar'], ['ao-stok']] as const
