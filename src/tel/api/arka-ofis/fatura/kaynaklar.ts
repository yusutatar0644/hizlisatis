// Belge formunun sunucu kaynakları — gövde `BelgeKaynagi` sözleşmesinin Connect uygulaması (Hızlı Satış
// `FaturaKaynaklari`/`EvrakKaynaklari` karşılığı). Kataloglar TanStack Query önbelleğinden (`fetchQuery`,
// G33) iner; yerel anlık görüntü yoktur (Y1). Tel tipleri burada görünüm modeline çevrilir (G34).
import type { QueryClient } from '@tanstack/react-query'
import { Para } from '@/govde/ortak/para'
import type {
  BelgeKaynagi, BelgeCarisi, CozulenUrun, DovizBirimi, DovizKatalogu, FirmaKuru, OdemeHesabi, OdemeKosulu, SatirFiyatCozumu,
} from '@/govde/arka-ofis/fatura/belge-modeli'
import type { BirimSecenegi } from '@/govde/arka-ofis/fatura/belge-tipleri'
import { rpcIstemci, ErisilemezHatasi } from '@/tel/api/connect'
import { AgHatasi } from '@/tel/api/istemci'
import { dovizAdFromKod, dovizKodFromAd, listDovizBirimleri, listDovizKurlari } from '@/tel/api/doviz'
import { evrakCarisiGetir, faturaGuncelleDogrula, faturaOlusturDogrula, invoiceClient } from '@/tel/api/fatura'
import { makbuzTuruMu } from '@/tel/api/evrak-servisleri'
import { listKasalar } from '@/tel/api/kasa'
import { listBankalar } from '@/tel/api/banka'
import { listPersoneller } from '@/tel/api/personel'
import { belgeFiyatiCoz } from '@/tel/api/fiyat-coz'
import { listUrunAraSayfali, urunBarkodlaBul, type UrunItem } from '@/tel/api/urun'
import { OdemeKosuluServisi } from '@/tel/rpc/ticari/v1/satispolitikalari/odeme_kosulu_pb'
import { BirimServisi } from '@/tel/rpc/ticari/v1/urun/birim_pb'
import { VergiServisi } from '@/tel/rpc/ticari/v1/tanim/vergi_pb'
import { KdvIstisnaKoduServisi } from '@/tel/rpc/ticari/v1/tanim/kdv_istisna_kodu_pb'
import { qk } from './qk'

const BAYAT = 60_000

/** Kod adı ↔ curCode (TRY → TL). */
export const dovizKatalogu: DovizKatalogu = {
  ad: kod => {
    const a = dovizAdFromKod(kod)
    return a === 'TRY' ? 'TL' : a
  },
  kod: ad => dovizKodFromAd(ad === 'TRY' ? 'TL' : ad),
}

/** Yanıtı kaybolan yazma belirsizdir (gerçek ağ hatası); sunucunun açık "hizmet veremiyorum"u değildir. */
export function belirsizMi(e: unknown): boolean {
  return e instanceof AgHatasi && !(e instanceof ErisilemezHatasi)
}

function urunuCoz(u: UrunItem, birim?: string, carpan?: string): CozulenUrun {
  const c = Number(carpan)
  return {
    uid: u.uid, ad: u.name, urunKodu: u.code, marka: u.brandName ?? '', model: u.modelName ?? '', ureticiKodu: u.mfrCode ?? '',
    barkod: u.barkod ?? '', birim: birim || u.unit, carpan: Number.isFinite(c) && c > 0 ? c : 1, tabanBirim: u.unit,
    kdv: Number.isFinite(u.vatRate) ? u.vatRate : null, kartTipi: u.cardType, aktif: u.status,
    takipYontemi: u.trackMethod ?? null,
  }
}

