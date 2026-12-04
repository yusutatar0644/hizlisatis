/**
 * Karekod (QR) kodlayıcısı — ISO/IEC 18004, hata düzeltme M, tek parça, ECI yok.
 *
 * Kaynak: ticaricore/docs/kilavuz/etiket-servis-standardi.md "Ortak çizim kuralı" — Karekod satırı.
 *
 * Kurulu kasa (hizlisatis `RuloKarekod`) modülleri ZXing.Net `Encoder.encode`
 * (EC M, CHARACTER_SET=UTF-8, DISABLE_ECI) ile üretir. Bu dosya ZXing'in
 * `qrcode/encoder` paketini (Encoder, MatrixUtil, MaskUtil, Reed–Solomon)
 * adım adım taşır; modül matrisi kasanınkiyle birebir aynıdır. Kip seçimi
 * (`chooseMode`), iki adımlı sürüm seçimi (`recommendVersion`), dolgu
 * (`terminateBits`), blok dağıtımı (`interleaveWithECBytes`), matris kurulumu
 * (`buildMatrix`) ve maske cezası (`MaskUtil`) ZXing'deki sırayla yapılır.
 * `qrcode-generator` paketinin maske seçimi ZXing'den farklı olduğu için
 * burada kullanılmaz.
 */

/* ---------- Kip ---------- */

export type KarekodKipi = 'Numeric' | 'Alphanumeric' | 'Byte'

/** Kip göstergesi (4 bit) — ZXing `Mode.getBits`. */
const KIP_BITLERI: Record<KarekodKipi, number> = { Numeric: 0x1, Alphanumeric: 0x2, Byte: 0x4 }

/** Karakter sayısı alanının bit genişliği: sürüm 1–9, 10–26, 27–40 — ZXing `Mode.getCharacterCountBits`. */
const SAYI_BITLERI: Record<KarekodKipi, [number, number, number]> = {
  Numeric: [10, 12, 14],
  Alphanumeric: [9, 11, 13],
  Byte: [8, 16, 16],
}

function sayiBitleri(kip: KarekodKipi, surum: number): number {
  const s = SAYI_BITLERI[kip]
  return surum <= 9 ? s[0] : surum <= 26 ? s[1] : s[2]
}

const ALFANUMERIK = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'

/** Alfanümerik tablo kodu; tabloda yoksa -1 — ZXing `getAlphanumericCode`. */
function alfanumerikKod(c: string): number {
  return ALFANUMERIK.indexOf(c)
}

/**
 * Kip içerikten — ZXing `Encoder.chooseMode`: rakam görüldü → sayısal,
 * alfanümerik tablodaki öteki karakter → alfanümerik, başka karakter → Byte.
 * Alfanümerik görüldüyse Alphanumeric, yalnız rakamsa Numeric.
 */
export function karekodKipi(icerik: string): KarekodKipi {
  let rakamVar = false
  let alfanumerikVar = false
  for (let i = 0; i < icerik.length; i++) {
    const c = icerik[i]
    if (c >= '0' && c <= '9') rakamVar = true
    else if (alfanumerikKod(c) !== -1) alfanumerikVar = true
    else return 'Byte'
  }
  if (alfanumerikVar) return 'Alphanumeric'
  if (rakamVar) return 'Numeric'
  return 'Byte'
}

/* ---------- Bit dizisi ---------- */

/** En anlamlı bitten başlayarak `sayi` değerinin son `adet` bitini ekler — ZXing `BitArray.appendBits`. */
function bitEkle(bitler: number[], deger: number, adet: number): void {
  for (let i = adet - 1; i >= 0; i--) bitler.push((deger >>> i) & 1)
}

function veriBitleri(icerik: string, kip: KarekodKipi, baytlar: Uint8Array): number[] {
  const b: number[] = []
  if (kip === 'Numeric') {
    // ZXing `appendNumericBytes`: üçlü 10, ikili 7, tekli 4 bit.
    let i = 0
    while (i < icerik.length) {
      const r1 = icerik.charCodeAt(i) - 48
      if (i + 2 < icerik.length) {
        bitEkle(b, r1 * 100 + (icerik.charCodeAt(i + 1) - 48) * 10 + (icerik.charCodeAt(i + 2) - 48), 10)
        i += 3
      } else if (i + 1 < icerik.length) {
        bitEkle(b, r1 * 10 + (icerik.charCodeAt(i + 1) - 48), 7)
        i += 2
      } else {
        bitEkle(b, r1, 4)
        i++
      }
    }
  } else if (kip === 'Alphanumeric') {
    // ZXing `appendAlphanumericBytes`: ikili 11, tekli 6 bit.
    let i = 0
    while (i < icerik.length) {
      const k1 = alfanumerikKod(icerik[i])
      if (i + 1 < icerik.length) {
        bitEkle(b, k1 * 45 + alfanumerikKod(icerik[i + 1]), 11)
        i += 2
      } else {
        bitEkle(b, k1, 6)
        i++
      }
    }
  } else {
    // ZXing `append8BitBytes`: UTF-8 baytları.
    for (const bayt of baytlar) bitEkle(b, bayt, 8)
  }
  return b
}

