// Izgaranın dışa aktarımı (Hızlı Satış `GridExport`): CSV (tr-TR, noktalı virgül, UTF-8 BOM) ya da
// Excel'in açtığı HTML tablo. Görünen sütunlar ve süzülmüş satırlar yazılır; hücre metni çağıranın
// ekranda gösterdiği biçimli metindir (para tr-TR, Y6).

export interface DisaAktarimTablosu {
  basliklar: readonly string[]
  satirlar: readonly (readonly string[])[]
}

const BOM = '﻿'

function csvHucre(v: string): string {
  return /[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/** CSV metni (BOM'lu, `;` ayraçlı, CRLF satır sonlu). */
export function csvMetni(t: DisaAktarimTablosu): string {
  const satirlar = [t.basliklar, ...t.satirlar].map(s => s.map(csvHucre).join(';'))
  return BOM + satirlar.join('\r\n') + '\r\n'
}

function html(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Excel'in açtığı HTML tablo (.xls). */
export function excelHtml(t: DisaAktarimTablosu): string {
  const bas = t.basliklar.map(b => `<th>${html(b)}</th>`).join('')
  const govde = t.satirlar.map(s => `<tr>${s.map(h => `<td>${html(h)}</td>`).join('')}</tr>`).join('')
  return `<html><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${bas}</tr></thead><tbody>${govde}</tbody></table></body></html>`
}

/** Dosya baytları ve uzantısı. */
export function disaAktarimDosyasi(t: DisaAktarimTablosu, excel: boolean): { veri: Uint8Array; uzanti: 'csv' | 'xls' } {
  const metin = excel ? excelHtml(t) : csvMetni(t)
  return { veri: new TextEncoder().encode(metin), uzanti: excel ? 'xls' : 'csv' }
}
