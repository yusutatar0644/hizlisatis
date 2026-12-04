// Liste penceresi (Hızlı Satış `ListePenceresi`): ana pencereyi kaplayan arka ofis listesi. Hızlı Satış'ta
// 1200×760 ayrı penceredir; HizliPOS'ta programın tam genişlik ve yüksekliğindedir (Y10).
//
// - BAŞLIK ŞERİDİ (20,12 dolgu, alt çizgi Divider): 36×36 köşe 8 AccentSubtle rozette 18'lik Accent
//   simge; başlık 16 yarı kalın, altında 12'lik ikincil alt başlık ("metin · N kayıt"); sağda
//   eylemler (8 aralık) ve tek kapatma düğmesi (36'lık yuvarlak, renkli zemin). Pencerenin ayrıca
//   başlık çubuğu yoktur: başlık ve kapatma bu şerittedir.
// - ARAÇ ÇUBUĞU (16,12 dolgu, alt çizgi): verilirse.
// - BANT (12,12,12,0), İÇERİK (12 boşluk), üstte meşgul örtüsü.
// Gri alt şerit (kabul/vazgeç) yoktur: liste bir form değildir, kapatılır. Meşgulken kapanmaz.
import { Diyalog, MesgulKatmani, Simge, YuvarlakKapatDugmesi, type SimgeAdi } from '@/bilesen'
import { t } from '@/metin'
import type { ReactNode } from 'react'
import type { ArkaOfisIsi } from './is-durumu'
import { MesajBandi } from './MesajBandi'

export interface ListePenceresiOzellikleri {
  /** Pencere başlığı (başlık çubuğu ve şeridin başlığı). */
  baslik: string
  /** Şeridin başlık metni pencere başlığından farklıysa. */
  baslikMetni?: string
  simge: SimgeAdi | (string & {})
  /** Alt başlık metni; `kayitSayisi` verilirse "· N kayıt" eklenir. */
  altBaslik?: string
  kayitSayisi?: number | null
  /** Başlık şeridinin solunu değiştiren içerik (liste içinde açılan detayın başlığı). */
  ozelBaslik?: ReactNode
  /** Başlığın sağındaki eylemler (Yeni…). */
  eylemler?: ReactNode
  aracCubugu?: ReactNode
  kapat: () => void
  is: ArkaOfisIsi
  mesgulIletisi?: string
  /** Ana pencereyi kaplar (varsayılan): çekmeceden açılan liste sayfası programın tam ölçüsündedir.
   *  `false` verilirse `genislik`×`yukseklik` ortalanmış penceredir. */
  kapla?: boolean
  /** Pencere ölçüsü (ListePenceresi.cs varsayılanı 1200×760; pencere kendi ölçüsünü verir). */
  genislik?: number
  yukseklik?: number
  children: ReactNode
}

/** "Ürün kartları · 12 kayıt" — web ile aynı. */
export function altBaslikMetni(metin: string, kayitSayisi: number | null | undefined): string {
  if (kayitSayisi == null) return metin
  return metin.length > 0 ? t('ListePenceresi.AltBaslikSayili', metin, kayitSayisi) : t('ListePenceresi.KayitSayisi', kayitSayisi)
}

export function ListePenceresi({
  baslik,
  baslikMetni,
  simge,
  altBaslik = '',
  kayitSayisi,
  ozelBaslik,
  eylemler,
  aracCubugu,
  kapat,
  is,
  mesgulIletisi,
  kapla = true,
  genislik = 1200,
  yukseklik = 760,
  children,
}: ListePenceresiOzellikleri) {
  const guvenliKapat = () => {
    if (!is.mesgul) kapat()
  }
  const alt = altBaslikMetni(altBaslik, kayitSayisi)
  return (
    <Diyalog acik cerceve="pencere" olcu={kapla ? 'kapla' : 'sabit'} genislik={genislik} yukseklik={yukseklik} baslik={baslik} dugmeler={{}} altSerit={false} baslikSeridi={false} vazgec={guvenliKapat} dolgu="0" kaydir={false}>
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0, background: 'var(--tb-surface)' }}>
        <div
          style={{
            flex: 'none',
            padding: '12px 20px',
            borderBottom: '1px solid var(--tb-divider)',
            display: 'grid',
            gridTemplateColumns: '1fr auto',
            alignItems: 'center',
          }}
        >
          <div style={{ minWidth: 0 }}>
            {ozelBaslik ?? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--tb-accent-subtle)', display: 'grid', placeItems: 'center', flex: 'none' }}>
                  <Simge ad={simge} boyut={18} style={{ color: 'var(--tb-accent)' }} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{baslikMetni ?? baslik}</div>
                  <div data-alt-baslik="" style={{ fontSize: 12, color: 'var(--tb-text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {alt}
                  </div>
                </div>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {eylemler && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{eylemler}</div>}
            <YuvarlakKapatDugmesi etiket={t('tb.Common.Close')} kapat={guvenliKapat} />
          </div>
        </div>
        {aracCubugu && <div style={{ flex: 'none', padding: '12px 16px', borderBottom: '1px solid var(--tb-divider)' }}>{aracCubugu}</div>}
        <MesajBandi bant={is.bant} kapat={is.bantKapat} style={{ margin: '12px 12px 0' }} />
        <div style={{ flex: '1 1 auto', minHeight: 0, margin: 12, display: 'flex', flexDirection: 'column' }}>{children}</div>
        <MesgulKatmani gorunur={is.mesgul} ileti={mesgulIletisi} />
      </div>
    </Diyalog>
  )
}

/** Simgeli düğme (web: simge + metin), başlık eylemleri ve araç çubukları için. */
export function SimgeliDugme({
  simge,
  metin,
  tik,
  tur,
  disabled,
  title,
}: {
  simge: SimgeAdi | (string & {})
  metin: string
  tik: () => void
  tur?: 'vurgu' | 'sade' | 'tehlike'
  disabled?: boolean
  title?: string
}) {
  return (
    <button type="button" className="tb-dugme" data-tur={tur} disabled={disabled} title={title} onClick={tik} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Simge ad={simge} boyut={16} />
      <span>{metin}</span>
    </button>
  )
}
