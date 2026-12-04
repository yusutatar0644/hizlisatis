import { getPartnerLedgerReport, type LedgerRow, type LocalMatchReport } from '@/tel/api/muhasebe'
import { Para } from '../ortak/para'

/**
 * Cari ekstre verisi ve ESKİ HTML ekstre şablonu motoru. Ekstre bantlı evrak
 * tasarımıyla basılır (lib/evrak/ekstre, Ekstre Tasarım); `ekstreRender` yalnız
 * eski HTML şablonunun Ekstre Tasarım'daki salt okunur önizlemesinde
 * kullanılır, basım yolunda değildir. HTML şablondaki yer tutucuları gerçek
 * verilerle doldurur.
 *
 * Şablon sözleşmesi (yer tutucular çıktı üretilirken değiştirilir):
 *   {FirmaAdi} {CariAd} {CariKod} {CariVergiNo} {CariAdres} {CariTel} {CariEposta}
 *   {BaslangicTarih} {BitisTarih} {Tarih} {DevirBakiye} {ToplamBorc} {ToplamAlacak}
 *   {Bakiye} {HareketTablosu}
 *
 * PDF: render edilen sayfa yeni pencerede açılır ve tarayıcının yazdırma motoru
 * "PDF olarak kaydet" ile kullanılır — sunucu bağımlılığı yok, Türkçe font ve CSS
 * kusursuz basılır. (Otomatik e-posta eki gerekirse sunucu tarafı PDF sonra eklenir.)
 */

export interface EkstreCari {
  uid: string
  kod: string
  unvan: string
  vergiNo?: string
  vergiDairesi?: string
  adres?: string
  telefon?: string
  email?: string
}

export interface EkstreVeri {
  firmaAdi: string
  cari: EkstreCari
  baslangic: string // "YYYY-MM-DD"
  bitis: string
  /** Dönem öncesi net bakiye (devir). */
  devir: Para
  hareketler: LedgerRow[]
  curCode: number
  currencyCode: string
  minorUnits: number
  toplamBorc: Para
  toplamAlacak: Para
  kapanis: Para
  localMatch?: LocalMatchReport
}

/** Yalnız metin biçimler; tutarı number'a indirmez veya yuvarlamaz. */
export function ekstreParaBicimi(n: Para, hane: number): string {
 const raw = n.metin()
 const [tam, kesir = ''] = raw.split('.')
 if (kesir.length > hane && /[1-9]/.test(kesir.slice(hane))) throw new Error('Ekstre tutarı para hassasiyetini aşıyor.')
 const grouped = tam.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
 return hane ? `${grouped},${kesir.slice(0, hane).padEnd(hane, '0')}` : grouped
}
/** ISO tarih → gg.aa.yyyy. */
export const trTarih = (iso: string) => {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}.${m}.${y}`
}
/** Bakiye etiketi: pozitif = borç (B), negatif = alacak (A). */
export const bakiyeBicimi = (n: Para, hane: number, code: string) => `${ekstreParaBicimi(n.mutlak(), hane)} ${code} ${n.negatifMi() ? '(A)' : '(B)'}`

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Ekstre verisini toplar: dönem hareketleri + dönem öncesi devir bakiyesi. */
export async function ekstreVerisiGetir(
  cari: EkstreCari,
  firmaAdi: string,
  baslangic: string,
  bitis: string,
): Promise<EkstreVeri> {
  const report = await getPartnerLedgerReport(cari.uid, baslangic, bitis)
  if (report.totals.length !== 1) throw new Error('Ekstre tek para biriminde hazırlanmalıdır.')
  const total = report.totals[0]
  if (report.entries.some((r) => r.curCode !== total.curCode)) throw new Error('Ekstre para birimleri uyuşmuyor.')
  return { firmaAdi, cari, baslangic, bitis, devir: total.openingBalance, hareketler: report.entries, curCode: total.curCode, currencyCode: total.currencyCode, minorUnits: total.minorUnits, toplamBorc: total.debit, toplamAlacak: total.credit, kapanis: total.closingBalance, localMatch: report.localMatch }

}

/** Hareket tablosunu (devir sıfır değilse devir satırı dahil) HTML olarak üretir. */
function hareketTablosuHtml(veri: EkstreVeri): string {
  const para = (n: Para) => `${ekstreParaBicimi(n, veri.minorUnits)} ${veri.currencyCode}`
  const bakiyeEtiket = (n: Para) => bakiyeBicimi(n, veri.minorUnits, veri.currencyCode)

  const th = (t: string, right = false) =>
    `<th style="padding:8px;border-bottom:2px solid #cbd5e1;${right ? 'text-align:right;' : 'text-align:left;'}">${t}</th>`
  const td = (t: string, right = false, extra = '') =>
    `<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;${right ? 'text-align:right;' : ''}${extra}">${t}</td>`

  let bakiye = veri.devir
  const satirlar: string[] = []

  // Devir satırı — dönem öncesi net bakiye; sıfırsa bilgi taşımadığından yazılmaz.
  if (!bakiye.sifirMi()) {
    satirlar.push(
      `<tr style="background:#f8fafc;font-style:italic;">${td(trTarih(veri.baslangic))}${td('—')}${td('Devir (önceki dönem)')}${td('—', true)}${td('—', true)}${td(bakiyeEtiket(bakiye), true, 'font-weight:600;')}</tr>`,
    )
  }
  for (const h of veri.hareketler) {
    bakiye = h.runningBalance
    satirlar.push(
      `<tr>${td(trTarih(h.issueDate))}${td(escapeHtml(h.docNum))}${td(escapeHtml(h.description || h.partnerName || '—'))}${td(h.debit.sifirMi() ? '—' : para(h.debit), true)}${td(h.credit.sifirMi() ? '—' : para(h.credit), true)}${td(bakiyeEtiket(bakiye), true, 'font-weight:600;')}</tr>`,
    )
  }

  return `<table style="width:100%;border-collapse:collapse;font-size:11px;border:1px solid #e2e8f0;">
<caption>${escapeHtml(veri.currencyCode)}</caption>
  <thead>
    <tr style="background:#f1f5f9;color:#475569;">
      ${th('Tarih')}${th('Evrak No')}${th('Açıklama')}${th('Borç', true)}${th('Alacak', true)}${th('Bakiye', true)}
    </tr>
  </thead>
  <tbody>${satirlar.join('')}</tbody>
</table>` + yerelKapamaHtml(veri)
}

