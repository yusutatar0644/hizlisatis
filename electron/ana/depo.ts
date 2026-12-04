// Yerel depo (Y4): tek SQLite dosyası. Yerel ayar, cihaz ayarı (`cihaz.`
// önekiyle), açık sepet kurtarma kaydı, ağ yokken bekleyen hata bildirimi ve
// günlük burada durur. Satış, kart ya da sunucu verisinin kopyası tutulmaz.
//
// Açılışta dosya denetlenir; bozuk ya da yazılamaz dosyada satış başlamaz ve
// dosya SİLİNMEZ — kullanıcı dosyayı yedekleyip destekle çözer.
import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export const SEMA_SURUMU = 1

/** Hata bildirimi kuyruğunun üst sınırı; aynı hatanın sınırsız birikmesini önler (Y7). */
export const HATA_BEKLEYEN_SINIRI = 200
/** Günlük satır sınırı; eski satırlar budanır. */
export const GUNLUK_SINIRI = 5000

export interface DepoDurumu {
  saglam: boolean
  /** Sağlam değilse kullanıcıya gösterilecek neden. */
  neden: string
  yol: string
}

export interface BekleyenHata {
  id: number
  imza: string
  govde: string
  adet: number
}

// Şema göçleri sıralıdır; her adım bir kez koşar. Yeni sürüm yeni adım ekler,
// eski adım değiştirilmez.
const GOCLER: Array<(db: Database.Database) => void> = [
  (db) => {
    db.exec(`
      CREATE TABLE ayar (
        anahtar TEXT PRIMARY KEY,
        deger   TEXT NOT NULL
      );
      CREATE TABLE acik_sepet (
        sekme      TEXT PRIMARY KEY,
        govde      TEXT NOT NULL,
        guncelleme TEXT NOT NULL
      );
      CREATE TABLE hata_bekleyen (
        id     INTEGER PRIMARY KEY AUTOINCREMENT,
        imza   TEXT NOT NULL UNIQUE,
        govde  TEXT NOT NULL,
        adet   INTEGER NOT NULL DEFAULT 1,
        zaman  TEXT NOT NULL
      );
      CREATE TABLE gunluk (
        id     INTEGER PRIMARY KEY AUTOINCREMENT,
        zaman  TEXT NOT NULL,
        duzey  TEXT NOT NULL,
        konu   TEXT NOT NULL,
        metin  TEXT NOT NULL
      );
    `)
  },
]

export class YerelDepo {
  readonly durum: DepoDurumu
  private db: Database.Database | null = null

  constructor(yol: string) {
    this.durum = { saglam: false, neden: '', yol }
    try {
      mkdirSync(dirname(yol), { recursive: true })
      const db = new Database(yol)
      db.pragma('busy_timeout = 5000')
      const denetim = db.pragma('quick_check', { simple: true })
      if (denetim !== 'ok') {
        db.close()
        this.durum.neden = 'Yerel veri dosyası bozuk: ' + String(denetim)
        return
      }
      db.pragma('journal_mode = WAL')
      db.pragma('synchronous = FULL')
      this.goc(db)
      // Yazım denemesi: salt okunur ya da kilitli dosya açılışta yakalanır.
      db.prepare("INSERT OR REPLACE INTO ayar (anahtar, deger) VALUES ('_yazim_denemesi', ?)").run(new Date().toISOString())
      this.db = db
      this.durum.saglam = true
    } catch (e) {
      this.durum.neden = 'Yerel veri dosyası açılamadı: ' + (e instanceof Error ? e.message : String(e))
    }
  }

  private goc(db: Database.Database): void {
    db.exec('CREATE TABLE IF NOT EXISTS sema (surum INTEGER NOT NULL)')
    const satir = db.prepare('SELECT surum FROM sema').get() as { surum: number } | undefined
    let surum = satir?.surum ?? 0
    if (surum > SEMA_SURUMU) {
      throw new Error(`dosya daha yeni bir sürümle yazılmış (şema ${surum})`)
    }
    const uygula = db.transaction(() => {
      while (surum < SEMA_SURUMU) {
        GOCLER[surum](db)
        surum++
      }
      db.prepare('DELETE FROM sema').run()
      db.prepare('INSERT INTO sema (surum) VALUES (?)').run(surum)
    })
    uygula()
  }

