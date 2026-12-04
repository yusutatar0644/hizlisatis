#!/usr/bin/env node
// Marka bekçisi (Y9): eski ürünün markası depoda, çıktıda ve commit
// mesajlarında hiçbir yazımla geçmez. Yasak desen karakter kodlarından
// kurulur; bu dosyada da düz metin olarak geçmez.
//
// Kullanım:
//   node araclar/marka-bekcisi.mjs                  depo dosyaları + yollar + commit mesajları
//   node araclar/marka-bekcisi.mjs --dizin <yol>    bir dizinin bütün dosyaları (dist, açılmış asar, kurulum)
//   node araclar/marka-bekcisi.mjs --dosya <yol>    tek dosya (ikili de olur)
//   node araclar/marka-bekcisi.mjs --mesaj <yol>    commit mesajı dosyası (commit-msg kancası)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KODLAR = [110, 101, 116, 104, 101, 115, 97, 112];
// Harfler arasında yok sayılan ayraçlar: boşluk, satır sonu, nokta, tire,
// alt çizgi, eğik çizgiler, yumuşak tire ve görünmez birleştiriciler.
const AYRAC = '[\\s._\\-/\\\\\\u00ad\\u200b-\\u200d\\u2060\\ufeff]*';
const DESEN_KAYNAGI = KODLAR.map(k => String.fromCharCode(k)).join(AYRAC);

// Latin harfe benzeyen Kiril harfleri; NFKC bunları katlamaz.
const BENZERLER = new Map([
  ['а', 'a'], ['е', 'e'], ['р', 'p'], ['ѕ', 's'], ['һ', 'h'], ['т', 't'], ['п', 'n'],
  ['А', 'a'], ['Е', 'e'], ['Р', 'p'], ['Ѕ', 's'], ['Һ', 'h'], ['Т', 't'], ['Н', 'h'],
]);

const BENZER_DESENI = new RegExp('[' + [...BENZERLER.keys()].join('') + ']', 'g');

export function normalle(metin) {
  return metin.normalize('NFKC').replace(BENZER_DESENI, h => BENZERLER.get(h)).toLowerCase();
}

/** Metindeki bulguların satır numaralarını döndürür (1'den başlar). */
export function satirlarda(metin) {
  const n = normalle(metin);
  const desen = new RegExp(DESEN_KAYNAGI, 'g');
  const satirlar = new Set();
  for (const m of n.matchAll(desen)) {
    satirlar.add(n.slice(0, m.index).split('\n').length);
  }
  return [...satirlar];
}

export function iceriyorMu(metin) {
  return satirlarda(metin).length > 0;
}

/** Büyük dosya (kurulum, asar) örtüşen parçalarla taranır; satır numarası verilmez. */
const PARCA = 8 << 20;
const ORTUSME = 256;

/** İkili dosyada gömülü metni de yakalamak için üç kod çözümüyle tarar. */
export function tamponuTara(tampon) {
  if (tampon.length > PARCA + ORTUSME) {
    for (let i = 0; i < tampon.length; i += PARCA) {
      if (parcaTara(tampon.subarray(i, Math.min(tampon.length, i + PARCA + ORTUSME))).length) return [0];
    }
    return [];
  }
  return parcaTara(tampon);
}

function parcaTara(tampon) {
  const utf8 = tampon.toString('utf8');
  const satirlar = satirlarda(utf8);
  if (satirlar.length) return satirlar;
  if (iceriyorMu(tampon.toString('latin1'))) return [0];
  if (iceriyorMu(tampon.toString('utf16le'))) return [0];
  if (tampon.length > 1 && iceriyorMu(tampon.subarray(1).toString('utf16le'))) return [0];
  return [];
}

const ATLANAN = new Set(['.git', 'node_modules']);

function dizinDosyalari(kok) {
  const sonuc = [];
  (function gez(d) {
    for (const oge of readdirSync(d, { withFileTypes: true })) {
      if (ATLANAN.has(oge.name)) continue;
      const yol = join(d, oge.name);
      if (oge.isDirectory()) gez(yol);
      else if (oge.isFile()) sonuc.push(yol);
    }
  })(kok);
  return sonuc;
}

function git(kok, ...arg) {
  return execFileSync('git', ['-C', kok, ...arg], { encoding: 'utf8', maxBuffer: 1 << 28 });
}

function depoDosyalari(kok) {
  try {
    return git(kok, 'ls-files', '-z', '--cached', '--others', '--exclude-standard')
      .split('\0').filter(Boolean).map(p => join(kok, p)).filter(p => existsSync(p) && statSync(p).isFile());
  } catch {
    return dizinDosyalari(kok);
  }
}

function commitMesajlari(kok) {
  try {
    git(kok, 'rev-parse', '--verify', '-q', 'HEAD');
  } catch {
    return [];
  }
  return git(kok, 'log', '--format=%H%x00%B%x1e').split('\x1e')
    .map(k => k.trim()).filter(Boolean).map(k => {
      const [hash, govde = ''] = k.split('\0');
      return { hash: hash.slice(0, 10), govde };
    });
}

export function dosyalariTara(kok, dosyalar) {
  const bulgular = [];
  for (const dosya of dosyalar) {
    const ad = relative(kok, dosya) || dosya;
    if (iceriyorMu(ad)) bulgular.push(ad + ': dosya yolunda');
    for (const satir of tamponuTara(readFileSync(dosya))) {
      bulgular.push(ad + (satir ? ':' + satir : ': gömülü metin'));
    }
  }
  return bulgular;
}

function calistir(argv) {
  const kok = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const bulgular = [];
  const i = (ad) => { const k = argv.indexOf(ad); return k >= 0 ? argv[k + 1] : undefined; };
  if (i('--mesaj')) {
    if (iceriyorMu(readFileSync(i('--mesaj'), 'utf8'))) bulgular.push('commit mesajı');
  } else if (i('--dosya')) {
    bulgular.push(...dosyalariTara(process.cwd(), [resolve(i('--dosya'))]));
  } else if (i('--dizin')) {
    const d = resolve(i('--dizin'));
    bulgular.push(...dosyalariTara(d, dizinDosyalari(d)));
  } else {
    bulgular.push(...dosyalariTara(kok, depoDosyalari(kok)));
    for (const { hash, govde } of commitMesajlari(kok)) {
      if (iceriyorMu(govde)) bulgular.push('commit ' + hash + ': mesajda');
    }
  }
  if (bulgular.length) {
    console.error('marka bekçisi (Y9): eski marka adı bulundu\n  ' + bulgular.join('\n  '));
    process.exitCode = 1;
  } else {
    console.log('✔ marka bekçisi temiz');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  calistir(process.argv.slice(2));
}
