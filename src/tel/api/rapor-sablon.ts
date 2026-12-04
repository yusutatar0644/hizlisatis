import { rpcIstemci } from './connect'
import { timestampDate } from '@bufbuild/protobuf/wkt'
import { SablonServisi } from '../rpc/ticari/v1/tasarim/sablon_pb'
import type { TemplateReport as ReportTemplate, TemplateReportListItem } from '../rpc/ticari/v1/tasarim/sablon_pb'

/**
 * Rapor şablonu katmanı — TAMAMI Connect telinde (ticari.v1.YonetimServisi,
 * RaporSablon*). Serbest rapor türleri tenant'ın report_template tablosunda
 * saklanır; evrak/etiket şablonlarına bu yüzeyden erişilmez. Cari ekstre
 * şablonu (`partner-statement`) bantlı evrak tasarımıdır: `design` taşır,
 * `html` boştur (lib/api/evrak-sablon `partner_statement` türü bu katmanı
 * kullanır). HTML'li eski ekstre satırı yalnız okunur ve silinir; Core HTML
 * ile kaydı `template_html_retired` alan ihlaliyle reddeder.
 */

/** Ekstre şablon türü — report_template.report_type değeri. */
export const RAPOR_TIP_EKSTRE = 'partner-statement'

export interface RaporSablon {
  uid: string
  name: string
  reportType: string
  isDefault: boolean
  html: string
  /** Ekstre şablonunun tasarım JSON'u; HTML türünde ve eski HTML ekstre satırında boş. */
  design: string
  updatedAt: string
}

function raporGorunumu(t: ReportTemplate | TemplateReportListItem): RaporSablon {
  return {
    uid: t.uid,
    name: t.name,
    reportType: t.reportType,
    isDefault: t.isDefault,
    html: t.html,
    design: t.design,
    updatedAt: t.updatedAt ? timestampDate(t.updatedAt).toISOString() : '',
  }
}

export async function listRaporSablonlari(reportType: string): Promise<RaporSablon[]> {
  const yanit = await rpcIstemci(SablonServisi).raporListele({ reportType })
  return yanit.templates.map(raporGorunumu)
}

export interface RaporSablonInput {
  name: string
  reportType: string
  isDefault: boolean
  /** HTML rapor türlerinde zorunlu; ekstrede boş. */
  html: string
  /** Ekstre şablonunda zorunlu tasarım JSON'u; HTML türlerinde boş. */
  design: string
}

export async function createRaporSablon(input: RaporSablonInput): Promise<RaporSablon> {
  const yanit = await rpcIstemci(SablonServisi).raporOlustur({ input })
  if (!yanit.template) throw new Error('Rapor şablonu oluşturulamadı.')
  return raporGorunumu(yanit.template)
}

export async function updateRaporSablon(
  uid: string,
  input: RaporSablonInput,
): Promise<RaporSablon> {
  const yanit = await rpcIstemci(SablonServisi).raporGuncelle({ uid, input })
  if (!yanit.template) throw new Error('Rapor şablonu güncellenemedi.')
  return raporGorunumu(yanit.template)
}

export async function setDefaultRaporSablon(uid: string): Promise<void> {
  await rpcIstemci(SablonServisi).raporVarsayilanAta({ uid })
}

export async function deleteRaporSablon(uid: string): Promise<void> {
  await rpcIstemci(SablonServisi).raporSil({ uid })
}
