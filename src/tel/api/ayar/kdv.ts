// KDV departmanları — tanim.KdvDepartmaniServisi. Web Ticari `lib/api/kdv.ts` kopyasıdır
// (ÖKC eşleme uçları kapsam dışıdır, Y10). Oran değişikliği ve silme korumalıysa sunucu onay kodu
// ister; onay kancası (`onay-kanca`) AYNI çağrıyı bir kez yineler.
import { rpcIstemci } from '../connect'
import { KdvDepartmaniServisi, type VatDepartment, type VatDepartmentListItem } from '../../rpc/ticari/v1/tanim/kdv_departmani_pb'
import { kdvGirdisi, type KdvDepartmanSatiri } from '@/govde/ayar/kdv-departmani'

export const kdvQk = {
  kok: ['ayar', 'kdv'] as const,
  liste: () => [...kdvQk.kok, 'liste'] as const,
}

function satir(v: VatDepartment | VatDepartmentListItem): KdvDepartmanSatiri {
  return { uid: v.uid, ad: v.vatName, kod: v.vatCode ?? '', oran: v.vatRate, ilkOran: v.vatRate, kullanim: Number(v.usageCount) }
}

export async function kdvListele(): Promise<KdvDepartmanSatiri[]> {
  const yanit = await rpcIstemci(KdvDepartmaniServisi).listele({})
  return yanit.departments.map(satir)
}

/** uid boş = ekle, dolu = güncelle; sunucunun kaydettiği departmanı döner. */
export async function kdvKaydet(d: KdvDepartmanSatiri): Promise<KdvDepartmanSatiri> {
  const g = kdvGirdisi(d)
  const istek = { vatName: g.vatName, vatCode: g.vatCode, vatRate: g.vatRate }
  const yanit = g.uid ? await rpcIstemci(KdvDepartmaniServisi).guncelle({ uid: g.uid, ...istek }) : await rpcIstemci(KdvDepartmaniServisi).olustur(istek)
  if (!yanit.department) throw new Error('KDV departmanı kaydedilemedi.')
  return satir(yanit.department)
}

/** Siler. Departmanı kullanan kartlar departmansız kalır; korumalıysa onay kodu ister. */
export async function kdvSil(uid: string): Promise<void> {
  await rpcIstemci(KdvDepartmaniServisi).sil({ uid })
}
