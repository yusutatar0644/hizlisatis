// Kasiyerin KULAĞINA giden hata sesi (Hızlı Satış UyariSesi). Okutan kasiyer çoğu zaman ekrana değil
// ürüne bakar: bulunamayan barkodu gözden önce kulak yakalamalı. İki kısa ton (tiz → pes) yazarkasa
// uyarısına benzer ve tek "bip"ten ayırt edilir. Web Audio ile üretilir; dosya ya da ağ kullanmaz.
// Ses bağlamı yoksa ya da tarayıcı sesi engellediyse sessiz kalır — satışı asla durdurmaz.

interface SesBaglami {
  currentTime: number
  destination: AudioNode
  state: string
  resume(): Promise<void>
  createOscillator(): OscillatorNode
  createGain(): GainNode
}

let baglam: SesBaglami | null = null

function baglamAl(): SesBaglami | null {
  if (baglam) return baglam
  const Yapici = (globalThis as { AudioContext?: new () => SesBaglami }).AudioContext
  if (!Yapici) return null
  baglam = new Yapici()
  return baglam
}

/** Hata sesinin tonları: [Hz, ms]. */
export const HATA_TONLARI: ReadonlyArray<readonly [number, number]> = [
  [1200, 140],
  [650, 300],
]

/** Bir tonu `baslangic` anından çalar; en çok `sure` ms. */
function tonCal(b: SesBaglami, hz: number, baslangic: number, ms: number): void {
  const osc = b.createOscillator()
  const kazanc = b.createGain()
  osc.type = 'square'
  osc.frequency.value = hz
  // Başta ve sonda kısa yumuşatma: tıkırtı çıkmaz.
  kazanc.gain.setValueAtTime(0, baslangic)
  kazanc.gain.linearRampToValueAtTime(0.15, baslangic + 0.005)
  kazanc.gain.setValueAtTime(0.15, baslangic + ms / 1000 - 0.01)
  kazanc.gain.linearRampToValueAtTime(0, baslangic + ms / 1000)
  osc.connect(kazanc).connect(b.destination)
  osc.start(baslangic)
  osc.stop(baslangic + ms / 1000)
}

/** İki tonlu hata sesini çalar; çalamazsa sessizce vazgeçer. */
export function hataSesiCal(): void {
  try {
    const b = baglamAl()
    if (!b) return
    if (b.state === 'suspended') void b.resume().catch(() => undefined)
    let an = b.currentTime
    for (const [hz, ms] of HATA_TONLARI) {
      tonCal(b, hz, an, ms)
      an += ms / 1000
    }
  } catch {
    // Ses yardımcıdır; çalamaması satışı etkilemez.
  }
}

export const UyariSesi = { hata: hataSesiCal } as const
