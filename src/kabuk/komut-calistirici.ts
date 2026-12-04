// Komut çalıştırıcı (Y5, G67): komut defterindeki (`komutlar.ts`) her komut
// buradan çalışır — çekmece öğesi, üst bant düğmesi ve klavye kısayolu aynı
// yoldan geçer. Görünmeyen komut kısayolla da çalışmaz; satış sonlandırılırken
// `satis.` dışındaki komutlar (SONLANDIRMADA_ACIK hariç) kapalıdır.
//
// Ana komutlar pencere kaydından (`pencereler.ts`) tembel yüklenen pencereyi
// açar; aynı anda tek arka ofis penceresi açık olur. Satış ekranı kendi
// komutlarını `satisKomutlariniBagla` ile verir.
import { useSyncExternalStore } from 'react'
import { mesajGoster, sor, tostGoster } from '@/bilesen'
import { t } from '@/metin'
import type { Pencere } from './diyalog-tipi'
import { KOMUTLAR, SONLANDIRMADA_ACIK, kisayolKomutu, kisayolMetni, komut, komutGorunur, type GorunurlukDurumu, type KomutTanimi } from './komutlar'
import { PENCERELER, type PencereKaydi } from './pencereler'

/** Satış ekranının bir komutu: çalıştırıcı ve isteğe bağlı etkinlik sorusu. */
export interface SatisIsleyicisi {
  calistir: () => void | Promise<void>
  etkin?: () => boolean
}

/** Kabuğun (ana pencere) çalıştırıcıya verdiği ortam. */
export interface KomutOrtami {
  /** Görünürlük girdisi (rol, açık modüller); oturum yoksa rol null. */
  gorunurluk: () => GorunurlukDurumu
  /** Gece/gündüz değiştir (Ctrl+D). */
  gorunumDegistir: () => void
  /** Müşteri ekranını aç. */
  musteriEkraniAc: () => void | Promise<void>
  /** Oturumu kapat (kapanış bekçisinden sonra). */
  cikis: () => void | Promise<void>
  /** Programı kapat (onaydan sonra). */
  programiKapat: () => void | Promise<void>
}

/**
 * Kapanış bekçisinin sorusu (satış ekranı bağlar). `sonlandirilan` satışı
 * süren sepetin adı, `dolu` ürünü olan sepetlerin adları; `doluSepeteGec`
 * ilk dolu sepete geçer.
 */
export interface KapanisDurumu {
  sonlandirilan: string | null
  dolu: readonly string[]
  sonlandirilanaGec?: () => void
  doluSepeteGec?: () => void
}

export interface AcikPencere {
  id: string
  Bilesen: Pencere<unknown>
  secenek: unknown
}

// ─────────── durum ───────────

let ortam: KomutOrtami | null = null
let satisIsleyicileri: Record<string, SatisIsleyicisi> = {}
let sonlandirmaSuruyor = false
let acik: AcikPencere | null = null
let yukleniyor: string | null = null
let kapanisSorusu: (() => KapanisDurumu) | null = null
let odakDonusu: (() => void) | null = null
let surum = 0
const dinleyiciler = new Set<() => void>()

function degisti(): void {
  surum++
  for (const d of dinleyiciler) d()
}

function abone(d: () => void): () => void {
  dinleyiciler.add(d)
  return () => dinleyiciler.delete(d)
}

/** Ana pencere kurulunca ortamı verir; dönen işlev bağı çözer. */
export function ortamAyarla(o: KomutOrtami): () => void {
  ortam = o
  degisti()
  return () => {
    if (ortam === o) {
      ortam = null
      degisti()
    }
  }
}

/**
 * Satış ekranının komutlarını bağlar (`satis.` kimlikli). Aynı kimlik ikinci
 * kez bağlanırsa sonraki kazanır. Dönen işlev yalnız bu bağı çözer.
 */
export function satisKomutlariniBagla(isleyiciler: Record<string, SatisIsleyicisi>): () => void {
  for (const id of Object.keys(isleyiciler)) {
    if (!komut(id).satis) throw new Error(`satış komutu değil: ${id}`)
  }
  satisIsleyicileri = { ...satisIsleyicileri, ...isleyiciler }
  degisti()
  return () => {
    const kalan = { ...satisIsleyicileri }
    for (const [id, i] of Object.entries(isleyiciler)) if (kalan[id] === i) delete kalan[id]
    satisIsleyicileri = kalan
    degisti()
  }
}