async function koddanBul(alan: 'urunKodu' | 'ureticiKodu', deger: string): Promise<CozulenUrun | null> {
  const { satirlar } = await listUrunAraSayfali({ arama: deger, sayfa: 1, sayfaBoyu: 50 })
  const a = deger.toLocaleUpperCase('tr-TR')
  const u = satirlar.find(x => (alan === 'urunKodu' ? x.code : x.mfrCode ?? '').toLocaleUpperCase('tr-TR') === a)
  return u ? urunuCoz(u) : null
}

/** Belge formunun kaynağı. `tur` makbuz ailesinin (1044/1045) okuma servisini seçer. */
export function belgeKaynagi(qc: QueryClient, tur: number): BelgeKaynagi {
  return {
    odemeKosullari: () => qc.fetchQuery({
      queryKey: qk.odemeKosullari(), staleTime: BAYAT,
      queryFn: async (): Promise<OdemeKosulu[]> => {
        const y = await rpcIstemci(OdemeKosuluServisi).listele({})
        return y.terms.map(k => ({ uid: k.uid, ad: k.name, vadeGunu: k.dueDays, sira: k.sortOrder, varsayilan: k.isDefault, aktif: k.status }))
      },
    }),
    dovizBirimleri: () => qc.fetchQuery({
      queryKey: qk.dovizler(), staleTime: BAYAT,
      queryFn: async (): Promise<DovizBirimi[]> => (await listDovizBirimleri()).map(d => ({ kod: d.id, ad: d.code, secili: d.isSelected })),
    }),
    dovizKurlari: () => qc.fetchQuery({
      queryKey: qk.dovizKurlari(), staleTime: BAYAT,
      queryFn: async (): Promise<FirmaKuru[]> => (await listDovizKurlari()).map(k => ({
        kod: k.curCode,
        alis: Para.oku(k.alisMetni || String(k.alis)),
        satis: Para.oku(k.satisMetni || String(k.satis)),
      })),
    }),
    odemeHesaplari: () => qc.fetchQuery({
      queryKey: qk.hesaplar(), staleTime: BAYAT,
      queryFn: async (): Promise<OdemeHesabi[]> => {
        const [kasalar, bankalar] = await Promise.all([listKasalar(), listBankalar()])
        return [
          ...kasalar.filter(k => k.durumu).map(k => ({ uid: k.uid, ad: k.kasaAdi, tip: 'kasa' as const })),
          ...bankalar.filter(b => b.durumu).map(b => ({ uid: b.uid, ad: b.hesapAdi, tip: 'banka' as const })),
        ]
      },
    }),
    cariGetir: async (uid): Promise<BelgeCarisi | null> => {
      const p = await evrakCarisiGetir(uid)
      if (!p) return null
      return {
        uid: p.uid, ad: p.name, vergiNo: p.taxNumber ?? '', vergiDairesi: p.taxOffice ?? '', adres: p.address ?? '',
        ilce: p.district ?? '', sehir: p.city ?? '', postaKodu: p.postalCode ?? '', ulke: p.country ?? '', gsm: p.gsm ?? '',
        eposta: p.email ?? '', odemeKosuluUid: p.paymentTermUid ?? '', sorumluPersonelUid: p.responsiblePersonnelUid ?? '',
      }
    },
    // Açılışta tür bilinmeyebilir (POS evrakı listesi yalnız uid verir): önce türün servisi, bulunamazsa öteki aile.
    belgeGetir: async uid => {
      const makbuz = makbuzTuruMu(tur)
      const b = (await invoiceClient.getInvoice({ uid, makbuz })).item
      return b ?? (await invoiceClient.getInvoice({ uid, makbuz: !makbuz })).item ?? null
    },
    hesapla: g => invoiceClient.hesapla(g),
    kaydet: async (g, uid) => {
      const f = uid ? await faturaGuncelleDogrula(uid, g) : await faturaOlusturDogrula(g)
      return { uid: f.uid, belgeNo: f.docNum }
    },
    belirsizMi,
    urunCoz: async (alan, deger) => {
      if (alan !== 'barkod') return koddanBul(alan, deger)
      const b = await urunBarkodlaBul(deger)
      return b ? urunuCoz(b.urun, b.birim, b.carpan) : null
    },
    fiyatCoz: async (urunler, baglam): Promise<SatirFiyatCozumu[]> => {
      const y = await belgeFiyatiCoz(
        urunler.map(u => ({ productUid: u.uid, miktar: u.miktar })),
        { partnerUid: baglam.partnerUid || undefined, paymentTermUid: baglam.paymentTermUid || undefined, date: baglam.date || undefined },
        { kdvDahil: baglam.kdvDahil, curCode: baglam.curCode },
      )
      return y.map(r => (r.hata
        ? { fiyat: null, para: 'TL', listeIskontosu: null }
        : {
          fiyat: baglam.kdvDahil ? r.fiyatDahil : r.fiyatHaric,
          para: baglam.curCode === 0 ? dovizKatalogu.ad(r.kartCurCode || 1) : 'TL',
          listeIskontosu: r.listeIskontosu,
        }))
    },
    urunBirimleri: uid => qc.fetchQuery({
      queryKey: qk.birimler(uid), staleTime: BAYAT,
      queryFn: async (): Promise<BirimSecenegi[]> => {
        const y = await rpcIstemci(BirimServisi).listele({ productUid: uid })
        return y.items.map(b => ({ birim: b.unit, carpan: Number(b.multiply) || 1, barkod: b.barcode }))
      },
    }),
    cariOdemeKosuluAta: async (cariUid, kosulUid) => {
      await rpcIstemci(OdemeKosuluServisi).cariGuncelle({ partnerUid: cariUid, paymentTermUid: kosulUid })
    },
  }
}

