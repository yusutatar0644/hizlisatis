import { barkodSvg } from '../../ortak/barkod-svg'
import type { FisCiktiSatiri, FisHizalama } from './fis-sablon'
import { karekodModulleri } from './karekod'
import { ruloBasilabilirMm } from './rulo-belge'
import { resimSigdir, ruloResimKaynagi } from './rulo-resim'
import { glifYazisi, VARSAYILAN_FIS_YAZISI, yaziTipiCss, type FisYazisi } from './yazi-tipi'

const kac = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * Fişin ve rulo belgenin sistem yazıcısı (HTML) karşılığı — doğrudan yazıcı
 * atanmamışken ya da kullanıcı "Sistem yazıcısıyla yazdır" dediğinde. Aynı
 * biçimlenmiş satırlar eş aralıklı yazıyla, rulonun kâğıt genişliğinde
 * (@page) ve ortak çizim kuralının ölçüleriyle basılır: basılabilir genişlik
 * 48/72 mm, hücre = basılabilir ÷ sütun, satır boyu 2 hücre, büyük satır
 * 2 kat, barkod 10 mm + altında verisi. Glifler doğrudan baskıyla aynı gömülü
 * yazı tipidir (`yazi`: Fiş / Rulo yazıcısı profilinin seçimi, yoksa DejaVu
 * Sans Mono Kalın; aynı origin @font-face, yüklenemezse sistem eş aralıklı
 * yazı tipi). Rulo belgenin resim satırı kutusuna oranla sığan `<img>`
 * (hazırlanmamış ya da okunamayan resim basılmaz — raster kuralı), karekod
 * satırı modül SVG'sidir (kenar en küçük(boyut, basılabilir) mm, 4 modül
 * sessiz bölge; kodlanamayan içerik düz metin). Yazdırma, çerçevenin yazı tipleri hazır olunca (en çok
 * YAZI_TIPI_BEKLEME_MS) açılır (head'in `htmlYazdir`'ı).
 */
export function fisHtml(satirlar: readonly FisCiktiSatiri[], genislikMm: number, sutun: number, baslik = 'Fiş', yazi: FisYazisi = VARSAYILAN_FIS_YAZISI): string {
  const glif = glifYazisi(yazi)
  const kagit = genislikMm <= 58 ? 58 : 80
  const basilabilir = ruloBasilabilirMm(kagit)
  const hucre = basilabilir / Math.max(1, sutun)
  const satir = 2 * hucre
  // Eş aralıklı yazıda karakter ≈ 0,6 em; hücreye ve satıra sığacak boy.
  const boy = Math.min((hucre * 0.95) / 0.6, (satir * 0.9) / 1.17)
  const hiza = (h: FisHizalama) => (h === 'Orta' ? 'center' : h === 'Sag' ? 'right' : 'left')
  const govde = satirlar
    .map((s) => {
      if (s.resim) {
        const k = ruloResimKaynagi(s.resim.veri)
        if (!k) return ''
        // Oran korunarak kutuya sığar (mm × 100 tam sayı kutuyla, raster kuralının mm karşılığı).
        const [en, boy] = resimSigdir(k.genislik, k.yukseklik, Math.min(s.resim.genislikMm, basilabilir) * 100, s.resim.yukseklikMm * 100)
        if (en <= 0 || boy <= 0) return ''
        return `<div class="nesne" style="text-align:${hiza(s.resim.hizalama)}"><img alt="" src="${kac(s.resim.veri)}" style="width:${(en / 100).toFixed(2)}mm;height:${(boy / 100).toFixed(2)}mm"></div>`
      }
      if (s.karekod) {
        const m = karekodModulleri(s.metin)
        const kenar = Math.min(s.karekod.boyutMm, basilabilir)
        if (m && kenar > 0) {
          const q = m.length + 8
          const kareler = m.flatMap((satir, r) => satir.map((koyu, c) => (koyu ? `M${c + 4} ${r + 4}h1v1h-1z` : ''))).join('')
          return `<div class="nesne" style="text-align:${hiza(s.karekod.hizalama)}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${q} ${q}" shape-rendering="crispEdges" style="width:${kenar}mm;height:${kenar}mm"><path fill="#000" d="${kareler}"/></svg></div>`
        }
        return `<div class="satir">${kac(s.metin) || '&nbsp;'}</div>`
      }
      if (s.barkod) {
        return `<div class="barkod">${barkodSvg('CODE128', s.metin, false)}</div><div class="satir orta">${kac(s.metin)}</div>`
      }
      const stil = `${s.kalin && !glif.kalin ? 'font-weight:700;' : ''}${s.buyuk ? `font-size:${(2 * boy).toFixed(3)}mm;height:${(2 * satir).toFixed(3)}mm;line-height:${(2 * satir).toFixed(3)}mm;` : ''}`
      return `<div class="satir" style="${stil}">${kac(s.metin) || '&nbsp;'}</div>`
    })
    .join('')
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><title>${kac(baslik)}</title>
<style>
  ${yaziTipiCss(yazi)}
  @page { size: ${kagit}mm auto; margin: 0; }
  body { margin: 0; background: #fff; color: #000; }
  .fis { width: ${basilabilir}mm; margin: 0 ${((kagit - basilabilir) / 2).toFixed(2)}mm; font-family: ${glif.aile}; font-weight: ${glif.kalin ? 700 : 400}; font-size: ${boy.toFixed(3)}mm; }
  .satir { white-space: pre; overflow: hidden; height: ${satir.toFixed(3)}mm; line-height: ${satir.toFixed(3)}mm; }
  .orta { text-align: center; }
  .barkod { height: 10mm; }
  .barkod svg { width: 100%; height: 100%; }
  .nesne { line-height: 0; }
  .nesne > * { display: inline-block; }
</style></head>
<body><div class="fis">${govde}</div></body></html>`
}