  private get vt(): Database.Database {
    if (!this.db) throw new Error('yerel depo kullanılamıyor: ' + this.durum.neden)
    return this.db
  }

  kapat(): void {
    this.db?.close()
    this.db = null
  }

  // ── ayar ──
  ayarOku(anahtar: string): string | null {
    const r = this.vt.prepare('SELECT deger FROM ayar WHERE anahtar = ?').get(anahtar) as { deger: string } | undefined
    return r?.deger ?? null
  }

  ayarYaz(anahtar: string, deger: string | null): void {
    if (deger === null) this.vt.prepare('DELETE FROM ayar WHERE anahtar = ?').run(anahtar)
    else this.vt.prepare('INSERT OR REPLACE INTO ayar (anahtar, deger) VALUES (?, ?)').run(anahtar, deger)
  }

  ayarlarOnekle(onek: string): Record<string, string> {
    const satirlar = this.vt
      .prepare("SELECT anahtar, deger FROM ayar WHERE substr(anahtar, 1, ?) = ?")
      .all(onek.length, onek) as Array<{ anahtar: string; deger: string }>
    return Object.fromEntries(satirlar.map((s) => [s.anahtar, s.deger]))
  }

  // ── açık sepet kurtarma kaydı ──
  sepetYaz(sekme: string, govde: string | null): void {
    if (govde === null) this.vt.prepare('DELETE FROM acik_sepet WHERE sekme = ?').run(sekme)
    else
      this.vt
        .prepare('INSERT OR REPLACE INTO acik_sepet (sekme, govde, guncelleme) VALUES (?, ?, ?)')
        .run(sekme, govde, new Date().toISOString())
  }

  sepetler(): Array<{ sekme: string; govde: string }> {
    return this.vt.prepare('SELECT sekme, govde FROM acik_sepet ORDER BY sekme').all() as Array<{ sekme: string; govde: string }>
  }

  // ── bekleyen hata bildirimi (Y7) ──
  hataEkle(imza: string, govde: string): void {
    const vt = this.vt
    const var_ = vt.prepare('SELECT id FROM hata_bekleyen WHERE imza = ?').get(imza)
    if (var_) {
      vt.prepare('UPDATE hata_bekleyen SET adet = adet + 1 WHERE imza = ?').run(imza)
      return
    }
    const sayi = (vt.prepare('SELECT COUNT(*) AS n FROM hata_bekleyen').get() as { n: number }).n
    if (sayi >= HATA_BEKLEYEN_SINIRI) return
    vt.prepare('INSERT INTO hata_bekleyen (imza, govde, zaman) VALUES (?, ?, ?)').run(imza, govde, new Date().toISOString())
  }

  bekleyenHatalar(sinir = 20): BekleyenHata[] {
    return this.vt.prepare('SELECT id, imza, govde, adet FROM hata_bekleyen ORDER BY id LIMIT ?').all(sinir) as BekleyenHata[]
  }

  hataSil(id: number): void {
    this.vt.prepare('DELETE FROM hata_bekleyen WHERE id = ?').run(id)
  }

  // ── günlük ──
  gunlukYaz(duzey: 'bilgi' | 'uyari' | 'hata', konu: string, metin: string): void {
    if (!this.db) return
    this.db.prepare('INSERT INTO gunluk (zaman, duzey, konu, metin) VALUES (?, ?, ?, ?)').run(new Date().toISOString(), duzey, konu, metin)
    this.db.prepare('DELETE FROM gunluk WHERE id <= (SELECT MAX(id) FROM gunluk) - ?').run(GUNLUK_SINIRI)
  }

  gunlukOku(sinir = 200): Array<{ zaman: string; duzey: string; konu: string; metin: string }> {
    return this.vt.prepare('SELECT zaman, duzey, konu, metin FROM gunluk ORDER BY id DESC LIMIT ?').all(sinir) as Array<{
      zaman: string
      duzey: string
      konu: string
      metin: string
    }>
  }
}
