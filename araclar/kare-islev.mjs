// Kare karşılaştırmasının saf işlevleri (plan §7.2): PNG çözme/kodlama, maske ve piksel farkı.
// Paket kullanmaz; yalnız Node'un zlib'i. Dosya, ağ ya da süreç işi burada yoktur.
import { deflateSync, inflateSync } from 'node:zlib'

const PNG_IMZASI = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** Eşik: fark oranı bunu aşan ekran raporda kırmızıdır (plan §7.2). */
export const ESIK_ORAN = 0.01
/** Bir pikselin "farklı" sayılması için en büyük kanal farkı (yazı tipi kenar yumuşatma gürültüsünü eler). */
export const KANAL_TOLERANSI = 24

/** @typedef {{ en: number, boy: number, veri: Uint8Array }} Goruntu  RGBA, satır satır */
/** @typedef {{ x: number, y: number, en: number, boy: number }} Dikdortgen */

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}

/** 8 bit, aralıksız (interlace yok) PNG'yi RGBA'ya çözer: gri, gri+alfa, RGB, RGBA, palet. */
export function pngCoz(tampon) {
  const t = Buffer.from(tampon)
  if (t.length < 8 || !t.subarray(0, 8).equals(PNG_IMZASI)) throw new Error('PNG imzası yok')
  let konum = 8
  let en = 0
  let boy = 0
  let renkTuru = 0
  const idat = []
  let palet = null
  while (konum + 8 <= t.length) {
    const uzunluk = t.readUInt32BE(konum)
    const tur = t.toString('latin1', konum + 4, konum + 8)
    const govde = t.subarray(konum + 8, konum + 8 + uzunluk)
    if (tur === 'IHDR') {
      en = govde.readUInt32BE(0)
      boy = govde.readUInt32BE(4)
      if (govde[8] !== 8) throw new Error('yalnız 8 bit PNG desteklenir')
      renkTuru = govde[9]
      if (govde[12] !== 0) throw new Error('aralıklı (interlace) PNG desteklenmez')
    } else if (tur === 'PLTE') palet = govde
    else if (tur === 'IDAT') idat.push(govde)
    else if (tur === 'IEND') break
    konum += 12 + uzunluk
  }
  const kanal = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[renkTuru]
  if (!kanal) throw new Error(`desteklenmeyen renk türü ${renkTuru}`)
  const ham = inflateSync(Buffer.concat(idat))
  const satirUzunlugu = en * kanal
  const cozulmus = Buffer.alloc(satirUzunlugu * boy)
  for (let y = 0; y < boy; y++) {
    const filtre = ham[y * (satirUzunlugu + 1)]
    const kaynak = y * (satirUzunlugu + 1) + 1
    const hedef = y * satirUzunlugu
    for (let i = 0; i < satirUzunlugu; i++) {
      const x = ham[kaynak + i]
      const sol = i >= kanal ? cozulmus[hedef + i - kanal] : 0
      const ust = y > 0 ? cozulmus[hedef - satirUzunlugu + i] : 0
      const solUst = y > 0 && i >= kanal ? cozulmus[hedef - satirUzunlugu + i - kanal] : 0
      let v
      switch (filtre) {
        case 0: v = x; break
        case 1: v = x + sol; break
        case 2: v = x + ust; break
        case 3: v = x + ((sol + ust) >> 1); break
        case 4: v = x + paeth(sol, ust, solUst); break
        default: throw new Error(`bilinmeyen PNG süzgeci ${filtre}`)
      }
      cozulmus[hedef + i] = v & 255
    }
  }
  const veri = new Uint8Array(en * boy * 4)
  for (let i = 0; i < en * boy; i++) {
    const k = i * kanal
    let r, g, b, a
    if (renkTuru === 6) [r, g, b, a] = [cozulmus[k], cozulmus[k + 1], cozulmus[k + 2], cozulmus[k + 3]]
    else if (renkTuru === 2) [r, g, b, a] = [cozulmus[k], cozulmus[k + 1], cozulmus[k + 2], 255]
    else if (renkTuru === 0) [r, g, b, a] = [cozulmus[k], cozulmus[k], cozulmus[k], 255]
    else if (renkTuru === 4) [r, g, b, a] = [cozulmus[k], cozulmus[k], cozulmus[k], cozulmus[k + 1]]
    else {
      const p = cozulmus[k] * 3
      ;[r, g, b, a] = [palet?.[p] ?? 0, palet?.[p + 1] ?? 0, palet?.[p + 2] ?? 0, 255]
    }
    veri.set([r, g, b, a], i * 4)
  }
  return { en, boy, veri }
}

let crcTablosu
function crc32(tampon) {
  if (!crcTablosu) {
    crcTablosu = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      crcTablosu[n] = c >>> 0
    }
  }
  let c = 0xffffffff
  for (const b of tampon) c = crcTablosu[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function parca(tur, govde) {
  const uzunluk = Buffer.alloc(4)
  uzunluk.writeUInt32BE(govde.length)
  const tbs = Buffer.concat([Buffer.from(tur, 'latin1'), govde])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(tbs))
  return Buffer.concat([uzunluk, tbs, crc])
}

