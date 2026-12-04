/**
 * Onay kodu KANCASI — tel katmanıyla head arasındaki köprü.
 *
 * Sunucu korumalı bir işlemi (belge silme/düzeltme/iptal, kart silme) geçerli
 * onay bileti olmadan çağırınca FailedPrecondition + ApprovalRequiredDetail
 * döner. Connect istemci sarmalayıcısı (connect.ts) bu detayı TÜRÜNDEN tanır
 * (anayasa G35: mesaj koklanmaz), head'in kaydettiği kancayı çağırır — kanca
 * kullanıcıdan kodu alıp doğrular ve true dönerse AYNI çağrı bir kez yinelenir.
 *
 * Bu dosya BİLİNÇLİ olarak küçüktür ve onay.ts'ten ayrıdır: connect.ts buraya
 * bağımlıdır, onay.ts connect.ts'e — döngü olmasın. Kanca kaydı yapılmamışsa
 * (mobil/POS henüz diyalog kurmadıysa) akış eski davranışa düşer: hata aynen
 * fırlar, sunucunun Türkçe mesajı kullanıcıya görünür.
 */
import { Code, ConnectError } from '@connectrpc/connect'

import { ApprovalCodeRequiredDetailSchema } from '../rpc/ticari/v1/yonetim/onay_kodu_pb'

/** Sunucunun "onay kodu gerekli" detayı — head diyaloğu bununla açılır. */
export interface OnayDetayi {
  /** documentDelete | documentUpdate | documentVoid | cardDelete | vatRateChange */
  purpose: string
  /** "fixed" sabit kod · "otp" kod gönderilir */
  channel: 'fixed' | 'otp' | string
}

/**
 * Kanca: kullanıcıdan kodu alır, OnayServisi.Dogrula ile bilet üretir ve
 * true döner; vazgeçilirse false. Kanca kendi hatalarını kendi içinde
 * gösterir (diyalogda); buraya hata fırlatmamalıdır.
 */
export type OnayKancasi = (detay: OnayDetayi) => Promise<boolean>

let kanca: OnayKancasi | null = null

/** Head açılışta kaydeder (OnayKoduSaglayici); null ile kaldırılır. */
export function onayKancasiAyarla(k: OnayKancasi | null): void {
  kanca = k
}

export function onayKancasi(): OnayKancasi | null {
  return kanca
}

/** ConnectError onay detayı taşıyorsa detayı döner; değilse null. */
export function onayDetayi(e: unknown): OnayDetayi | null {
  if (!(e instanceof ConnectError) || e.code !== Code.FailedPrecondition) return null
  const detaylar = e.findDetails(ApprovalCodeRequiredDetailSchema)
  const d = detaylar[0]
  if (!d) return null
  return { purpose: d.purpose, channel: d.channel }
}
