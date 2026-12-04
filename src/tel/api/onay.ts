import { rpcIstemci } from './connect'
import { OnayKoduServisi } from '../rpc/ticari/v1/yonetim/onay_kodu_pb'

/**
 * Kritik işlem onay kodu — ticari.v1.OnayServisi. Korumalı RPC
 * FailedPrecondition + ApprovalRequiredDetail dönünce connect.ts kancayı
 * çağırır (onay-kanca.ts); kanca bu iki uçla bilet üretir ve aynı çağrı bir
 * kez yinelenir. Bilet kullanıcı + işlem grubuna bağlıdır, kısa ömürlüdür.
 */

export { onayKancasiAyarla, type OnayDetayi } from './onay-kanca'

/** İşlem grubu etiketleri (kodlar sunucuyla birebir). */
export const ONAY_ISLEM_ETIKETI: Record<string, string> = {
  documentDelete: 'Belge silme',
  documentUpdate: 'Belge düzeltme',
  documentVoid: 'Belge iptali',
  cardDelete: 'Kart silme',
  vatRateChange: 'KDV oranı değişikliği',
  posLineVoid: 'Satır silme',
  posReceiptVoid: 'Fiş iptali',
}

/** Tek kullanımlık kodu gönderir (kaynak "otp"); maskeli hedef döner. */
export async function onayKoduGonder(purpose: string, reason = ''): Promise<string> {
  const y = await rpcIstemci(OnayKoduServisi).gonder({ purpose, recordUid: '', reason })
  return y.sentHint
}

/** Kodu doğrular; yanlış kod hata fırlatır. Gerekçe denetim defterine yazılır. */
export async function onayKoduDogrula(purpose: string, code: string, reason = ''): Promise<void> {
  await rpcIstemci(OnayKoduServisi).dogrula({ purpose, code, recordUid: '', reason })
}
