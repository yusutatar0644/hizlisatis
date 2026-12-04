// GÜNLÜK KASA RAPORU gövdesi — Hızlı Satış `GunlukKasaRaporuDialog`'un saf kuralları (`KartFarki`,
// `PosSayimiTel`, kasiyer seçenekleri, dışa aktarım tabloları) ve `Uygulama/Fis/GunlukKasaCiktisi.cs`
// (anlık hâlin rulo fişi ve A4 HTML'i). Çıktı yeniden hesaplamaz: ekranda görülen basılır. TUTANAK
// DEĞİLDİR — defteri etkilemez; basım anı belgede yazar. Para `Para` ile taşınır (G5), biçim tr-TR'dir (Y6).
import { t } from '@/metin'
import { Para } from '@/govde/ortak/para'
import { paraMetni, type FisMagazasi } from '@/govde/fis/fis-verisi'
import { baskiSablonu, FIS_SABLON_TURU, sutunSayisi, type FisCiktiSatiri } from '@/govde/fis/cizim/fis-sablon'
import { magazaKunyesiGetir } from '@/govde/fis/fis-kaynagi'
import { listFisSablonlari, type EvrakSablonu } from '@/tel/api/evrak-sablon'
import type { DisaAktarimTablosu } from '@/govde/arka-ofis/ortak/disa-aktar'
import type { KasaRaporuKaydi, KasiyerSecenegi, SatisOzetiRaporu } from '@/tel/api/arka-ofis/raporlar/gunluk-kasa'

/** Girdi doğrulama hatası: pencerenin bandında UYARI olarak görünür. */
export class DogrulamaHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'DogrulamaHatasi'
  }
}

// ── Biçim ───────────────────────────────────────────────────────────────

const iki = (n: number) => String(n).padStart(2, '0')

/** "₺ 1.234,56" (ekran kutuları). */
export const tl = (p: Para): string => '₺ ' + paraMetni(p)

/** Adet, tr-TR binlik ayraçlı. */
export const adetMetni = (n: number): string => n.toLocaleString('tr-TR', { maximumFractionDigits: 0 })