/** Satış ekranı bir sepette satışı sonlandırırken (tahsilat, askı) true verir. */
export function sonlandirmaDurumuAyarla(suruyor: boolean): void {
  if (sonlandirmaSuruyor === suruyor) return
  sonlandirmaSuruyor = suruyor
  degisti()
}

export function sonlandirmaSuruyorMu(): boolean {
  return sonlandirmaSuruyor
}

/** Satış ekranı kapanış bekçisinin sorusunu bağlar (çıkış ve programı kapatma). */
export function kapanisBekcisiBagla(f: () => KapanisDurumu): () => void {
  kapanisSorusu = f
  return () => {
    if (kapanisSorusu === f) kapanisSorusu = null
  }
}

/** Satış ekranı barkod kutusuna dönüşü bağlar (ODAK KURALI). */
export function odakDonusuBagla(f: () => void): () => void {
  odakDonusu = f
  return () => {
    if (odakDonusu === f) odakDonusu = null
  }
}

/** İmleci barkod kutusuna döndürür (diyalog/menü/çekmece kapanınca). */
export function barkodaDon(): void {
  odakDonusu?.()
}

// ─────────── karar ───────────

const BOS_GORUNURLUK: GorunurlukDurumu = { rol: null, dovizAcik: false, promosyonAcik: false }

/** Komut şu an görünür mü (menü ve kısayol için aynı süzgeç, G67). */
export function komutGorunurMu(id: string): boolean {
  const k = KOMUTLAR.find((x) => x.id === id)
  if (!k) return false
  return komutGorunur(k, ortam?.gorunurluk() ?? BOS_GORUNURLUK)
}

/** Komut şu an çalıştırılabilir mi. */
export function komutEtkinMi(id: string): boolean {
  const k = KOMUTLAR.find((x) => x.id === id)
  if (!k || !komutGorunurMu(id)) return false
  if (sonlandirmaSuruyor && !k.satis && !SONLANDIRMADA_ACIK.has(k.id)) return false
  if (k.satis) {
    const i = satisIsleyicileri[k.id]
    return !!i && (i.etkin?.() ?? true)
  }
  if (k.id in PENCERELER) return acik === null && yukleniyor === null
  return true
}

// ─────────── çalıştırma ───────────

async function pencereAc(id: string, kayit: PencereKaydi): Promise<void> {
  yukleniyor = id
  degisti()
  try {
    const m = await kayit.yukle()
    acik = { id, Bilesen: m.default as Pencere<unknown>, secenek: kayit.secenek }
  } finally {
    yukleniyor = null
    degisti()
  }
}

/** Açık arka ofis penceresini kapatır; imleç barkoda döner. */
export function pencereKapat(): void {
  if (!acik) return
  acik = null
  degisti()
  barkodaDon()
}

/** Kapanış bekçisi: true = engel var, kullanıcıya söylendi. */
async function kapanisEngelli(): Promise<boolean> {
  const d = kapanisSorusu?.()
  if (!d) return false
  if (d.sonlandirilan) {
    d.sonlandirilanaGec?.()
    tostGoster({ mesaj: t('Kapanis.SatisSuruyor', d.sonlandirilan), onem: 'uyari' })
    return true
  }
  if (d.dolu.length > 0) {
    d.doluSepeteGec?.()
    await mesajGoster({ baslik: t('Kapanis.Baslik'), mesaj: t('Kapanis.SepetDolu', d.dolu.join(', ')), onem: 'uyari' })
    return true
  }
  return false
}

/** Çıkış (Ctrl+Q): açık sepetleri silerdi — kapanış bekçisinden geçer. */
async function cikisCalistir(): Promise<void> {
  if (await kapanisEngelli()) return
  await ortam?.cikis()
}

/** Programı kapat: bekçi, sonra onay. */
async function programiKapatCalistir(): Promise<void> {
  if (await kapanisEngelli()) return
  if (!(await sor(t('Kapanis.Baslik'), t('Kapanis.Soru'), 'bilgi'))) return
  await ortam?.programiKapat()
}

/**
 * İşletim sisteminin kapat düğmesi (ana sürecin `kapanis-istegi` olayı):
 * oturum açıkken programı kapat akışından geçer; girişte doğrudan kapanır.
 */
