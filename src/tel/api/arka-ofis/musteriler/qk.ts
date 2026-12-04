// MÜŞTERİLER sorgu anahtarları (G33): tek kök `ao-musteriler`; her yazımdan sonra köke invalidate edilir.
export const qk = {
  kok: ['ao-musteriler'] as const,
  liste: (arama: string, durum: number, sayfa: number) => [...qk.kok, 'liste', arama, durum, sayfa] as const,
  kart: (uid: string) => [...qk.kok, 'kart', uid] as const,
  defter: (uid: string, bas: string, bit: string) => [...qk.kok, 'defter', uid, bas, bit] as const,
  hesaplar: () => [...qk.kok, 'hesaplar'] as const,
  dovizler: () => [...qk.kok, 'dovizler'] as const,
  sayaclar: () => [...qk.kok, 'sayaclar'] as const,
  fiyatListeleri: () => [...qk.kok, 'fiyat-listeleri'] as const,
  odemeKosullari: () => [...qk.kok, 'odeme-kosullari'] as const,
  personel: () => [...qk.kok, 'personel'] as const,
  etiketBoyutlari: () => [...qk.kok, 'etiket-boyutlari'] as const,
  etiketDegerleri: (boyutUid: string, cariUid: string) => [...qk.kok, 'etiket-degerleri', boyutUid, cariUid] as const,
  ekstreSablonlari: () => [...qk.kok, 'ekstre-sablonlari'] as const,
}