// ── formun seçim listeleri ──────────────────────────────────────────────────────────────────────

export interface VergiTanimi {
  kod: string
  ad: string
  oran: boolean
  tutar: boolean
  birimTutar: boolean
}

export interface TevkifatTanimi {
  kod: string
  ad: string
  /** Pay (onda). */
  pay: number
}

export interface VergiKatalogu {
  vergiler: VergiTanimi[]
  tevkifatlar: TevkifatTanimi[]
}

export async function vergiKatalogu(): Promise<VergiKatalogu> {
  const y = await rpcIstemci(VergiServisi).listele({})
  return {
    vergiler: y.taxes.filter(v => v.selectable).map(v => ({ kod: v.code, ad: v.name, oran: v.rateEntry, tutar: v.amountEntry, birimTutar: v.perUnitEntry })),
    tevkifatlar: y.withholdings.map(w => ({ kod: w.code, ad: w.name, pay: w.numerator })),
  }
}

export interface IstisnaKodu {
  kod: string
  ad: string
}

export async function istisnaKodlari(): Promise<IstisnaKodu[]> {
  const y = await rpcIstemci(KdvIstisnaKoduServisi).listele({})
  return y.codes.filter(c => c.newDocument).map(c => ({ kod: c.code, ad: c.name }))
}

export interface PersonelSecenegi {
  uid: string
  ad: string
}

export async function personelSecenekleri(): Promise<PersonelSecenegi[]> {
  return (await listPersoneller()).filter(p => p.durumu).map(p => ({ uid: p.uid, ad: p.adSoyad }))
}

/** Ürün Ara penceresinin satırı (görünüm modeli). */
export interface UrunAramaSatiri {
  uid: string
  ad: string
  kod: string
  barkod: string
  birim: string
  satisFiyati: Para
  urun: CozulenUrun
}

export async function urunAra(arama: string): Promise<UrunAramaSatiri[]> {
  const { satirlar } = await listUrunAraSayfali({ arama, durum: 0, sayfa: 1, sayfaBoyu: 200 })
  return satirlar.filter(u => u.cardType !== 3).map(u => ({
    uid: u.uid, ad: u.name, kod: u.code, barkod: u.barkod ?? '', birim: u.unit, satisFiyati: u.satisFiyat, urun: urunuCoz(u),
  }))
}
