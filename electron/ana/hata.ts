// Kendi hatasını sunucunun hata kaydına bildirir (Y7). Ekranın ve ana
// sürecin beklenmedik hataları buraya gelir; sunucu reddi, ağ kesintisi ve
// iptal ekranda süzülür, buraya gelmez. Süreç başına tekilleştirme ve tavan
// vardır; oturum yokken ya da ağ yokken doğan hata yerel depoda bekler.
import { create, toBinary } from '@bufbuild/protobuf'
import { ErrorLogReportRequestSchema } from '@/tel/rpc/ticari/v1/sistem/hata_kaydi_pb'
import type { YerelDepo } from './depo'
import type { OturumYoneticisi } from './oturum'

export interface HataRaporu {
  tur: string
  mesaj: string
  yer: string
  yigin: string
}

const YOL = '/ticari.v1.sistem.HataKaydiServisi/Bildir'
export const TAVAN = 20
const MODUL = 'hizlipos'
const ALAN_SINIRI = 8000

// Belirteç, parola ve e-posta benzeri değerler rapora girmez (G68).
export function temizle(metin: string): string {
  return metin
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, 'Bearer ***')
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '***')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '***@***')
    .replace(/(parola|password|sifre|şifre)\s*[:=]\s*\S+/gi, '$1=***')
    .slice(0, ALAN_SINIRI)
}

export class HataBildirici {
  private gorulen = new Set<string>()
  private gonderilen = 0

  private readonly depo: YerelDepo
  private readonly oturum: OturumYoneticisi
  private readonly surum: string

  constructor(depo: YerelDepo, oturum: OturumYoneticisi, surum: string) {
    this.depo = depo
    this.oturum = oturum
    this.surum = surum
  }

  async bildir(r: HataRaporu): Promise<void> {
    try {
      const imza = r.tur + '|' + r.mesaj
      if (this.gorulen.has(imza) || this.gonderilen >= TAVAN) return
      this.gorulen.add(imza)
      this.gonderilen++
      const govde = JSON.stringify({
        tur: temizle(r.tur),
        mesaj: temizle(r.mesaj || r.tur),
        yer: temizle(r.yer),
        yigin: temizle(r.yigin),
      })
      if (!(await this.gonder(govde)) && this.depo.durum.saglam) this.depo.hataEkle(imza, govde)
    } catch {
      /* bildirimin kendisi akışı bozmaz */
    }
  }

  /** Bekleyenleri gönderir (giriş sonrası ve düzenli aralıkla). */
  async bekleyenleriGonder(): Promise<void> {
    if (!this.depo.durum.saglam || !this.oturum.bilgi().acik) return
    for (const h of this.depo.bekleyenHatalar()) {
      if (!(await this.gonder(h.govde))) return
      this.depo.hataSil(h.id)
    }
  }

  private async gonder(govde: string): Promise<boolean> {
    const g = JSON.parse(govde) as HataRaporu
    const istek = create(ErrorLogReportRequestSchema, {
      exceptionType: g.tur,
      message: g.mesaj,
      url: 'hizlipos/' + g.yer,
      module: MODUL,
      stackTrace: g.yigin,
      clientVersion: 'hizlipos ' + this.surum,
    })
    const y = await this.oturum.tekliCagir(YOL, toBinary(ErrorLogReportRequestSchema, istek), 5000)
    // null: oturum yok ya da ağ yok → bekler. Sunucu reddi ise tekrar denenmez.
    return y !== null
  }
}