/** RGBA görüntüyü PNG'ye kodlar (süzgeçsiz). */
export function pngKodla({ en, boy, veri }) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(en, 0)
  ihdr.writeUInt32BE(boy, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const ham = Buffer.alloc((en * 4 + 1) * boy)
  for (let y = 0; y < boy; y++) {
    ham[y * (en * 4 + 1)] = 0
    Buffer.from(veri.buffer, veri.byteOffset + y * en * 4, en * 4).copy(ham, y * (en * 4 + 1) + 1)
  }
  return Buffer.concat([PNG_IMZASI, parca('IHDR', ihdr), parca('IDAT', deflateSync(ham)), parca('IEND', Buffer.alloc(0))])
}

/** Kenarı g'ye göre kırpılmış görüntü (sol üst köşeden en × boy). */
export function kirp(g, en, boy) {
  const e = Math.min(en, g.en)
  const b = Math.min(boy, g.boy)
  const veri = new Uint8Array(en * boy * 4)
  for (let y = 0; y < b; y++) veri.set(g.veri.subarray(y * g.en * 4, (y * g.en + e) * 4), y * en * 4)
  return { en, boy, veri }
}

/** Görüntüden (x, y, en, boy) bölgesini keser; sınır dışı kısım atılır. */
export function bolge(g, x, y, en, boy) {
  const e = Math.max(0, Math.min(en, g.en - x))
  const b = Math.max(0, Math.min(boy, g.boy - y))
  const veri = new Uint8Array(e * b * 4)
  for (let j = 0; j < b; j++) veri.set(g.veri.subarray(((y + j) * g.en + x) * 4, ((y + j) * g.en + x + e) * 4), j * e * 4)
  return { en: e, boy: b, veri }
}

/**
 * Maske dikdörtgenleri: negatif x/y sağ/alt kenardan ölçülür (`x: -300` = sağdan 300 px içeride başlar).
 * Görüntü sınırına kırpılır.
 * @param {Dikdortgen[]} maskeler
 */
export function maskeleriCoz(maskeler, en, boy) {
  return maskeler.map((m) => {
    const x0 = m.x < 0 ? en + m.x : m.x
    const y0 = m.y < 0 ? boy + m.y : m.y
    const x = Math.max(0, x0)
    const y = Math.max(0, y0)
    return { x, y, en: Math.max(0, Math.min(m.en, en - x)), boy: Math.max(0, Math.min(m.boy, boy - y)) }
  })
}

/** Maske bitmap'i: 1 = karşılaştırma dışı. */
export function maskeBitmap(maskeler, en, boy) {
  const b = new Uint8Array(en * boy)
  for (const m of maskeleriCoz(maskeler, en, boy)) {
    for (let y = m.y; y < m.y + m.boy; y++) b.fill(1, y * en + m.x, y * en + m.x + m.en)
  }
  return b
}

/**
 * İki görüntüyü karşılaştırır. Boyutlar farklıysa ikisi de büyük olana göre (sol üst köşeden) tamamlanır;
 * taşan alan fark sayılır ve `boyutFarki` doldurulur. Maskeli pikseller ne paya ne paydaya girer.
 * @returns {{ oran: number, farkli: number, toplam: number, boyutFarki: null | { a: [number, number], b: [number, number] }, fark: Goruntu }}
 */
export function karsilastir(a, b, { maskeler = [], tolerans = KANAL_TOLERANSI } = {}) {
  const en = Math.max(a.en, b.en)
  const boy = Math.max(a.boy, b.boy)
  const boyutFarki = a.en === b.en && a.boy === b.boy ? null : { a: [a.en, a.boy], b: [b.en, b.boy] }
  const x = boyutFarki ? kirp(a, en, boy) : a
  const y = boyutFarki ? kirp(b, en, boy) : b
  const maske = maskeBitmap(maskeler, en, boy)
  const fark = new Uint8Array(en * boy * 4)
  let farkli = 0
  let toplam = 0
  for (let i = 0; i < en * boy; i++) {
    const k = i * 4
    if (maske[i]) {
      // Maskeli alan fark görüntüsünde soluk mavi.
      fark.set([200, 215, 240, 255], k)
      continue
    }
    toplam++
    // Boyut dışında kalan (taşan) alan her zaman farklıdır.
    const px = i % en
    const py = (i - px) / en
    const tasan = px >= Math.min(a.en, b.en) || py >= Math.min(a.boy, b.boy)
    let d = 0
    for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(x.veri[k + c] - y.veri[k + c]))
    if (tasan || d > tolerans) {
      farkli++
      fark.set([255, 0, 0, 255], k)
    } else {
      // Aynı alan: gri tonlu soluk özgün görüntü.
      const g = Math.round(255 - (255 - (x.veri[k] + x.veri[k + 1] + x.veri[k + 2]) / 3) * 0.25)
      fark.set([g, g, g, 255], k)
    }
  }
  return { oran: toplam === 0 ? 0 : farkli / toplam, farkli, toplam, boyutFarki, fark: { en, boy, veri: fark } }
}

/** Oran eşiği aşıyor mu (kırmızı)? */
export function kirmiziMi(oran, esik = ESIK_ORAN) {
  return oran > esik
}

/** Yüzde biçimi, tr-TR (iki hane). */
export function yuzde(oran) {
  return (oran * 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
}