/* ---------- Sürüm tablosu (hata düzeltme M) ---------- */

/** Sürüm başına M seviyesi: [blok başına EC baytı, [blok sayısı, blok veri baytı]…] — ZXing `Version.VERSIONS`. */
const M_BLOKLARI: [number, [number, number][]][] = [
  [10, [[1, 16]]],
  [16, [[1, 28]]],
  [26, [[1, 44]]],
  [18, [[2, 32]]],
  [24, [[2, 43]]],
  [16, [[4, 27]]],
  [18, [[4, 31]]],
  [22, [[2, 38], [2, 39]]],
  [22, [[3, 36], [2, 37]]],
  [26, [[4, 43], [1, 44]]],
  [30, [[1, 50], [4, 51]]],
  [22, [[6, 36], [2, 37]]],
  [22, [[8, 37], [1, 38]]],
  [24, [[4, 40], [5, 41]]],
  [24, [[5, 41], [5, 42]]],
  [28, [[7, 45], [3, 46]]],
  [28, [[10, 46], [1, 47]]],
  [26, [[9, 43], [4, 44]]],
  [26, [[3, 44], [11, 45]]],
  [26, [[3, 41], [13, 42]]],
  [26, [[17, 42]]],
  [28, [[17, 46]]],
  [28, [[4, 47], [14, 48]]],
  [28, [[6, 45], [14, 46]]],
  [28, [[8, 47], [13, 48]]],
  [28, [[19, 46], [4, 47]]],
  [28, [[22, 45], [3, 46]]],
  [28, [[3, 45], [23, 46]]],
  [28, [[21, 45], [7, 46]]],
  [28, [[19, 47], [10, 48]]],
  [28, [[2, 46], [29, 47]]],
  [28, [[10, 46], [23, 47]]],
  [28, [[14, 46], [21, 47]]],
  [28, [[14, 46], [23, 47]]],
  [28, [[12, 47], [26, 48]]],
  [28, [[6, 47], [34, 48]]],
  [28, [[29, 46], [14, 47]]],
  [28, [[13, 46], [32, 47]]],
  [28, [[40, 47], [7, 48]]],
  [28, [[18, 47], [31, 48]]],
]

/** Hizalama deseni merkezleri — ZXing `Version.alignmentPatternCenters`. */
const HIZALAMA_MERKEZLERI: number[][] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90],
  [6, 28, 50, 72, 94],
  [6, 26, 50, 74, 98],
  [6, 30, 54, 78, 102],
  [6, 28, 54, 80, 106],
  [6, 32, 58, 84, 110],
  [6, 30, 58, 86, 114],
  [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122],
  [6, 30, 54, 78, 102, 126],
  [6, 26, 52, 78, 104, 130],
  [6, 30, 56, 82, 108, 134],
  [6, 34, 60, 86, 112, 138],
  [6, 30, 58, 86, 114, 142],
  [6, 34, 62, 90, 118, 146],
  [6, 30, 54, 78, 102, 126, 150],
  [6, 24, 50, 76, 102, 128, 154],
  [6, 28, 54, 80, 106, 132, 158],
  [6, 32, 58, 84, 110, 136, 162],
  [6, 26, 54, 82, 110, 138, 166],
  [6, 30, 58, 86, 114, 142, 170],
]

interface SurumBilgisi {
  surum: number
  toplamBayt: number
  veriBayti: number
  blokSayisi: number
}

/** Sürümün toplam/veri bayt ve blok sayısı (M). Toplam, blokların toplamıdır (ZXing `Version` kurucusu). */
export function karekodSurumu(surum: number): SurumBilgisi {
  const [ec, gruplar] = M_BLOKLARI[surum - 1]
  let toplamBayt = 0
  let blokSayisi = 0
  let ecToplam = 0
  for (const [adet, veri] of gruplar) {
    toplamBayt += adet * (veri + ec)
    blokSayisi += adet
    ecToplam += adet * ec
  }
  return { surum, toplamBayt, veriBayti: toplamBayt - ecToplam, blokSayisi }
}

