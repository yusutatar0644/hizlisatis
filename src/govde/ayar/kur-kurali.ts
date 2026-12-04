// DÖVİZ KURLARI FORMUNUN KUR KURALI — web Ticari `lib/currency/kur.ts` ve Hızlı Satış `KurKurali`
// ile aynı örnekler (G3, G5):
//  1. Kayıtlı kuru olmayan seçili döviz alış = satış = 1 ile gelir.
//  2. 0, eksi, boş ya da okunamayan giriş 1'e çevrilir — hücreden çıkınca görünür şekilde, kaydederken
//     de. Sunucunun ≤0 reddi bekçi olarak kalır; ekran onu hiç göndermez.
//  3. Virgül de nokta da ondalıktır (`paraCoz`: tek ayraç kuralı); kültür okunmaz.
//  4. Kur 6 hanedir (kur sınıfı), yarım sıfırdan uzağa.
// Para `Para` ile taşınır; sayı ile hesap yapılmaz. DOM ve Electron bilmez (Y3).
import { paraCoz } from '@/bilesen/para-metni'
import { Para } from '@/govde/ortak/para'

export const KUR_HANE = 6
export const KUR_VARSAYILAN: Para = Para.sayidan(1)
/** Taban paranın (TL) döviz kodu. */
export const TABAN_KOD = 1

/** Kuru geçerli aralığa çeker: pozitif değilse 1, değilse 6 haneye yuvarlanmış kur. */
export function kurNormallestir(kur: Para | null | undefined): Para {
  if (!kur || !kur.pozitifMi()) return KUR_VARSAYILAN
  const y = kur.yuvarla(KUR_HANE)
  // 0,0000004 gibi pozitif ama 6 hanede sıfıra inen değer de geçersizdir.
  return y.pozitifMi() ? y : KUR_VARSAYILAN
}

/** Telden gelen kur metni (invariant, nokta ondalık) — boş ya da bozuksa 1. */
export function kurTeldenOku(ham: string | null | undefined): Para {
  const m = (ham ?? '').trim()
  if (!m) return KUR_VARSAYILAN
  try {
    return kurNormallestir(Para.oku(m))
  } catch {
    return KUR_VARSAYILAN
  }
}

/** Kullanıcının yazdığı metin ("41,2345" · "41.2345" · "" → 1 · "-5" → 1). */
export function kurCoz(metin: string | null | undefined): Para {
  const duz = paraCoz(metin)
  if (duz === null) return KUR_VARSAYILAN
  try {
    return kurNormallestir(Para.oku(duz))
  } catch {
    return KUR_VARSAYILAN
  }
}

/** Gösterim: tr-TR, en çok 6 hane, gereksiz sıfır yazılmaz (1 · 41,2345 · 1.234,5). */
export function kurBicimle(kur: Para): string {
  const metin = kurNormallestir(kur).metin()
  const [tam = '0', kesir = ''] = metin.split('.')
  const gruplu = tam.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return kesir.length > 0 ? `${gruplu},${kesir}` : gruplu
}

// ── Döviz Birimleri ──

/** Döviz Birimleri satırı: TL taban paradır, her zaman seçilidir ve seçimi kaldırılamaz. */
export interface DovizSatiri {
  kod: number
  kodAdi: string
  ad: string
  simge: string
  secili: boolean
  ilkSecili: boolean
}

export function dovizKilitli(d: Pick<DovizSatiri, 'kod'>): boolean {
  return d.kod === TABAN_KOD
}

/** Taban para sunucuda seçimsiz dursa bile seçili gösterilir ve seçili yazılır. */
export function dovizSatiriKur(c: { kod: number; kodAdi: string; ad: string; simge?: string | null; secili: boolean }): DovizSatiri {
  return { kod: c.kod, kodAdi: c.kodAdi, ad: c.ad, simge: c.simge ?? '', secili: c.secili || c.kod === TABAN_KOD, ilkSecili: c.secili }
}

/** Seçimi değiştirir; taban paranın seçimi değişmez. */
export function dovizSecimYaz(d: DovizSatiri, secili: boolean): DovizSatiri {
  return dovizKilitli(d) ? d : { ...d, secili }
}

