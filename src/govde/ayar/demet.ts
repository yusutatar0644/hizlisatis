// Sunucunun serbest ayar demeti (setting.data / store.data): açma, yazma ve
// bölüm/anahtar yardımcıları. Demet TAM yazılır (Y4/H4): yazan, demeti taze
// okur, yalnız kendi anahtarlarını değiştirir, kalanını aynen geri yazar —
// tanımadığı anahtarlar (başka ekranın ya da web'in yazdığı) korunur.
// DOM ve Electron bilmez (Y3).

export type DemetKok = Record<string, unknown>

/** Demet JSON'unu açar; boş, bozuk ya da nesne olmayan içerik boş nesnedir. */
export function demetAc(json: string | null | undefined): DemetKok {
  if (!json || !json.trim()) return {}
  try {
    const v: unknown = JSON.parse(json)
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as DemetKok) : {}
  } catch {
    return {}
  }
}

/** Demeti telde taşınan JSON metnine çevirir. */
export function demetYaz(kok: DemetKok): string {
  return JSON.stringify(kok)
}

function camel(ad: string): string {
  return ad.length === 0 ? ad : ad[0]!.toLowerCase() + ad.slice(1)
}

function nesneMi(v: unknown): v is DemetKok {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

/**
 * Demetin bölümünü döndürür; yoksa oluşturur. camelCase yazılmış bölüm
 * PascalCase'e taşınır — iki bölüm iki gerçek olmasın.
 */
export function bolum(kok: DemetKok, ad: string): DemetKok {
  const var_ = kok[ad]
  if (nesneMi(var_)) return var_
  const c = kok[camel(ad)]
  if (nesneMi(c)) {
    delete kok[camel(ad)]
    const kopya = structuredClone(c)
    kok[ad] = kopya
    return kopya
  }
  const yeni: DemetKok = {}
  kok[ad] = yeni
  return yeni
}

/** Anahtarı Pascal ya da camel yazımıyla bulur. */
export function bul(o: DemetKok, anahtar: string): unknown {
  return o[anahtar] ?? o[camel(anahtar)]
}

export function metin(o: DemetKok, anahtar: string, varsayilan = ''): string {
  const n = bul(o, anahtar)
  if (n === undefined || n === null) return varsayilan
  return typeof n === 'string' ? n : typeof n === 'number' || typeof n === 'boolean' ? String(n) : varsayilan
}

export function bayrak(o: DemetKok, anahtar: string, varsayilan = false): boolean {
  const n = bul(o, anahtar)
  if (typeof n === 'boolean') return n
  if (typeof n === 'string') return n === 'true' || n === 'True' || n === '1'
  return varsayilan
}

/** Sayıyı metin olarak döndürür (para/ölçü number ile hesaplanmaz — G5); okunamazsa varsayılan. */
export function sayiMetni(o: DemetKok, anahtar: string, varsayilan = '0'): string {
  const n = bul(o, anahtar)
  if (typeof n === 'number' && Number.isFinite(n)) return String(n)
  if (typeof n === 'string' && /^-?\d+([.,]\d+)?$/.test(n.trim())) return n.trim().replace(',', '.')
  return varsayilan
}

export function liste(o: DemetKok, anahtar: string): string[] {
  const n = bul(o, anahtar)
  return Array.isArray(n) ? n.map((x) => (typeof x === 'string' ? x : String(x ?? ''))).filter((s) => s.length > 0) : []
}

/** Anahtarı yazar; aynı anahtarın öteki yazımı (camel) silinir. */
export function koy(o: DemetKok, anahtar: string, deger: unknown): void {
  delete o[camel(anahtar)]
  o[anahtar] = deger
}

/**
 * Taze oku → uygula → geri yaz. `uygula` yalnız kendi anahtarlarını değiştirir;
 * `onceki` metni sunucunun eşzamanlılık denetimi içindir. Okuma ve yazma
 * dışarıdan verilir (testte sahte).
 */
export async function demetHarmanla(
  oku: () => Promise<string>,
  yaz: (json: string, onceki: string) => Promise<void>,
  uygula: (kok: DemetKok) => void,
): Promise<void> {
  const onceki = await oku()
  const kok = demetAc(onceki)
  uygula(kok)
  await yaz(demetYaz(kok), onceki)
}