/** İlk sığan sürüm; sığmıyorsa null — ZXing `chooseVersion`/`willFit`. */
function surumSec(bitSayisi: number): number | null {
  const gerekenBayt = Math.ceil(bitSayisi / 8)
  for (let v = 1; v <= 40; v++) if (karekodSurumu(v).veriBayti >= gerekenBayt) return v
  return null
}

/* ---------- Reed–Solomon (GF(256), 0x11D, üreteç tabanı 0) ---------- */

const GF_US = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_US[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x >= 256) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_US[i] = GF_US[i - 255]
}

function gfCarp(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : GF_US[GF_LOG[a] + GF_LOG[b]]
}

const ureticiOnbellegi = new Map<number, number[]>()

/** ∏(x − αⁱ), i = 0…derece−1; katsayılar yüksek dereceden — ZXing `ReedSolomonEncoder.buildGenerator`. */
function uretici(derece: number): number[] {
  const kayitli = ureticiOnbellegi.get(derece)
  if (kayitli) return kayitli
  let g = [1]
  for (let d = 0; d < derece; d++) {
    const yeni = new Array<number>(g.length + 1).fill(0)
    for (let i = 0; i < g.length; i++) {
      yeni[i] ^= g[i]
      yeni[i + 1] ^= gfCarp(g[i], GF_US[d])
    }
    g = yeni
  }
  ureticiOnbellegi.set(derece, g)
  return g
}

/** Veri baytlarının hata düzeltme baytları: veri(x)·x^n mod üreteç(x) — ZXing `generateECBytes`. */
export function hataDuzeltmeBaytlari(veri: ArrayLike<number>, adet: number): number[] {
  const g = uretici(adet)
  const kalan = new Array<number>(adet).fill(0)
  for (let i = 0; i < veri.length; i++) {
    const carpan = veri[i] ^ kalan[0]
    kalan.shift()
    kalan.push(0)
    if (carpan !== 0) for (let j = 0; j < adet; j++) kalan[j] ^= gfCarp(g[j + 1], carpan)
  }
  return kalan
}

/* ---------- Kod sözcükleri ---------- */

/** Sonlandırıcı, bayt hizası ve 0xEC/0x11 dolgusu — ZXing `terminateBits`. */
function sonlandir(bitler: number[], veriBayti: number): void {
  const kapasite = veriBayti * 8
  for (let i = 0; i < 4 && bitler.length < kapasite; i++) bitler.push(0)
  while (bitler.length % 8 !== 0) bitler.push(0)
  const dolgu = veriBayti - bitler.length / 8
  for (let i = 0; i < dolgu; i++) bitEkle(bitler, (i & 1) === 0 ? 0xec : 0x11, 8)
}

/** Blok veri ve EC baytlarını sütun sütun dizer — ZXing `interleaveWithECBytes`. */
function harmanla(bitler: number[], s: SurumBilgisi): number[] {
  const baytlar: number[] = []
  for (let i = 0; i < bitler.length; i += 8) {
    let b = 0
    for (let j = 0; j < 8; j++) b = (b << 1) | bitler[i + j]
    baytlar.push(b)
  }
  // ZXing `getNumDataBytesAndNumECBytesForBlockID`.
  const grup2 = s.toplamBayt % s.blokSayisi
  const grup1 = s.blokSayisi - grup2
  const toplam1 = Math.floor(s.toplamBayt / s.blokSayisi)
  const veri1 = Math.floor(s.veriBayti / s.blokSayisi)
  const ec1 = toplam1 - veri1
  const ec2 = toplam1 + 1 - (veri1 + 1)
  const bloklar: { veri: number[]; ec: number[] }[] = []
  let ofset = 0
  let enCokVeri = 0
  let enCokEc = 0
  for (let i = 0; i < s.blokSayisi; i++) {
    const veriAdet = i < grup1 ? veri1 : veri1 + 1
    const ecAdet = i < grup1 ? ec1 : ec2
    const veri = baytlar.slice(ofset, ofset + veriAdet)
    bloklar.push({ veri, ec: hataDuzeltmeBaytlari(veri, ecAdet) })
    enCokVeri = Math.max(enCokVeri, veriAdet)
    enCokEc = Math.max(enCokEc, ecAdet)
    ofset += veriAdet
  }
  const sonuc: number[] = []
  for (let i = 0; i < enCokVeri; i++) for (const b of bloklar) if (i < b.veri.length) bitEkle(sonuc, b.veri[i], 8)
  for (let i = 0; i < enCokEc; i++) for (const b of bloklar) if (i < b.ec.length) bitEkle(sonuc, b.ec[i], 8)
  return sonuc
}

