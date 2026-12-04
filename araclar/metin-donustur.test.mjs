import test from 'node:test';
import assert from 'node:assert/strict';
import { DISLANAN_ONEKLER, EK_METINLER, ESLEME, donustur, jsonYaz, resxOku, varlikCoz } from './metin-donustur.mjs';

// Yasak ad burada da düz yazılmaz.
const ad = String.fromCharCode(110, 101, 116, 104, 101, 115, 97, 112);

const resx = (...ciftler) =>
  '<root>' + ciftler.map(([k, v]) => `<data name="${k}" xml:space="preserve"><value>${v}</value></data>`).join('') + '</root>';

const sade = { onekler: [['Drive', 'drive']], setOnekler: [['Ai', 'asistan']], esleme: {} };

test('resx okunur, varlıklar çözülür, yorum atlanır', () => {
  const c = resxOku('<!-- <data name="x"><value>y</value></data> -->' + resx(['A.B', 'a &amp; &quot;b&quot;\r\nc']));
  assert.deepEqual(c, [['A.B', 'a & "b"\nc']]);
  assert.equal(varlikCoz('&#xD;'), '\r');
});

test('çift anahtar hata verir', () => {
  assert.throws(() => resxOku(resx(['A', '1'], ['A', '2'])), /çift anahtar/);
});

test('çıkan önek dışlanır, parça sınırında eşleşir', () => {
  const { metinler, istatistik } = donustur(
    { kabuk: resx(['Drive.Baslik', 'd'], ['Drive', 'd'], ['DriveX.A', 'k'], ['Satis.A', 's']), set: resx(['Ai.X', 'a'], ['Common.OK', 'Tamam']) },
    sade,
  );
  assert.deepEqual(Object.keys(metinler), ['DriveX.A', 'Satis.A', 'tb.Common.OK']);
  assert.equal(istatistik.dislanan, 3);
});

test('bayat dışlama önceği hata verir', () => {
  assert.throws(() => donustur({ kabuk: resx(['A', '1']), set: resx(['Ai.X', 'a']) }, sade), /hiçbir anahtara uymuyor/);
});

test('marka tablosu değeri değiştirir', () => {
  const k = resx(['Uygulama.Ad', ad + ' x']);
  const { metinler } = donustur({ kabuk: k }, { onekler: [], setOnekler: [], esleme: { 'Uygulama.Ad': 'HizliPOS' } });
  assert.equal(metinler['Uygulama.Ad'], 'HizliPOS');
});

test('tabloda olmayan markalı değer hata verir', () => {
  assert.throws(
    () => donustur({ kabuk: resx(['A.B', 'Merhaba ' + ad]) }, { onekler: [], setOnekler: [], esleme: {} }),
    /markalı değer/,
  );
});

test('markalı ama dışlanan anahtar sessizce düşer', () => {
  const { metinler } = donustur({ kabuk: resx(['Drive.A', ad, ['x'].join()].slice(0, 2), ['B', 'b']) }, { onekler: [['Drive', 'd']], setOnekler: [], esleme: {} });
  assert.deepEqual(metinler, { B: 'b' });
});

test('eşleme tablosundaki anahtar kaynakta yoksa hata verir', () => {
  assert.throws(() => donustur({ kabuk: resx(['A', '1']) }, { onekler: [], setOnekler: [], esleme: { Yok: 'x' } }), /kaynakta yok/);
});

test('HizliPOS ek metni eklenir; kaynakta da varsa hata verir', () => {
  const sec = { onekler: [], setOnekler: [], esleme: {}, ek: { 'Giris.Yeni': 'yeni' } };
  assert.equal(donustur({ kabuk: resx(['A', '1']) }, sec).metinler['Giris.Yeni'], 'yeni');
  assert.throws(() => donustur({ kabuk: resx(['Giris.Yeni', 'x']) }, sec), /kaynakta da var/);
});

test('tablolar kendi içinde tutarlı ve markasız', () => {
  assert.equal(new Set(DISLANAN_ONEKLER.map(([o]) => o)).size, DISLANAN_ONEKLER.length);
  assert.ok(!jsonYaz(ESLEME).toLowerCase().includes(ad));
  assert.ok(!jsonYaz(EK_METINLER).toLowerCase().includes(ad));
});

test('çıktı iki boşluk girintili, sonda satır sonu', () => {
  assert.equal(jsonYaz({ A: '1' }), '{\n  "A": "1"\n}\n');
});