export async function kapanisIstegi(): Promise<void> {
  if (!ortam) {
    await window.hizlipos.pencere.programiKapat()
    return
  }
  await programiKapatCalistir()
}

/**
 * Komutu çalıştırır; çalıştırılamıyorsa (görünmez, kapalı, bağsız) hiçbir şey
 * yapmaz ve false döner.
 */
export async function komutCalistir(id: string): Promise<boolean> {
  if (!komutEtkinMi(id)) return false
  const k = komut(id)
  if (k.satis) {
    await satisIsleyicileri[id]!.calistir()
    return true
  }
  const kayit = PENCERELER[id]
  if (kayit) {
    await pencereAc(id, kayit)
    return true
  }
  switch (id) {
    case 'gorunum.koyu':
      ortam?.gorunumDegistir()
      return true
    case 'gorunum.musteriEkrani':
      await ortam?.musteriEkraniAc()
      return true
    case 'cikis':
      await cikisCalistir()
      return true
    case 'programiKapat':
      await programiKapatCalistir()
      return true
    default:
      return false
  }
}

// ─────────── klavye ───────────

export interface TusOlayi {
  key: string
  ctrlKey: boolean
  metaKey?: boolean
  altKey: boolean
  shiftKey: boolean
  repeat?: boolean
  defaultPrevented?: boolean
  target?: EventTarget | null
  preventDefault: () => void
  stopPropagation?: () => void
}

/** Odak yazılabilir bir kutuda ve içi doluysa düz Delete kutunundur. */
function kutuTusuMu(o: TusOlayi, kisayol: string): boolean {
  if (kisayol !== 'Delete') return false
  const h = o.target as { tagName?: string; value?: string; isContentEditable?: boolean } | null | undefined
  if (!h) return false
  if (h.isContentEditable) return true
  const ad = h.tagName?.toUpperCase()
  return (ad === 'INPUT' || ad === 'TEXTAREA') && (h.value ?? '').length > 0
}

/** Kipli katman (diyalog, mesaj kutusu — ikisi de `Diyalog`) açıkken ana pencerenin kısayolları susar. */
function kipliKatmanAcik(): boolean {
  if (typeof document === 'undefined') return false
  return document.querySelector('[data-diyalog-katmani]') !== null
}

/**
 * Klavye olayını kısayola çevirir ve komutu çalıştırır. Olay bir komuta
 * aitse (çalışsın ya da çalışmasın) tüketilir; değilse dokunulmaz.
 */
export function tusIsle(o: TusOlayi): boolean {
  if (o.defaultPrevented) return false
  const metin = kisayolMetni(o)
  if (!metin) return false
  const k: KomutTanimi | undefined = kisayolKomutu(metin)
  if (!k) return false
  if (kipliKatmanAcik()) return false
  if (kutuTusuMu(o, metin)) return false
  // Görünmeyen komutun tuşu da tüketilmez: kutuya ya da tarayıcıya kalır.
  if (!komutGorunurMu(k.id)) return false
  o.preventDefault()
  o.stopPropagation?.()
  if (o.repeat) return true
  void komutCalistir(k.id)
  return true
}

/** Pencereye küresel klavye dinleyicisi kurar; kaldırıcı döner. */
export function klavyeDinle(hedef: Pick<Window, 'addEventListener' | 'removeEventListener'>): () => void {
  const f = (e: KeyboardEvent) => {
    tusIsle(e)
  }
  hedef.addEventListener('keydown', f)
  return () => hedef.removeEventListener('keydown', f)
}

// ─────────── React ───────────

/** Çalıştırıcı durumu değişince yeniden çizilir (etkinlik, açık pencere). */
export function useKomutDurumu(): number {
  return useSyncExternalStore(abone, () => surum)
}

/** Açık arka ofis penceresi. */
export function useAcikPencere(): AcikPencere | null {
  useKomutDurumu()
  return acik
}

/** Testler için durumu sıfırlar. */
export function calistiriciSifirla(): void {
  ortam = null
  satisIsleyicileri = {}
  sonlandirmaSuruyor = false
  acik = null
  yukleniyor = null
  kapanisSorusu = null
  odakDonusu = null
  degisti()
}

/** Test: açık pencerenin kimliği. */
export function acikPencereKimligi(): string | null {
  return acik?.id ?? null
}