/* ---------- Matris (ZXing MatrixUtil) ---------- */

/** -1 boş, 0 açık, 1 koyu; erişim [y][x] (ZXing `ByteMatrix`). */
type Matris = Int8Array[]

const BICIM_KOORDINATLARI: [number, number][] = [
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
  [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
]

function msbKonumu(deger: number): number {
  return 32 - Math.clz32(deger)
}

/** BCH kodu — ZXing `calculateBCHCode`. */
function bchKodu(deger: number, polinom: number): number {
  const p = msbKonumu(polinom)
  let d = deger << (p - 1)
  while (msbKonumu(d) >= p) d ^= polinom << (msbKonumu(d) - p)
  return d
}

/** Biçim bilgisi (15 bit, MSB önce): EC M (00) + maske, BCH 0x537, XOR 0x5412. */
function bicimBitleri(maske: number): number {
  const bilgi = (0x0 << 3) | maske
  return ((bilgi << 10) | bchKodu(bilgi, 0x537)) ^ 0x5412
}

/** Sürüm bilgisi (18 bit): sürüm + BCH 0x1F25. */
function surumBitleri(surum: number): number {
  return (surum << 12) | bchKodu(surum, 0x1f25)
}

/** Veri maskesi — ZXing `MaskUtil.getDataMaskBit`. */
function maskeBiti(maske: number, x: number, y: number): boolean {
  let ara: number
  switch (maske) {
    case 0:
      ara = (y + x) & 1
      break
    case 1:
      ara = y & 1
      break
    case 2:
      ara = x % 3
      break
    case 3:
      ara = (y + x) % 3
      break
    case 4:
      ara = (Math.floor(y / 2) + Math.floor(x / 3)) & 1
      break
    case 5: {
      const t = y * x
      ara = (t & 1) + (t % 3)
      break
    }
    case 6: {
      const t = y * x
      ara = ((t & 1) + (t % 3)) & 1
      break
    }
    default: {
      const t = y * x
      ara = ((t % 3) + ((y + x) & 1)) & 1
      break
    }
  }
  return ara === 0
}

function bulucuYerlestir(m: Matris, x0: number, y0: number): void {
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < 7; x++) {
      const kenar = x === 0 || x === 6 || y === 0 || y === 6
      const ic = x >= 2 && x <= 4 && y >= 2 && y <= 4
      m[y0 + y][x0 + x] = kenar || ic ? 1 : 0
    }
}

function temelDesenler(m: Matris, surum: number): void {
  const n = m.length
  // Bulucu desenler ve ayırıcılar — ZXing `embedPositionDetectionPatternsAndSeparators`.
  bulucuYerlestir(m, 0, 0)
  bulucuYerlestir(m, n - 7, 0)
  bulucuYerlestir(m, 0, n - 7)
  for (let x = 0; x < 8; x++) {
    m[7][x] = 0
    m[7][n - 8 + x] = 0
    m[n - 8][x] = 0
  }
  for (let y = 0; y < 7; y++) {
    m[y][7] = 0
    m[y][n - 8] = 0
    m[n - 7 + y][7] = 0
  }
  // Sol alttaki koyu modül — ZXing `embedDarkDotAtLeftBottomCorner`.
  m[n - 8][8] = 1
  // Hizalama desenleri: merkezi doluysa (bulucu) atlanır — ZXing `maybeEmbedPositionAdjustmentPatterns`.
  if (surum >= 2) {
    const merkezler = HIZALAMA_MERKEZLERI[surum - 1]
    for (const y of merkezler)
      for (const x of merkezler) {
        if (m[y][x] !== -1) continue
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) m[y + dy][x + dx] = Math.max(Math.abs(dx), Math.abs(dy)) === 1 ? 0 : 1
      }
  }
  // Zamanlama desenleri — ZXing `embedTimingPatterns`.
  for (let i = 8; i < n - 8; i++) {
    const bit = (i + 1) % 2
    if (m[6][i] === -1) m[6][i] = bit
    if (m[i][6] === -1) m[i][6] = bit
  }
}

