import test from 'node:test'
import assert from 'node:assert/strict'
import { bolge, karsilastir, kirmiziMi, maskeBitmap, maskeleriCoz, pngCoz, pngKodla, yuzde } from './kare-islev.mjs'

function duz(en, boy, [r, g, b, a = 255]) {
  const veri = new Uint8Array(en * boy * 4)
  for (let i = 0; i < en * boy; i++) veri.set([r, g, b, a], i * 4)
  return { en, boy, veri }
}

function boya(g, x, y, en, boy, renk) {
  for (let j = y; j < y + boy; j++) for (let i = x; i < x + en; i++) g.veri.set([...renk, 255], (j * g.en + i) * 4)
}

test('PNG kodla/çöz gidiş dönüş aynı pikselleri verir', () => {
  const g = duz(7, 5, [10, 20, 30])
  boya(g, 2, 1, 3, 2, [200, 100, 50])
  const geri = pngCoz(pngKodla(g))
  assert.equal(geri.en, 7)
  assert.equal(geri.boy, 5)
  assert.deepEqual([...geri.veri], [...g.veri])
})

test('PNG imzası yoksa reddedilir', () => {
  assert.throws(() => pngCoz(Buffer.from('değil')), /imza/)
})

test('aynı görüntüde fark sıfırdır', () => {
  const s = karsilastir(duz(10, 10, [1, 2, 3]), duz(10, 10, [1, 2, 3]))
  assert.equal(s.oran, 0)
  assert.equal(s.boyutFarki, null)
})

test('tolerans altındaki kanal farkı sayılmaz, üstü sayılır', () => {
  const a = duz(10, 10, [100, 100, 100])
  assert.equal(karsilastir(a, duz(10, 10, [110, 100, 100])).farkli, 0)
  assert.equal(karsilastir(a, duz(10, 10, [200, 100, 100])).farkli, 100)
})

test('fark oranı farklı piksel / karşılaştırılan piksel', () => {
  const a = duz(10, 10, [0, 0, 0])
  const b = duz(10, 10, [0, 0, 0])
  boya(b, 0, 0, 5, 1, [255, 255, 255])
  const s = karsilastir(a, b)
  assert.equal(s.farkli, 5)
  assert.equal(s.oran, 0.05)
  assert.equal(kirmiziMi(s.oran), true)
  assert.equal(kirmiziMi(0.01), false)
})

test('maske alanı ne paya ne paydaya girer', () => {
  const a = duz(10, 10, [0, 0, 0])
  const b = duz(10, 10, [0, 0, 0])
  boya(b, 0, 0, 10, 2, [255, 255, 255])
  const s = karsilastir(a, b, { maskeler: [{ x: 0, y: 0, en: 10, boy: 2 }] })
  assert.equal(s.farkli, 0)
  assert.equal(s.toplam, 80)
  assert.equal(s.oran, 0)
})

test('negatif koordinat sağ/alt kenardan ölçülür ve sınıra kırpılır', () => {
  const [m] = maskeleriCoz([{ x: -4, y: -2, en: 50, boy: 50 }], 10, 10)
  assert.deepEqual(m, { x: 6, y: 8, en: 4, boy: 2 })
  const b = maskeBitmap([{ x: -4, y: -2, en: 50, boy: 50 }], 10, 10)
  assert.equal(b.reduce((t, v) => t + v, 0), 8)
})

test('boyut farkı bildirilir ve taşan alan fark sayılır', () => {
  const s = karsilastir(duz(10, 10, [5, 5, 5]), duz(10, 12, [5, 5, 5]))
  assert.deepEqual(s.boyutFarki, { a: [10, 10], b: [10, 12] })
  assert.equal(s.farkli, 20)
  assert.equal(s.fark.boy, 12)
})

test('yüzde tr-TR biçimindedir', () => {
  assert.equal(yuzde(0.0123), '1,23%')
})

test('bölge istenen dikdörtgeni keser ve sınıra kırpılır', () => {
  const g = duz(6, 4, [0, 0, 0])
  boya(g, 2, 1, 2, 2, [9, 9, 9])
  const b = bolge(g, 2, 1, 10, 10)
  assert.equal(b.en, 4)
  assert.equal(b.boy, 3)
  assert.deepEqual([...b.veri.subarray(0, 4)], [9, 9, 9, 255])
})
