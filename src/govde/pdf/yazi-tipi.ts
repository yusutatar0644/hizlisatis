/**
 * BELGE PDF YAZI TİPİ — Inter Regular/Bold (yazi-tipleri/KAYNAK.txt). Dosyalar
 * uygulamanın kendi derlemesindedir (Vite içerik özetli varlık; PWA önbelleği);
 * dış adres yoktur (G44 CSP).
 *
 * `glifleriHizala`: paket dosyalarının glif uzunlukları çift değildir; fontkit
 * alt küme çıkarırken kısa (16 bit, ikiye bölünmüş) loca seçer ve tek uzunluklu
 * glifler kayar — harfler PDF'te boş basılır (ölçüldü: "KALIN" → "K IN"). Glifler
 * bellekte 2 bayta hizalanır; glif verisi ve diğer tablolar aynen kalır.
 */

/** Bir PDF'in iki yazı tipinin baytları. */
export interface YaziTipiBaytlari {
  normal: Uint8Array
  kalin: Uint8Array
}

/** Yazı tipinin dikey ölçüleri (em oranı): CSS yarım aralık modelinin girdisi. */
export interface YaziOlculeri {
  /** Taban çizgisinin üstü (pozitif, em). */
  yukselen: number
  /** Taban çizgisinin altı (pozitif, em). */
  alcalan: number
}

function u16(d: DataView, o: number) {
  return d.getUint16(o)
}
function u32(d: DataView, o: number) {
  return d.getUint32(o)
}

interface Tablo {
  etiket: string
  veri: Uint8Array
}

function tablolariOku(bayt: Uint8Array): { surum: number; tablolar: Tablo[] } {
  const d = new DataView(bayt.buffer, bayt.byteOffset, bayt.byteLength)
  const surum = u32(d, 0)
  const sayi = u16(d, 4)
  const tablolar: Tablo[] = []
  for (let i = 0; i < sayi; i++) {
    const k = 12 + 16 * i
    const etiket = String.fromCharCode(bayt[k], bayt[k + 1], bayt[k + 2], bayt[k + 3])
    const ofset = u32(d, k + 8)
    const uzunluk = u32(d, k + 12)
    tablolar.push({ etiket, veri: bayt.subarray(ofset, ofset + uzunluk) })
  }
  return { surum, tablolar }
}

function tabloBul(tablolar: Tablo[], etiket: string): Uint8Array {
  const t = tablolar.find((x) => x.etiket === etiket)
  if (!t) throw new Error(`Yazı tipinde ${etiket} tablosu yok.`)
  return t.veri
}

function sagMa(veri: Uint8Array): number {
  const kopya = new Uint8Array(Math.ceil(veri.length / 4) * 4)
  kopya.set(veri)
  const d = new DataView(kopya.buffer)
  let toplam = 0
  for (let i = 0; i < kopya.length; i += 4) toplam = (toplam + d.getUint32(i)) >>> 0
  return toplam
}

/**
 * Glifleri 2 bayta hizalanmış TrueType yazı tipi döndürür (uzun loca). Glifleri
 * zaten hizalı ya da `glyf` taşımayan yazı tipi olduğu gibi döner.
 */