function bicimYerlestir(m: Matris, maske: number): void {
  const n = m.length
  const bitler = bicimBitleri(maske)
  for (let i = 0; i < 15; i++) {
    // LSB'den MSB'ye — ZXing `embedTypeInfo`.
    const bit = (bitler >>> i) & 1
    const [x1, y1] = BICIM_KOORDINATLARI[i]
    m[y1][x1] = bit
    if (i < 8) m[8][n - i - 1] = bit
    else m[n - 7 + (i - 8)][8] = bit
  }
}

function surumYerlestir(m: Matris, surum: number): void {
  if (surum < 7) return
  const n = m.length
  const bitler = surumBitleri(surum)
  // ZXing `embedVersionInfo`: bitIndex 17'den aşağı sayar; BitArray'in 17. biti 18 bitlik değerin
  // EN DÜŞÜK bitidir (ilk eklenen bit MSB'dir). Bu yüzden (i, j) konumuna değerin (3i + j). biti
  // (LSB'den) düşer — ISO/IEC 18004 §7.10 yerleşimiyle aynı.
  let indeks = 17
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) {
      const bit = (bitler >>> (17 - indeks)) & 1
      indeks--
      m[n - 11 + j][i] = bit
      m[i][n - 11 + j] = bit
    }
}

function veriYerlestir(m: Matris, bitler: number[], maske: number): void {
  const n = m.length
  let indeks = 0
  let yon = -1
  let x = n - 1
  let y = n - 1
  while (x > 0) {
    if (x === 6) x -= 1
    while (y >= 0 && y < n) {
      for (let i = 0; i < 2; i++) {
        const xx = x - i
        if (m[y][xx] !== -1) continue
        let bit = indeks < bitler.length ? bitler[indeks++] : 0
        if (maskeBiti(maske, xx, y)) bit ^= 1
        m[y][xx] = bit
      }
      y += yon
    }
    yon = -yon
    y += yon
    x -= 2
  }
  if (indeks !== bitler.length) throw new Error(`karekod: ${indeks}/${bitler.length} bit yerleşti`)
}

/** ZXing `MatrixUtil.buildMatrix`. */
function matrisKur(m: Matris, bitler: number[], surum: number, maske: number): void {
  for (const satir of m) satir.fill(-1)
  temelDesenler(m, surum)
  bicimYerlestir(m, maske)
  surumYerlestir(m, surum)
  veriYerlestir(m, bitler, maske)
}

/* ---------- Maske cezası (ZXing MaskUtil: N1 3, N2 3, N3 40, N4 10) ---------- */

function kural1Yon(m: Matris, yatay: boolean): number {
  const n = m.length
  let ceza = 0
  for (let i = 0; i < n; i++) {
    let ayni = 0
    let onceki = -1
    for (let j = 0; j < n; j++) {
      const bit = yatay ? m[i][j] : m[j][i]
      if (bit === onceki) ayni++
      else {
        if (ayni >= 5) ceza += 3 + (ayni - 5)
        ayni = 1
        onceki = bit
      }
    }
    if (ayni >= 5) ceza += 3 + (ayni - 5)
  }
  return ceza
}

function kural2(m: Matris): number {
  const n = m.length
  let ceza = 0
  for (let y = 0; y < n - 1; y++)
    for (let x = 0; x < n - 1; x++) {
      const d = m[y][x]
      if (d === m[y][x + 1] && d === m[y + 1][x] && d === m[y + 1][x + 1]) ceza++
    }
  return 3 * ceza
}

function yatayBeyaz(satir: Int8Array, bas: number, son: number): boolean {
  if (bas < 0 || satir.length < son) return false
  for (let i = bas; i < son; i++) if (satir[i] === 1) return false
  return true
}

function dikeyBeyaz(m: Matris, sutun: number, bas: number, son: number): boolean {
  if (bas < 0 || m.length < son) return false
  for (let i = bas; i < son; i++) if (m[i][sutun] === 1) return false
  return true
}