/** Kaydedilecek seçimin tamamı (web ile aynı istek): taban para her hâlükârda seçili yazılır. */
export function dovizSecimleri(satirlar: readonly DovizSatiri[]): Array<{ kod: number; secili: boolean }> {
  return satirlar.map((d) => ({ kod: d.kod, secili: d.secili || dovizKilitli(d) }))
}

// ── Döviz Kurları ──

/** Döviz Kurları satırı: TL taban satırıdır (1/1, düzenlenemez); değerler her yazımda kur kuralından geçer. */
export interface KurSatiri {
  uid: string
  kod: number
  kodAdi: string
  simge: string
  ad: string
  alis: Para
  satis: Para
  ilkAlis: Para
  ilkSatis: Para
}

export function kurTaban(k: Pick<KurSatiri, 'kod'>): boolean {
  return k.kod === TABAN_KOD
}

/** Kaydedilecek mi: taban satır asla; kayıtsız satır (1/1 dahil) ve değişen kur her zaman. */
export function kurDegisti(k: KurSatiri): boolean {
  return !kurTaban(k) && (k.uid.length === 0 || !k.alis.esit(k.ilkAlis) || !k.satis.esit(k.ilkSatis))
}

/** Alış hücresi yazıcısı: taban satır reddeder (aynı nesne), öteki satırlar metni kur kuralından geçirir. */
export function kurAlisYaz(k: KurSatiri, metin: string): KurSatiri {
  return kurTaban(k) ? k : { ...k, alis: kurCoz(metin) }
}

export function kurSatisYaz(k: KurSatiri, metin: string): KurSatiri {
  return kurTaban(k) ? k : { ...k, satis: kurCoz(metin) }
}

/** TL taban satırı: kur hep 1'dir. */
export function tabanKurSatiri(tl?: { simge?: string | null; ad?: string | null } | null): KurSatiri {
  return {
    uid: '',
    kod: TABAN_KOD,
    kodAdi: 'TL',
    simge: tl?.simge ? tl.simge : '₺',
    ad: tl?.ad ? tl.ad : 'Türk Lirası',
    alis: KUR_VARSAYILAN,
    satis: KUR_VARSAYILAN,
    ilkAlis: KUR_VARSAYILAN,
    ilkSatis: KUR_VARSAYILAN,
  }
}

/** Telden yüklenen kurlu döviz satırı; kayıtlı kuru olmayan döviz 1/1 ile gelir. */
export function kurSatiriKur(d: { kod: number; kodAdi: string; ad: string; simge?: string | null }, kayit: { uid: string; alis: string; satis: string } | undefined): KurSatiri {
  const alis = kurTeldenOku(kayit?.alis)
  const satis = kurTeldenOku(kayit?.satis)
  return { uid: kayit?.uid ?? '', kod: d.kod, kodAdi: d.kodAdi, simge: d.simge ?? '', ad: d.ad, alis, satis, ilkAlis: alis, ilkSatis: satis }
}

/**
 * TCMB kurlarını satırlara işler (KAYDETMEZ). Kod eşleşmeyen satır olduğu gibi kalır; TCMB'nin 0
 * verdiği kur da kurala göre 1 olur.
 */
export function tcmbKurlariniIsle(satirlar: readonly KurSatiri[], kurlar: ReadonlyArray<{ code: string; buying: string; selling: string }>): KurSatiri[] {
  const koda = new Map<string, { buying: string; selling: string }>()
  for (const k of kurlar) {
    const kod = k.code.toUpperCase()
    if (!koda.has(kod)) koda.set(kod, k)
  }
  return satirlar.map((s) => {
    if (kurTaban(s)) return s
    const t = koda.get(s.kodAdi.toUpperCase())
    return t ? { ...s, alis: kurTeldenOku(t.buying), satis: kurTeldenOku(t.selling) } : s
  })
}

/** Tel takvim tarihi YYYY-MM-DD'dir; pencere GG.AA.YYYY gösterir (okunamazsa "—"). */
export function tcmbTarihiMetni(tarih: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tarih)
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '—'
}