/** Kayıtlı TL bilgisi: dönem kapamaları ve tüm güncel açık kalemler ayrı kapsamdır. */
function yerelKapamaHtml(veri: EkstreVeri): string {
  const r = veri.localMatch
  if (!r || veri.curCode === 1) return ''
  const tutar = (n: Para) => `${ekstreParaBicimi(n, 2)} TL`
  return `<div style="font-family:sans-serif;font-size:11px;margin-top:16px;">
<h3>Yerel kapama bilgisi (TL)</h3>
<p>Seçili dönemdeki kapamaların kayıtlı TL farkı: ${tutar(r.localDifference)}</p>
<p>Tüm güncel açık kalemlerin kayıtlı TL karşılığı — Borç: ${tutar(r.openLocalDebit)}; Alacak: ${tutar(r.openLocalCredit)}; Bakiye: ${tutar(r.openLocalBalance)}</p>
<p>Bilgi amaçlıdır; değerleme hareketi değildir.</p>
</div>`
}

/**
 * Şablondaki yer tutucuları veriyle doldurur, yazdırmaya hazır tam HTML sayfası
 * döndürür. `aracCubugu: false` belge önizleme penceresinin çerçevesi içindir
 * (yazdırma düğmeli üst şerit basılmaz).
 */
export function ekstreRender(sablonHtml: string, veri: EkstreVeri, aracCubugu = true): string {
  const para = (n: Para) => `${ekstreParaBicimi(n, veri.minorUnits)} ${veri.currencyCode}`
  const bakiyeEtiket = (n: Para) => bakiyeBicimi(n, veri.minorUnits, veri.currencyCode)

  const toplamBorc = veri.toplamBorc
  const toplamAlacak = veri.toplamAlacak
  const sonBakiye = veri.kapanis

  const govde = sablonHtml
    .replace(/{FirmaAdi}/g, escapeHtml(veri.firmaAdi))
    .replace(/{CariAd}/g, escapeHtml(veri.cari.unvan))
    .replace(/{CariKod}/g, escapeHtml(veri.cari.kod))
    .replace(/{CariVergiNo}/g, escapeHtml(veri.cari.vergiNo || '—'))
    .replace(/{CariAdres}/g, escapeHtml(veri.cari.adres || '—'))
    .replace(/{CariTel}/g, escapeHtml(veri.cari.telefon || '—'))
    .replace(/{CariEposta}/g, escapeHtml(veri.cari.email || '—'))
    .replace(/{BaslangicTarih}/g, trTarih(veri.baslangic))
    .replace(/{BitisTarih}/g, trTarih(veri.bitis))
    .replace(/{Tarih}/g, trTarih(new Date().toISOString()))
    .replace(/{DevirBakiye}/g, bakiyeEtiket(veri.devir))
    .replace(/{ToplamBorc}/g, para(toplamBorc))
    .replace(/{ToplamAlacak}/g, para(toplamAlacak))
    .replace(/{Bakiye}/g, bakiyeEtiket(sonBakiye))
    .replace(/{HareketTablosu}/g, hareketTablosuHtml(veri))

  // Tam sayfa: A4 yazdırma ayarı + otomatik yazdırma penceresi başlığı.
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>Ekstre — ${escapeHtml(veri.cari.unvan)} (${trTarih(veri.baslangic)} - ${trTarih(veri.bitis)})</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  @media print { .no-print { display: none !important; } }
</style>
</head>
<body>
${aracCubugu ? ARAC_CUBUGU : ''}
${govde}
</body>
</html>`
}

const ARAC_CUBUGU = `<div class="no-print" style="position:sticky;top:0;background:#0f172a;color:#fff;padding:10px 16px;font-family:sans-serif;font-size:13px;display:flex;gap:12px;align-items:center;">
  <b>Ekstre önizleme</b>
  <button onclick="window.print()" style="background:#22c55e;color:#fff;border:0;border-radius:6px;padding:6px 14px;font-weight:600;cursor:pointer;">Yazdır / PDF Kaydet</button>
  <span style="opacity:.7">Yazdırma penceresinde hedef olarak "PDF olarak kaydet"i seçin.</span>
</div>`

/** Varsayılan sistem şablonu — hiç şablon tanımlanmamışsa kullanılır. */
export const VARSAYILAN_EKSTRE_SABLONU = `<div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 860px; margin: auto;">
  <!-- BAŞLIK -->
  <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #16a34a; padding-bottom: 16px; margin-bottom: 20px;">
    <div>
      <h1 style="margin: 0; color: #16a34a; font-size: 22px; font-weight: 800;">CARİ HESAP EKSTRESİ</h1>
      <p style="margin: 6px 0 0 0; font-size: 12px; color: #64748b;">Dönem: <strong style="color:#0f172a;">{BaslangicTarih} – {BitisTarih}</strong></p>
      <p style="margin: 2px 0 0 0; font-size: 11px; color: #94a3b8;">Basım: {Tarih}</p>
    </div>
    <div style="text-align: right;">
      <h3 style="margin: 0; font-size: 15px; color: #0f172a; font-weight: 700;">{FirmaAdi}</h3>
    </div>
  </div>

  <!-- CARİ BİLGİLERİ -->
  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin-bottom: 20px; display: flex; justify-content: space-between; gap: 16px;">
    <div>
      <div style="font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase;">Cari</div>
      <div style="margin-top: 4px; font-size: 14px; font-weight: 700; color: #0f172a;">{CariAd} <span style="font-weight:400;color:#64748b;">({CariKod})</span></div>
      <div style="margin-top: 2px; font-size: 11px; color: #475569;">Vergi No: {CariVergiNo}</div>
      <div style="margin-top: 2px; font-size: 11px; color: #475569;">{CariAdres}</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase;">Dönem Sonu Bakiye</div>
      <div style="margin-top: 4px; font-size: 20px; font-weight: 800; color: #0f172a;">{Bakiye}</div>
      <div style="margin-top: 2px; font-size: 10px; color: #94a3b8;">Devir: {DevirBakiye}</div>
    </div>
  </div>

  <!-- HAREKETLER -->
  <h2 style="font-size: 14px; font-weight: 700; color: #0f172a; margin: 0 0 8px 0;">Hesap Hareketleri</h2>
  {HareketTablosu}

  <!-- ÖZET -->
  <div style="display:flex; justify-content: flex-end; gap: 24px; margin-top: 12px; font-size: 12px;">
    <div>Toplam Borç: <b>{ToplamBorc}</b></div>
    <div>Toplam Alacak: <b>{ToplamAlacak}</b></div>
    <div>Bakiye: <b>{Bakiye}</b></div>
  </div>

  <!-- ALT NOT -->
  <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 28px; font-size: 10px; color: #94a3b8; text-align: center;">
    Bu ekstre bilgilendirme amaçlıdır. Uyuşmazlık hâlinde lütfen firmamızla irtibata geçiniz. — {FirmaAdi}
  </div>
</div>`