function kural3(m: Matris): number {
  const n = m.length
  let adet = 0
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const s = m[y]
      if (
        x + 6 < n &&
        s[x] === 1 && s[x + 1] === 0 && s[x + 2] === 1 && s[x + 3] === 1 && s[x + 4] === 1 && s[x + 5] === 0 && s[x + 6] === 1 &&
        (yatayBeyaz(s, x - 4, x) || yatayBeyaz(s, x + 7, x + 11))
      )
        adet++
      if (
        y + 6 < n &&
        m[y][x] === 1 && m[y + 1][x] === 0 && m[y + 2][x] === 1 && m[y + 3][x] === 1 && m[y + 4][x] === 1 && m[y + 5][x] === 0 && m[y + 6][x] === 1 &&
        (dikeyBeyaz(m, x, y - 4, y) || dikeyBeyaz(m, x, y + 7, y + 11))
      )
        adet++
    }
  return 40 * adet
}

function kural4(m: Matris): number {
  const n = m.length
  let koyu = 0
  for (const s of m) for (let x = 0; x < n; x++) if (s[x] === 1) koyu++
  const toplam = n * n
  return Math.floor((Math.abs(koyu * 2 - toplam) * 10) / toplam) * 10
}

/** Matrisin maske cezası — ZXing `Encoder.calculateMaskPenalty`. */
function maskeCezasi(m: Matris): number {
  return kural1Yon(m, true) + kural1Yon(m, false) + kural2(m) + kural3(m) + kural4(m)
}

/* ---------- Kodlayıcı ---------- */

export interface KarekodSonucu {
  kip: KarekodKipi
  surum: number
  maske: number
  /** [satır][sütun], true = koyu; sessiz bölge yoktur. */
  moduller: boolean[][]
}

/** İçeriği kodlar (ZXing `Encoder.encode`); boş içerik ya da kapasite aşımında null. */
export function karekodKodla(icerik: string): KarekodSonucu | null {
  if (icerik.length === 0) return null
  const kip = karekodKipi(icerik)
  const baytlar = kip === 'Byte' ? new TextEncoder().encode(icerik) : new Uint8Array(0)
  const veri = veriBitleri(icerik, kip, baytlar)
  // ZXing `recommendVersion`: önce sürüm 1'in sayı alanıyla geçici sürüm, sonra kesin sürüm.
  const gecici = surumSec(4 + sayiBitleri(kip, 1) + veri.length)
  if (gecici === null) return null
  const surum = surumSec(4 + sayiBitleri(kip, gecici) + veri.length)
  if (surum === null) return null
  const s = karekodSurumu(surum)

  const harfSayisi = kip === 'Byte' ? baytlar.length : icerik.length
  const sayiBiti = sayiBitleri(kip, surum)
  if (harfSayisi >= 1 << sayiBiti) return null
  const bitler: number[] = []
  bitEkle(bitler, KIP_BITLERI[kip], 4)
  bitEkle(bitler, harfSayisi, sayiBiti)
  for (const b of veri) bitler.push(b)
  if (bitler.length > s.veriBayti * 8) return null
  sonlandir(bitler, s.veriBayti)
  const son = harmanla(bitler, s)

  const n = 17 + 4 * surum
  const m: Matris = Array.from({ length: n }, () => new Int8Array(n))
  // ZXing `chooseMaskPattern`: en düşük ceza, eşitlikte küçük numara.
  let enIyi = 0
  let enDusuk = Infinity
  for (let maske = 0; maske < 8; maske++) {
    matrisKur(m, son, surum, maske)
    const ceza = maskeCezasi(m)
    if (ceza < enDusuk) {
      enDusuk = ceza
      enIyi = maske
    }
  }
  matrisKur(m, son, surum, enIyi)
  return { kip, surum, maske: enIyi, moduller: m.map((s) => Array.from(s, (d) => d === 1)) }
}

/* ---------- Önbellek ve dış yüz ---------- */

const ONBELLEK_BOYU = 32
const onbellek = new Map<string, boolean[][] | null>()

/** İçeriğin modül matrisi: [satır][sütun], true = koyu; kodlanamıyorsa (boş içerik, kapasite aşımı) null. */
export function karekodModulleri(icerik: string): boolean[][] | null {
  let m = onbellek.get(icerik)
  if (m === undefined) {
    m = karekodKodla(icerik)?.moduller ?? null
    if (onbellek.size >= ONBELLEK_BOYU) onbellek.delete(onbellek.keys().next().value as string)
    onbellek.set(icerik, m)
  }
  // Önbellekteki matris çağıranın değişikliğinden korunur.
  return m && m.map((s) => s.slice())
}

/** Matrisin satırları "0101…" metniyle (ortak örneklerin `moduller` alanı). */
export function modulMetni(m: boolean[][]): string[] {
  return m.map((s) => s.map((d) => (d ? '1' : '0')).join(''))
}
