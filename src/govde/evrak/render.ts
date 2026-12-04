import {
  EVRAK_SAYFALARI,
  icerikGenisligi,
  type EvrakElemani,
  type EvrakTasarim,
} from './tasarim'
import { resimHtml } from '../ortak/sablon-resim'
import { barkodSvg, karekodSvg } from '../ortak/barkod-svg'
import { evrakSayfalari } from '../pdf/yerlesim'

/**
 * Bantlı evrak HTML çizicisi — tasarım + veri → HTML (tasarımcı tuvali ve
 * tasarımcı önizlemesi). Sayfalama ve bant konumları vektörel PDF çizicisiyle
 * ortak yerleşimdendir (lib/pdf/yerlesim `evrakSayfalari`); belge önizleme
 * penceresi PDF'i (lib/pdf/cizici) gösterir.
 */

export interface EvrakVerisi {
  /** Başlık/toplam/dipnot alan değerleri — önceden biçimlenmiş metinler. */
  alanlar: Record<string, string>
  /** Kalem satırları — kolon alan anahtarına göre biçimlenmiş metinler. */
  kalemler: Record<string, string>[]
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const hizaCss = { sol: 'left', orta: 'center', sag: 'right' } as const

/**
 * Barkod öğesinin iç HTML'i — çizim etiket tasarımcısının kodlayıcısıyla
 * (lib/etiket/barkod: jsbarcode Code 128, qrcode-generator karekod). Değer
 * boşsa öğe boş kalır (uyarı kutusu basılmaz); geçersiz değer etiketteki
 * gibi uyarı kutusuyla çizilir.
 */
function barkodIcHtml(el: Extract<EvrakElemani, { tur: 'barkod' }>, deger: string): string {
  const d = deger.trim()
  if (!d) return ''
  if (el.sembol === 'code128') return barkodSvg('CODE128', d, el.metinGoster)
  const yazi = el.metinGoster
    ? `<div style="font-family:Arial,sans-serif;font-size:7pt;text-align:center;line-height:1.2;white-space:nowrap;overflow:hidden;">${escapeHtml(d)}</div>`
    : ''
  return `<div style="display:flex;flex-direction:column;width:100%;height:100%;"><div style="flex:1;min-height:0;">${karekodSvg(d)}</div>${yazi}</div>`
}

/** Tek elemanın HTML'i — bant içinde mm-mutlak kutu. */
function elemanHtml(el: EvrakElemani, alanlar: Record<string, string>): string {
  const kutu = `position:absolute;left:${el.x}mm;top:${el.y}mm;width:${el.w}mm;height:${el.h}mm;`
  switch (el.tur) {
    case 'alan':
    case 'metin': {
      const ham = el.tur === 'alan' ? (alanlar[el.alan] ?? '') : el.metin
      const icerik = el.tur === 'alan' ? el.onEk + ham + el.sonEk : ham
      if (el.tur === 'alan' && ham === '' && el.onEk === '' && el.sonEk === '') return ''
      const stil =
        `${kutu}overflow:hidden;font-family:Arial,sans-serif;font-size:${el.fontPt}pt;` +
        `font-weight:${el.kalin ? 700 : 400};font-style:${el.italik ? 'italic' : 'normal'};` +
        `text-align:${hizaCss[el.hiza]};color:${el.renk};line-height:1.25;`
      return `<div style="${stil}">${escapeHtml(icerik)}</div>`
    }
    case 'kutu': {
      const dolgu = el.dolgu ? `background:${el.dolgu};` : ''
      return `<div style="${kutu}border:${el.kalinlikMm}mm solid ${el.renk};border-radius:${el.koseMm}mm;${dolgu}box-sizing:border-box;"></div>`
    }
    case 'cizgi':
      return `<div style="${kutu}background:${el.renk};"></div>`
    case 'resim':
      return resimHtml(el)
    case 'barkod': {
      const ic = barkodIcHtml(el, alanlar[el.alan] ?? '')
      return ic ? `<div style="${kutu}overflow:hidden;">${ic}</div>` : ''
    }
  }
}

/** Bir bandın iç HTML'i — tasarımcı tuvali de bunu basar. */
export function bantIcHtml(elemanlar: EvrakElemani[], alanlar: Record<string, string>): string {
  return elemanlar.map((el) => elemanHtml(el, alanlar)).join('')
}

/** Kalem tablosu kolon başlığı satırı. */
export function tabloBaslikHtml(t: EvrakTasarim): string {
  const yuk = t.tablo.baslikYukMm
  let x = 0
  const hucreler = t.tablo.kolonlar
    .map((k) => {
      const html = `<div style="position:absolute;left:${x}mm;top:0;width:${k.genislikMm}mm;height:${yuk}mm;display:flex;align-items:center;${k.hiza === 'sag' ? 'justify-content:flex-end;' : k.hiza === 'orta' ? 'justify-content:center;' : ''}padding:0 1mm;box-sizing:border-box;font-family:Arial,sans-serif;font-size:${t.tablo.baslikFontPt}pt;font-weight:700;color:#334155;">${escapeHtml(k.baslik)}</div>`
      x += k.genislikMm
      return html
    })
    .join('')
  return `<div style="position:relative;width:${x}mm;height:${yuk}mm;background:${t.tablo.baslikArkaplan};border-top:0.3mm solid #cbd5e1;border-bottom:0.3mm solid #cbd5e1;">${hucreler}</div>`
}

/** Tek kalem satırı. */
export function kalemSatirHtml(t: EvrakTasarim, kalem: Record<string, string>): string {
  const yuk = t.tablo.satirYukMm
  let x = 0
  const hucreler = t.tablo.kolonlar
    .map((k) => {
      const html = `<div style="position:absolute;left:${x}mm;top:0;width:${k.genislikMm}mm;height:${yuk}mm;display:flex;align-items:center;${k.hiza === 'sag' ? 'justify-content:flex-end;' : k.hiza === 'orta' ? 'justify-content:center;' : ''}padding:0 1mm;box-sizing:border-box;overflow:hidden;font-family:Arial,sans-serif;font-size:${t.tablo.satirFontPt}pt;color:#0f172a;">${escapeHtml(kalem[k.alan] ?? '')}</div>`
      x += k.genislikMm
      return html
    })
    .join('')
  const ayrac = t.tablo.izgara ? 'border-bottom:0.2mm solid #e2e8f0;' : ''
  return `<div style="position:relative;width:${x}mm;height:${yuk}mm;${ayrac}box-sizing:border-box;">${hucreler}</div>`
}

/** Belgenin tamamını sayfa div'leri olarak üretir (yazdırma sarmalayıcısı hariç). */
export function evrakSayfalariHtml(t: EvrakTasarim, veri: EvrakVerisi): string {
  const sayfa = EVRAK_SAYFALARI[t.sayfaTipi]
  const icW = icerikGenisligi(t)
  // Sayfalama ve bant konumları PDF çizicisiyle ortak yerleşimden (lib/pdf/yerlesim).
  return evrakSayfalari(t, veri.kalemler.length)
    .map((s) => {
      // "Sayfa X / Y" alanı sayfa başına değişir.
      const alanlar = { ...veri.alanlar, sayfa: s.sayfaMetni }
      const parcalar: string[] = []
      if (s.baslikY != null) {
        parcalar.push(
          `<div style="position:absolute;left:0;top:${s.baslikY}mm;width:${icW}mm;height:${t.bantlar.baslik.yukMm}mm;">${bantIcHtml(t.bantlar.baslik.elemanlar, alanlar)}</div>`,
        )
      }
      if (s.tabloBaslikY != null) parcalar.push(`<div style="position:absolute;left:0;top:${s.tabloBaslikY}mm;">${tabloBaslikHtml(t)}</div>`)
      for (const r of s.satirlar) {
        parcalar.push(`<div style="position:absolute;left:0;top:${r.y}mm;">${kalemSatirHtml(t, veri.kalemler[r.kalem])}</div>`)
      }
      if (s.toplamY != null) {
        parcalar.push(
          `<div style="position:absolute;left:0;top:${s.toplamY}mm;width:${icW}mm;height:${t.bantlar.toplam.yukMm}mm;">${bantIcHtml(t.bantlar.toplam.elemanlar, alanlar)}</div>`,
        )
      }
      if (s.dipnotY != null) {
        parcalar.push(
          `<div style="position:absolute;left:0;top:${s.dipnotY}mm;width:${icW}mm;height:${t.bantlar.dipnot.yukMm}mm;">${bantIcHtml(t.bantlar.dipnot.elemanlar, alanlar)}</div>`,
        )
      }
      return `<div class="sayfa" style="position:relative;width:${sayfa.w}mm;height:${sayfa.h}mm;overflow:hidden;background:#fff;"><div style="position:absolute;left:${t.kenarSolMm}mm;top:${t.kenarUstMm}mm;width:${icW}mm;height:${sayfa.h - t.kenarUstMm - t.kenarAltMm}mm;">${parcalar.join('')}</div></div>`
    })
    .join('')
}

/** Yazdırmaya hazır tam belge (önizleme araç çubuğuyla). */
export function evrakBasimHtml(t: EvrakTasarim, veri: EvrakVerisi, baslik: string): string {
  const sayfa = EVRAK_SAYFALARI[t.sayfaTipi]
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>${escapeHtml(baslik)}</title>
<style>
  @page { size: ${sayfa.w}mm ${sayfa.h}mm; margin: 0; }
  body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; background:#64748b; }
  .sayfa { page-break-after: always; margin: 0 auto; }
  @media screen { .sayfa { margin: 12px auto; box-shadow: 0 2px 12px rgba(0,0,0,.35); } }
  @media print { .no-print { display: none !important; } body { background:#fff; } .sayfa { box-shadow:none; margin:0; } }
</style>
</head>
<body>
<div class="no-print" style="position:sticky;top:0;z-index:10;background:#0f172a;color:#fff;padding:10px 16px;font-family:sans-serif;font-size:13px;display:flex;gap:12px;align-items:center;">
  <b>${escapeHtml(baslik)}</b>
  <button onclick="window.print()" style="background:#22c55e;color:#fff;border:0;border-radius:6px;padding:6px 14px;font-weight:600;cursor:pointer;">Yazdır / PDF Kaydet</button>
  <span style="opacity:.7">Yazıcı ayarında ölçek %100 (gerçek boyut) olmalı.</span>
</div>
${evrakSayfalariHtml(t, veri)}
</body>
</html>`
}
