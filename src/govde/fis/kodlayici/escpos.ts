import type { Raster } from '../raster'
import { BaytYazici, kopyaSayisi, type KodlamaSecenekleri } from './ortak'

/** `GS v 0` tek komutta en çok bu kadar satır taşınır (yazıcı arabellekleri). */
export const ESCPOS_BANT_SATIRI = 255

/**
 * ESC/POS: `1B 40` (başlat); görüntü en çok 255 satırlık bantlar hâlinde
 * `1D 76 30 00 {R%256} {R/256} {h%256} {h/256}` + bant verisi; ardından
 * `1B 64 04` (4 satır besle) ve fişte `1D 56 42 00` (kes). `n` kopya bütün
 * dizinin `n` kez yinelenmesidir; sürekli kâğıt bayrağı etkisizdir (etiket
 * kılavuzu "Kodlama sözleşmesi"). Çıktı tek seferde ayrılır.
 */
export function escposKodla(r: Raster, s: KodlamaSecenekleri): Uint8Array {
  const bantlar = Math.ceil(r.yukseklik / ESCPOS_BANT_SATIRI)
  const kes = s.ortam === 'fis'
  const tekBoy = 2 + bantlar * 8 + r.veri.length + 3 + (kes ? 4 : 0)
  const n = kopyaSayisi(s.kopya)
  const w = new BaytYazici(tekBoy * n)
  for (let k = 0; k < n; k++) {
    w.bayt(0x1b, 0x40)
    for (let y = 0; y < r.yukseklik; y += ESCPOS_BANT_SATIRI) {
      const h = Math.min(ESCPOS_BANT_SATIRI, r.yukseklik - y)
      w.bayt(0x1d, 0x76, 0x30, 0x00, r.satirBayt % 256, Math.floor(r.satirBayt / 256), h % 256, Math.floor(h / 256))
      w.kopyala(r.veri.subarray(y * r.satirBayt, (y + h) * r.satirBayt))
    }
    w.bayt(0x1b, 0x64, 0x04)
    if (kes) w.bayt(0x1d, 0x56, 0x42, 0x00)
  }
  return w.sonuc()
}