/** ISO an → yerel "SS:dd"; boşsa boş. */
export function saatMetni(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${iki(d.getHours())}:${iki(d.getMinutes())}`
}

/** `YYYY-MM-DD` → gg.aa.yyyy */
export function gunMetni(gun: string): string {
  const [y, a, g] = gun.split('-')
  return `${g}.${a}.${y}`
}

const zamanMetni = (d: Date) => `${iki(d.getDate())}.${iki(d.getMonth() + 1)}.${d.getFullYear()} ${iki(d.getHours())}:${iki(d.getMinutes())}`

// ── POS gün sonu ve kart mutabakatı ─────────────────────────────────────

/**
 * tr-TR sayı okuması (binlik nokta, ondalık virgül): "1.250,50" → 1250.50, "1.250" → 1250. Boş ya da
 * okunamayan metinde null. Nokta ONDALIK sayılmaz: "1.250" sessizce 1,25 olmaz.
 */
export function trSayiCoz(metin: string | null | undefined): Para | null {
  let m = (metin ?? '').replace(/\s/g, '')
  if (m.length === 0) return null
  let eksi = false
  if (m.startsWith('-') || m.startsWith('+')) {
    eksi = m[0] === '-'
    m = m.slice(1)
  } else if (m.endsWith('-') || m.endsWith('+')) {
    eksi = m.endsWith('-')
    m = m.slice(0, -1)
  }
  const e = /^((?:\d|\.)*)(?:,(\d*))?$/.exec(m)
  if (!e) return null
  const tam = (e[1] ?? '').replace(/\./g, '')
  const kesir = e[2] ?? ''
  if (tam.length === 0 && kesir.length === 0) return null
  if ((e[1] ?? '').length > 0 && tam.length === 0) return null
  const p = Para.oku(`${tam || '0'}${kesir ? '.' + kesir : ''}`)
  return eksi ? p.eksi() : p
}

/** Kart farkı = POS gün sonu (tr-TR metin) − sistemin kart toplamı; POS boş ya da okunamazsa null. Yalnız gösterimdir. */
export function kartFarki(posMetni: string | null | undefined, sistemKart: Para): Para | null {
  const pos = trSayiCoz(posMetni)
  return pos ? pos.cikar(sistemKart) : null
}

/**
 * POS GÜN SONU TUTARI TELDE BİÇİMSİZ GİDER (Y6/G5). Kutu tr-TR okunur; boş kutu boş gider; okunamayan
 * metin açık hatayla durur.
 */
export function posSayimiTel(metin: string | null | undefined): string {
  const m = (metin ?? '').trim()
  if (m.length === 0) return ''
  const p = trSayiCoz(m)
  if (!p) throw new DogrulamaHatasi(t('GunlukKasa.PosSayimiGecersiz', m))
  return p.yuvarla(2).metin()
}

// ── Kasiyer seçimi ──────────────────────────────────────────────────────

/**
 * Kasiyer seçenekleri: yöneticinin aktif kullanıcı listesi (yoksa/alınamadıysa boş) ve her durumda
 * kullanıcının kendisi (listede yoksa başa eklenir). Seçenek birden çoksa kutu açıktır.
 */
export function kasiyerSecenekleri(ben: KasiyerSecenegi, liste: readonly KasiyerSecenegi[] | null): KasiyerSecenegi[] {
  const s = [...(liste ?? [])]
  if (!s.some(k => k.uid === ben.uid)) s.unshift(ben)
  return s
}

/** Oturum kullanıcısının seçenek adı: ad soyad, boşsa kullanıcı adı. */
export const kullaniciAdi = (adSoyad: string, kullaniciAdi: string): string => (adSoyad.trim() ? adSoyad : kullaniciAdi)

// ── Anlık hâl ───────────────────────────────────────────────────────────

/** Raporun o anki hâli: sunucunun raporu + ekrandaki POS gün sonu ve açıklama. */
export interface GunlukKasaAnligi {
  rapor: SatisOzetiRaporu
  gun: string
  kasiyer: string
  /** POS cihazının gün sonu toplamı; null = girilmedi (0 değil). */
  posGunSonu: Para | null
  aciklama: string
  basimAni: Date
}

/** Ekrandaki girdilerden anlık hâl; POS metni okunamazsa `DogrulamaHatasi`. */
export function anlikKur(rapor: SatisOzetiRaporu, gun: string, kasiyer: string, posMetni: string, aciklama: string, simdi: Date): GunlukKasaAnligi {
  const pos = posSayimiTel(posMetni)
  return { rapor, gun, kasiyer, posGunSonu: pos.length === 0 ? null : Para.oku(pos), aciklama, basimAni: simdi }
}

export const anlikKartFarki = (a: GunlukKasaAnligi): Para | null => (a.posGunSonu ? a.posGunSonu.cikar(a.rapor.kart) : null)

/** Arşiv kaydının tel girdisi (`KasaRaporuKaydet`): içerik sunucuda yeniden hesaplanmaz. */
export function kasaRaporuKaydiKur(kullaniciUid: string, gun: string, not: string, posMetni: string, veri: string, pdf: Uint8Array): KasaRaporuKaydi {
  return { kullaniciUid, gun, not, posGunSonu: posSayimiTel(posMetni), veri, pdf }
}

// ── Dışa aktarım (etkin sekme) ──────────────────────────────────────────

export type GunlukKasaSekmesi = 'hesapDetayi' | 'islemTuru' | 'fisler'

/** Hesap türü adı: 1 kasa, diğerleri banka. */
// EKSİK-METİN: Vardiya.Kasa (dışlanan önek) — aynı metinli `CariHareket.Kasa` kullanılır.
export const hesapTipiAdi = (tip: number): string => (tip === 1 ? t('CariHareket.Kasa') : t('Rapor.Banka'))

// EKSİK-METİN: PosEvraki.Iade / PosEvraki.Satis (dışlanan önek) — aynı metinli anahtarlar kullanılır.
export const fisTuruAdi = (iade: boolean): string => (iade ? t('GunlukKasa.Iade') : t('UrunDetayPaneli.Satis'))

// EKSİK-METİN: PosEvraki.Tur (dışlanan önek) — aynı metinli `tb.Common.Type` kullanılır.
export const turBasligi = (): string => t('tb.Common.Type')

/** Etkin sekmenin tablosu — ekrandaki biçimli metinler (para tr-TR). */
export function disaAktarimTablosu(r: SatisOzetiRaporu, sekme: GunlukKasaSekmesi): DisaAktarimTablosu {
  switch (sekme) {
    case 'hesapDetayi':
      return {
        basliklar: [t('Rapor.Hesap'), turBasligi(), t('Rapor.EvrakTuru'), t('Rapor.BelgeAdedi'), t('Satis.Toplam')],
        satirlar: r.hesapDetaylari.map(d => [d.hesapAd, hesapTipiAdi(d.tip), d.evrakAd, adetMetni(d.adet), paraMetni(d.tutar)]),
      }
    case 'islemTuru':
      return {
        basliklar: [t('Rapor.IslemTuru'), t('Rapor.BelgeAdedi'), t('Satis.Toplam')],
        satirlar: r.islemTuruDokumu.map(e => [e.ad, adetMetni(e.adet), paraMetni(e.tutar)]),
      }
    case 'fisler':
      return {
        basliklar: [t('GunlukKasa.Saat'), t('Ekstre.BelgeNo'), turBasligi(), t('GunlukKasa.OdemeYontemi'), t('Satis.Toplam')],
        satirlar: r.fisler.map(f => [saatMetni(f.zaman), f.belgeNo, fisTuruAdi(f.iade), f.odeme, paraMetni(f.tutar)]),
      }
  }
}

/** Dışa aktarım dosya adı: gunluk-kasa-raporu-YYYYMMDD-YYYYMMDD (tek gün: iki uç aynı). */
export const disaAktarimDosyaAdi = (gun: string): string => `gunluk-kasa-raporu-${gun.replace(/-/g, '')}-${gun.replace(/-/g, '')}`

// ── Çıktı (GunlukKasaCiktisi) ───────────────────────────────────────────

export const BASLIK = 'GÜNLÜK KASA RAPORU'

const Tl = (p: Para) => paraMetni(p) + ' TL'
const isaretli = (p: Para) => (p.pozitifMi() ? '+' : '') + Tl(p)

/** Metni sözcükten sararak sütuna böler; sözcük sütundan uzunsa bölünür. */
export function sar(metin: string, sutun: number): string[] {
  const sonuc: string[] = []
  let satir = ''
  for (const kelime of metin.split(' ').filter(k => k.length > 0)) {
    let k = kelime
    while (k.length > sutun) {
      if (satir.length > 0) {
        sonuc.push(satir)
        satir = ''
      }
      sonuc.push(k.slice(0, sutun))
      k = k.slice(sutun)
    }
    if (satir.length > 0 && satir.length + 1 + k.length > sutun) {
      sonuc.push(satir)
      satir = ''
    }
    if (satir.length > 0) satir += ' '
    satir += k
  }
  if (satir.length > 0 || sonuc.length === 0) sonuc.push(satir)
  return sonuc
}

/** Rulo fiş satırları — kâğıt genişliği satış şablonundan (58 mm → 32, 80 mm → 48 sütun). */
export function gunlukKasaRulo(a: GunlukKasaAnligi, magaza: Pick<FisMagazasi, 'ad'>, genislikMm: number): FisCiktiSatiri[] {
  const r = a.rapor
  const sutun = sutunSayisi(genislikMm)
  const satirlar: FisCiktiSatiri[] = []
  const satir = (metin = '', kalin = false, buyuk = false) => satirlar.push({ metin, kalin, buyuk })
  // Sığmayan çiftte tutar alt satıra, sağa yaslı iner; etiket kesilmez.
  const cift = (sol: string, sag: string, kalin = false) => {
    if (sol.length + sag.length + 1 <= sutun) {
      satir(sol + ' '.repeat(sutun - sol.length - sag.length) + sag, kalin)
      return
    }
    for (const s of sar(sol, sutun)) satir(s, kalin)
    satir(' '.repeat(Math.max(0, sutun - sag.length)) + sag, kalin)
  }
  const cizgi = () => satir('-'.repeat(sutun))
  const ortala = (metin: string, kalin = false) => satir(' '.repeat(Math.max(0, Math.floor((sutun - metin.length) / 2))) + metin, kalin)

  if (magaza.ad.length > 0) ortala(magaza.ad, true)
  // Büyük satır iki kat genişlikte basılır: 58 mm kâğıda sığmayan başlık normal boyda kalın.
  satir(BASLIK, true, BASLIK.length * 2 <= sutun)
  cizgi()
  cift('Tarih', gunMetni(a.gun))
  if (a.kasiyer.length > 0) cift('Kasiyer', a.kasiyer)
  cizgi()
  satir('ÖDEME YÖNTEMİ', true)
  cift('Nakit', Tl(r.nakit))
  cift('Kredi Kartı', Tl(r.kart))
  cift('Havale/EFT', Tl(r.havale))
  cift('Veresiye', Tl(r.veresiyeCiro))
  cizgi()
  satir('KART MUTABAKATI', true)
  cift('Sistem', Tl(r.kart))
  cift('POS gün sonu', a.posGunSonu ? Tl(a.posGunSonu) : 'girilmedi')
  const fark = anlikKartFarki(a)
  if (fark) cift('Fark', isaretli(fark), true)
  if (a.aciklama.trim().length > 0) for (const s of sar('Açıklama: ' + a.aciklama.trim(), sutun)) satir(s)
  cizgi()
  satir('CİRO (KESİLEN SATIŞ)', true)
  cift('Kapalı (peşin)', Tl(r.pesinCiro))
  cift('Açık (veresiye)', Tl(r.veresiyeCiro))
  cift(`İade (${adetMetni(r.iadeAdedi)})`, Tl(r.iadeler))
  cift('Satış', `${adetMetni(r.satisAdedi)} fiş`)
  cift('Ortalama fiş', Tl(r.ortalamaFis))
  cizgi()
  satir('AÇIK UÇLAR', true)
  cift(`Askıda (${adetMetni(r.askidaAdet)})`, Tl(r.askidaTutar))
  cift(`Silinen satır (${adetMetni(r.silinenAdet)})`, Tl(r.silinenTutar))
  cift(`İptal fiş (${adetMetni(r.iptalFisAdet)})`, Tl(r.iptalFisTutar))
  if (r.hesapDetaylari.length > 0) {
    cizgi()
    satir('HESAP DETAYI', true)
    const gruplar = new Map<string, typeof r.hesapDetaylari>()
    for (const d of r.hesapDetaylari) gruplar.set(d.hesapAd, [...(gruplar.get(d.hesapAd) ?? []), d])
    for (const [ad, detaylar] of gruplar) {
      satir(ad, true)
      for (const d of detaylar) cift(`  ${d.evrakAd} (${adetMetni(d.adet)})`, Tl(d.tutar))
    }
  }
  cizgi()
  ortala('Basım: ' + zamanMetni(a.basimAni))
  satir()
  return satirlar
}

/** Çıktının mağaza künyesi ve rulo kâğıt genişliği (satış fişi şablonundan); okunamazsa varsayılanlar. */
export interface GunlukKasaCiktiKaynagi {
  magaza: FisMagazasi
  genislikMm: number
}

export async function ciktiKaynagiGetir(magazaUid?: string): Promise<GunlukKasaCiktiKaynagi> {
  const [tasarimlar, magaza] = await Promise.all([
    listFisSablonlari(FIS_SABLON_TURU.satis).catch(() => [] as EvrakSablonu[]),
    magazaKunyesiGetir(magazaUid),
  ])
  return { magaza, genislikMm: baskiSablonu(tasarimlar, 'satis').genislikMm }
}

/** PDF dosya adı: gunluk-kasa-raporu-YYYYMMDD-kasiyer.pdf (kasiyer dosya adına uygun biçimde). */
export function dosyaAdi(a: GunlukKasaAnligi): string {
  const kasiyer = Array.from(a.kasiyer)
    .filter(c => /[\p{L}\p{N}_-]/u.test(c))
    .join('')
  return `gunluk-kasa-raporu-${a.gun.replace(/-/g, '')}${kasiyer.length > 0 ? '-' + kasiyer : ''}.pdf`
}

const kacir = (s: string | null | undefined) =>
  (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** A4 PDF'in HTML'i (satır içi CSS); bölümler ekrandakiyle aynı sırada, ayrıca dökümler ve fişler. */
export function gunlukKasaHtml(a: GunlukKasaAnligi, magaza: Pick<FisMagazasi, 'ad' | 'adres'>): string {
  const r = a.rapor
  const h: string[] = []
  const TH = 'padding:6px 8px;text-align:left;font-size:11px;color:#475569;border-bottom:1px solid #cbd5e1;background:#f1f5f9;'
  const TH_SAG = 'padding:6px 8px;text-align:right;font-size:11px;color:#475569;border-bottom:1px solid #cbd5e1;background:#f1f5f9;'
  const TD = 'padding:5px 8px;font-size:11px;border-bottom:1px solid #e2e8f0;'
  const TD_SAG = 'padding:5px 8px;font-size:11px;border-bottom:1px solid #e2e8f0;text-align:right;'
  const TD_TOPLAM = 'padding:6px 8px;font-size:11px;font-weight:700;text-align:right;border-top:2px solid #cbd5e1;'
  const bolum = (ad: string) =>
    h.push(`<h2 style="font-size:12px;font-weight:700;color:#475569;margin:18px 0 6px 0;text-transform:uppercase;">${kacir(ad)}</h2>\n`)
  const kutular = (...k: Array<[string, string, string]>) => {
    h.push('<table style="width:100%;border-collapse:separate;border-spacing:6px 0;"><tr>')
    for (const [etiket, deger, alt] of k) {
      h.push(
        `<td style="width:${Math.floor(100 / k.length)}%;border:1px solid #e2e8f0;padding:10px 12px;vertical-align:top;">` +
          `<div style="font-size:11px;color:#64748b;">${kacir(etiket)}</div>` +
          `<div style="font-size:16px;font-weight:700;margin-top:4px;color:#0f172a;">${kacir(deger)}</div>`,
      )
      if (alt.length > 0) h.push(`<div style="font-size:10px;color:#64748b;margin-top:2px;">${kacir(alt)}</div>`)
      h.push('</td>')
    }
    h.push('</tr></table>\n')
  }

  h.push('<div style="font-family:sans-serif;color:#1e293b;">\n')
  h.push(
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #16a34a;padding-bottom:12px;">' +
      `<div><h1 style="margin:0;color:#16a34a;font-size:20px;font-weight:800;">${kacir(BASLIK)}</h1>` +
      `<p style="margin:6px 0 0 0;font-size:12px;color:#64748b;">Tarih: <strong style="color:#0f172a;">${kacir(gunMetni(a.gun))}</strong>` +
      ` · Kasiyer: <strong style="color:#0f172a;">${kacir(a.kasiyer)}</strong></p>` +
      `<p style="margin:2px 0 0 0;font-size:11px;color:#94a3b8;">Basım: ${kacir(zamanMetni(a.basimAni))}</p></div>` +
      `<div style="text-align:right;"><h3 style="margin:0;font-size:14px;font-weight:700;color:#0f172a;">${kacir(magaza.ad)}</h3>`,
  )
  if (magaza.adres.length > 0) h.push(`<div style="font-size:10px;color:#64748b;margin-top:2px;">${kacir(magaza.adres)}</div>`)
  h.push('</div></div>\n')

  bolum('Ödeme yöntemi')
  kutular(['Nakit', Tl(r.nakit), ''], ['Kredi kartı', Tl(r.kart), ''], ['Havale / EFT', Tl(r.havale), ''], ['Veresiye', Tl(r.veresiyeCiro), ''])

  bolum('Kart mutabakatı')
  const fark = anlikKartFarki(a)
  kutular(
    ['Sistem', Tl(r.kart), ''],
    ['POS gün sonu (cihaz)', a.posGunSonu ? Tl(a.posGunSonu) : '—', a.posGunSonu ? '' : 'girilmedi'],
    ['Fark', fark ? isaretli(fark) : '—', ''],
  )
  if (a.aciklama.trim().length > 0) h.push(`<p style="font-size:11px;margin:6px 0 0 0;"><b>Açıklama:</b> ${kacir(a.aciklama.trim())}</p>\n`)

  bolum('Ciro (kesilen satış)')
  kutular(
    ['Kapalı (peşin)', Tl(r.pesinCiro), ''],
    ['Açık (veresiye)', Tl(r.veresiyeCiro), ''],
    ['İade', Tl(r.iadeler), `${adetMetni(r.iadeAdedi)} iade`],
    ['Fiş adedi', `${adetMetni(r.satisAdedi)} satış`, `ort. ${Tl(r.ortalamaFis)}`],
  )

  bolum('Açık uçlar')
  kutular(
    ['Askıda', Tl(r.askidaTutar), `${adetMetni(r.askidaAdet)} satış`],
    ['Silinen satır', Tl(r.silinenTutar), `${adetMetni(r.silinenAdet)} satır`],
    ['İptal fiş', Tl(r.iptalFisTutar), `${adetMetni(r.iptalFisAdet)} fiş`],
  )

  const tablo = (ad: string, basliklar: string[], sag: boolean[], satirlar: string[][], toplam: string[] | null) => {
    bolum(ad)
    h.push('<table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;"><tr>')
    basliklar.forEach((b, i) => h.push(`<th style="${sag[i] ? TH_SAG : TH}">${kacir(b)}</th>`))
    h.push('</tr>\n')
    for (const s of satirlar) {
      h.push('<tr>')
      s.forEach((d, i) => h.push(`<td style="${sag[i] ? TD_SAG : TD}">${kacir(d)}</td>`))
      h.push('</tr>\n')
    }
    if (satirlar.length === 0) h.push(`<tr><td colspan="${basliklar.length}" style="${TD}color:#94a3b8;">Kayıt yok</td></tr>\n`)
    else if (toplam) {
      h.push('<tr>')
      for (const tp of toplam) h.push(`<td style="${TD_TOPLAM}">${kacir(tp)}</td>`)
      h.push('</tr>\n')
    }
    h.push('</table>\n')
  }

  tablo(
    'Hesap detayı',
    ['Hesap', 'Tür', 'Evrak türü', 'Belge adedi', 'Toplam'],
    [false, false, false, true, true],
    r.hesapDetaylari.map(d => [d.hesapAd, d.tip === 1 ? 'Kasa' : 'Banka', d.evrakAd, adetMetni(d.adet), Tl(d.tutar)]),
    ['', '', '', adetMetni(r.hesapDetaylari.reduce((s, d) => s + d.adet, 0)), Tl(Para.topla(r.hesapDetaylari.map(d => d.tutar)))],
  )
  // İşlem türü dökümünün GENEL TOPLAMI YOKTUR: nakit satış hem satış hem tahsilat belgesi doğurur.
  tablo(
    'İşlem türü dökümü',
    ['İşlem türü', 'Belge adedi', 'Toplam'],
    [false, true, true],
    r.islemTuruDokumu.map(e => [e.ad, adetMetni(e.adet), Tl(e.tutar)]),
    null,
  )
  tablo(
    'Fişler',
    ['Saat', 'Belge no', 'Tür', 'Ödeme yöntemi', 'Toplam'],
    [false, false, false, false, true],
    r.fisler.map(f => [saatMetni(f.zaman), f.belgeNo, f.iade ? 'İade' : 'Satış', f.odeme, Tl(f.tutar)]),
    ['', '', '', '', Tl(Para.topla(r.fisler.map(f => f.tutar)))],
  )
  if (r.fisToplamSayisi > r.fisler.length)
    h.push(
      `<p style="font-size:10px;color:#64748b;margin:4px 0 0 0;">Günün ${adetMetni(r.fisToplamSayisi)} fişinden ilk ${adetMetni(r.fisler.length)}'i listelenmiştir.</p>\n`,
    )

  h.push(
    '<div style="border-top:1px solid #e2e8f0;padding-top:10px;margin-top:24px;font-size:10px;color:#94a3b8;text-align:center;">' +
      'Bu döküm raporun basım anındaki hâlidir; tutanak değildir, defteri etkilemez.</div>\n</div>\n',
  )
  return h.join('')
}
