import test from 'node:test';
import assert from 'node:assert/strict';
import { iceriyorMu, satirlarda, tamponuTara } from './marka-bekcisi.mjs';

// Yasak ad burada da düz metin olarak yazılmaz.
const ad = String.fromCharCode(110, 101, 116, 104, 101, 115, 97, 112);
const bas = ad.slice(0, 3);
const son = ad.slice(3);
const buyukIlk = s => s[0].toUpperCase() + s.slice(1);

test('her yazım biçimi yakalanır', () => {
  const ornekler = [
    ad,
    ad.toUpperCase(),
    buyukIlk(bas) + buyukIlk(son),
    buyukIlk(bas) + ' ' + buyukIlk(son),
    bas + '-' + son,
    bas + '_' + son,
    bas + '.' + son,
    bas + '\n' + son,
    [...ad].join(' '),
    bas + '​' + son,
    ad + 'bulut.com',
    // Tam genişlik harfler (NFKC katlar)
    [...ad].map(h => String.fromCharCode(h.charCodeAt(0) + 0xfee0)).join(''),
    // Kiril e ve a ile benzer yazım
    ad.replace('e', 'е').replace('a', 'а'),
  ];
  for (const o of ornekler) assert.ok(iceriyorMu(o), JSON.stringify(o));
});

test('benzer ama farklı metinler geçer', () => {
  for (const o of ['internet hesabı', 'net tutar hesaplanır', 'HizliPOS', 'hesap net', bas + 'x' + son]) {
    assert.equal(iceriyorMu(o), false, o);
  }
});

test('satır numarası bulunur', () => {
  assert.deepEqual(satirlarda('bir\niki\n' + ad + '\ndört'), [3]);
});

test('ikili dosyada UTF-16 gömülü metin yakalanır', () => {
  const tampon = Buffer.concat([Buffer.from([0, 1, 2, 3]), Buffer.from(buyukIlk(ad), 'utf16le')]);
  assert.ok(tamponuTara(tampon).length > 0);
  assert.deepEqual(tamponuTara(Buffer.from('temiz içerik')), []);
});