export function glifleriHizala(bayt: Uint8Array): Uint8Array {
  const { surum, tablolar } = tablolariOku(bayt)
  if (!tablolar.some((t) => t.etiket === 'glyf')) return bayt
  const head = tabloBul(tablolar, 'head')
  const hd = new DataView(head.buffer, head.byteOffset, head.byteLength)
  const uzunLoca = hd.getInt16(50) === 1
  const maxp = tabloBul(tablolar, 'maxp')
  const glifSayisi = new DataView(maxp.buffer, maxp.byteOffset, maxp.byteLength).getUint16(4)
  const loca = tabloBul(tablolar, 'loca')
  const ld = new DataView(loca.buffer, loca.byteOffset, loca.byteLength)
  const ofsetler: number[] = []
  for (let i = 0; i <= glifSayisi; i++) ofsetler.push(uzunLoca ? ld.getUint32(i * 4) : ld.getUint16(i * 2) * 2)
  if (ofsetler.every((o) => o % 2 === 0)) return bayt

  const glyf = tabloBul(tablolar, 'glyf')
  const parcalar: Uint8Array[] = []
  const yeniOfsetler: number[] = [0]
  let konum = 0
  for (let i = 0; i < glifSayisi; i++) {
    const g = glyf.subarray(ofsetler[i], ofsetler[i + 1])
    const hizali = g.length % 2 === 0 ? g : (() => { const p = new Uint8Array(g.length + 1); p.set(g); return p })()
    parcalar.push(hizali)
    konum += hizali.length
    yeniOfsetler.push(konum)
  }
  const yeniGlyf = new Uint8Array(konum)
  let k = 0
  for (const p of parcalar) {
    yeniGlyf.set(p, k)
    k += p.length
  }
  const yeniLoca = new Uint8Array((glifSayisi + 1) * 4)
  const yld = new DataView(yeniLoca.buffer)
  yeniOfsetler.forEach((o, i) => yld.setUint32(i * 4, o))
  const yeniHead = head.slice()
  new DataView(yeniHead.buffer).setInt16(50, 1)
  new DataView(yeniHead.buffer).setUint32(8, 0) // checkSumAdjustment yeniden hesaplanmaz; sıfırlanır.

  const yeni = tablolar.map((t) =>
    t.etiket === 'glyf' ? { ...t, veri: yeniGlyf } : t.etiket === 'loca' ? { ...t, veri: yeniLoca } : t.etiket === 'head' ? { ...t, veri: yeniHead } : t,
  )
  const dizinBoyu = 12 + 16 * yeni.length
  let toplam = dizinBoyu
  for (const t of yeni) toplam += Math.ceil(t.veri.length / 4) * 4
  const cikti = new Uint8Array(toplam)
  const cd = new DataView(cikti.buffer)
  cd.setUint32(0, surum)
  cd.setUint16(4, yeni.length)
  const usAlt = 2 ** Math.floor(Math.log2(yeni.length))
  cd.setUint16(6, usAlt * 16)
  cd.setUint16(8, Math.floor(Math.log2(yeni.length)))
  cd.setUint16(10, yeni.length * 16 - usAlt * 16)
  let ofset = dizinBoyu
  yeni.forEach((t, i) => {
    const kk = 12 + 16 * i
    for (let j = 0; j < 4; j++) cikti[kk + j] = t.etiket.charCodeAt(j)
    cd.setUint32(kk + 4, sagMa(t.veri))
    cd.setUint32(kk + 8, ofset)
    cd.setUint32(kk + 12, t.veri.length)
    cikti.set(t.veri, ofset)
    ofset += Math.ceil(t.veri.length / 4) * 4
  })
  return cikti
}

/**
 * Dikey ölçüler `hhea` tablosundan (Skia'nın `SKFontMetrics.Ascent/Descent`
 * kaynağı; masaüstü çizici aynı modeli kullanır).
 */
export function yaziOlculeri(bayt: Uint8Array): YaziOlculeri {
  const { tablolar } = tablolariOku(bayt)
  const head = tabloBul(tablolar, 'head')
  const em = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint16(18)
  const hhea = tabloBul(tablolar, 'hhea')
  const hd = new DataView(hhea.buffer, hhea.byteOffset, hhea.byteLength)
  return { yukselen: hd.getInt16(4) / em, alcalan: Math.abs(hd.getInt16(6)) / em }
}

let yuklenen: Promise<YaziTipiBaytlari> | null = null

/**
 * Tarayıcıda yazı tiplerini uygulamanın kendi varlıklarından yükler (bir kez;
 * hata olursa sonraki çağrı yeniden dener).
 */
export function yaziTipleriniYukle(): Promise<YaziTipiBaytlari> {
  if (!yuklenen) {
    yuklenen = (async () => {
      const [{ default: normalAdres }, { default: kalinAdres }] = await Promise.all([
        import('./yazi-tipleri/Inter-Regular.ttf?url'),
        import('./yazi-tipleri/Inter-Bold.ttf?url'),
      ])
      const oku = async (adres: string) => {
        const y = await fetch(adres)
        if (!y.ok) throw new Error('PDF yazı tipi yüklenemedi.')
        return new Uint8Array(await y.arrayBuffer())
      }
      const [normal, kalin] = await Promise.all([oku(normalAdres), oku(kalinAdres)])
      return { normal, kalin }
    })().catch((e) => {
      yuklenen = null
      throw e
    })
  }
  return yuklenen
}
