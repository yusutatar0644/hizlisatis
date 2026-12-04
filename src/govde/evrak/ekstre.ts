import { TransTypeCatalog, type TransType } from '@/govde/ortak/evrak-turu-sabitleri'
import type { EvrakSablonu } from '@/tel/api/evrak-sablon'
import { bakiyeBicimi, ekstreParaBicimi, trTarih, type EkstreVeri } from '@/govde/evrak/ekstre-render'
import { Para } from '@/govde/ortak/para'
import { EVRAK_TIPLERI, evrakTasarimCoz, varsayilanEvrakTasarim, type EvrakTasarim } from './tasarim'
import type { EvrakVerisi } from './render'

/**
 * CARİ EKSTRESİ BASIMI — ekstre şablonu bantlı evrak tasarımıdır (tür
 * `partner_statement`, lib/evrak/tasarim) ve evrak çizicileriyle basılır
 * (vektörel PDF lib/pdf/cizici, HTML önizleme lib/evrak/render). Bu modül
 * ekstre verisini tasarımın alan/kalem anahtarlarına çevirir ve basılacak
 * tasarımı seçer. Eski HTML ekstre şablonları (lib/ekstre-render
 * `ekstreRender`) yalnız Ekstre Tasarım'daki salt okunur önizlemede
 * kullanılır; basılmaz.
 */

const belgeAdi = EVRAK_TIPLERI.find((x) => x.tip === 'partner_statement')?.belgeAdi ?? 'CARİ HESAP EKSTRESİ'

/** Hareketin evrak türü adı (katalogda yoksa tür kodu). */
function evrakTuruAdi(transType: number): string {
  return TransTypeCatalog.getByIdSafe(transType as TransType)?.transTypeName ?? String(transType)
}

/**
 * Ekstre verisi → tasarımın alan ve kalem değerleri. Tutarlar ekstrenin para
 * biçimiyle (`ekstreParaBicimi`, `bakiyeBicimi` (B)/(A)) metne çevrilir;
 * yeniden hesaplanmaz. Devir sıfır değilse ilk satır devirdir. `basim`
 * düzenleme tarihidir (ISO).
 */
export function ekstreYerlesimVerisi(veri: EkstreVeri, basim: string): EvrakVerisi {
  const para = (n: Para) => `${ekstreParaBicimi(n, veri.minorUnits)} ${veri.currencyCode}`
  const bakiye = (n: Para) => bakiyeBicimi(n, veri.minorUnits, veri.currencyCode)
  const kalemler: Record<string, string>[] = []
  if (!veri.devir.sifirMi()) {
    kalemler.push({
      tarih: trTarih(veri.baslangic),
      evrakNo: '—',
      evrakTuru: 'Devir',
      aciklama: 'Devir (önceki dönem)',
      borc: '—',
      alacak: '—',
      bakiye: bakiye(veri.devir),
    })
  }
  for (const h of veri.hareketler) {
    kalemler.push({
      tarih: trTarih(h.issueDate),
      evrakNo: h.docNum,
      evrakTuru: evrakTuruAdi(h.transType),
      aciklama: h.description || h.partnerName || '—',
      borc: h.debit.sifirMi() ? '—' : para(h.debit),
      alacak: h.credit.sifirMi() ? '—' : para(h.credit),
      bakiye: bakiye(h.runningBalance),
    })
  }
  const c = veri.cari
  const alanlar: Record<string, string> = {
    firmaAdi: veri.firmaAdi,
    belgeAdi,
    hesapUnvan: c.unvan,
    hesapKod: c.kod,
    hesapUnvanKod: c.kod ? `${c.unvan} (${c.kod})` : c.unvan,
    hesapVkn: c.vergiNo ?? '',
    hesapVergiDairesi: c.vergiDairesi ?? '',
    hesapAdres: c.adres ?? '',
    hesapTel: c.telefon ?? '',
    hesapEposta: c.email ?? '',
    baslangicTarihi: trTarih(veri.baslangic),
    bitisTarihi: trTarih(veri.bitis),
    donem: `${trTarih(veri.baslangic)} – ${trTarih(veri.bitis)}`,
    duzenlemeTarihi: trTarih(basim),
    devirBakiyesi: bakiye(veri.devir),
    toplamBorc: para(veri.toplamBorc),
    toplamAlacak: para(veri.toplamAlacak),
    bakiye: bakiye(veri.kapanis),
    paraBirimi: veri.currencyCode,
  }
  const r = veri.localMatch
  if (r && veri.curCode !== 1) {
    const tl = (n: Para) => `${ekstreParaBicimi(n, 2)} TL`
    alanlar.yerelKapamaBaslik = 'Yerel kapama bilgisi (TL)'
    alanlar.yerelKapamaFark = `Seçili dönemdeki kapamaların kayıtlı TL farkı: ${tl(r.localDifference)}`
    alanlar.yerelKapamaAcik = `Tüm güncel açık kalemlerin kayıtlı TL karşılığı — Borç: ${tl(r.openLocalDebit)}; Alacak: ${tl(r.openLocalCredit)}; Bakiye: ${tl(r.openLocalBalance)}`
    alanlar.yerelKapamaNot = 'Bilgi amaçlıdır; değerleme hareketi değildir.'
  }
  return { alanlar, kalemler }
}

/** Önizleme penceresinin başlığı: "<Cari ünvanı> — Ekstre gg.aa.yyyy – gg.aa.yyyy". */
export function ekstreBasligi(unvan: string, baslangic: string, bitis: string): string {
  return `${unvan} — Ekstre ${trTarih(baslangic)} – ${trTarih(bitis)}`
}

/** Sistem şablonunun seçici değeri (firmanın kaydı değil). */
export const SISTEM_EKSTRE_SABLONU = 'default'

/** Basılabilir ekstre şablonları: eski HTML şablonları listeye girmez. */
export function basilabilirEkstreSablonlari(sablonlar: EvrakSablonu[]): EvrakSablonu[] {
  return sablonlar.filter((s) => !s.eskiHtml)
}

/**
 * Önizleme penceresinin ilk seçimi: firmanın varsayılanı bantlı tasarımsa o,
 * varsayılan eski HTML şablonsa ya da yoksa sistem şablonu.
 */
export function ekstreVarsayilanSecimi(sablonlar: EvrakSablonu[]): string {
  return basilabilirEkstreSablonlari(sablonlar).find((s) => s.isDefault)?.uid ?? SISTEM_EKSTRE_SABLONU
}

/**
 * Basılacak tasarım: seçilen bantlı şablon; sistem şablonu, bulunamayan ya da
 * eski HTML şablon seçimi varsayılan ekstre tasarımını basar (HTML basılmaz).
 * Tanınmayan sürümün tasarımı SablonSurumHatasi verir (basılmaz).
 */
export function ekstreBasimTasarimi(sablonlar: EvrakSablonu[], secim: string): EvrakTasarim {
  const s = basilabilirEkstreSablonlari(sablonlar).find((x) => x.uid === secim)
  return s ? evrakTasarimCoz('partner_statement', s.design) : varsayilanEvrakTasarim('partner_statement')
}

const p = Para.oku
const satir = (issueDate: string, docNum: string, description: string, transType: number, debit: string, credit: string, runningBalance: string) => ({
  documentRevision: 1n, movementUid: '', movementDate: '', manualMatchPending: false, sourceTransUid: '', transGroupUid: '',
  curCode: 1, movementRole: 1, localDebit: Para.SIFIR, localCredit: Para.SIFIR, openingBalance: p('1250'),
  issueDate, docNum, description, partnerName: '', debit: p(debit), credit: p(credit), runningBalance: p(runningBalance),
  transUid: '', transType, remainingAmount: Para.SIFIR, etiketler: [],
})

/** Tasarımcı önizlemesinin örnek ekstresi (devirli, üç hareket). */
export function ornekEkstreVerisi(): EkstreVeri {
  return {
    firmaAdi: 'Örnek Ticaret A.Ş.',
    cari: {
      uid: '',
      kod: 'MUS-001',
      unvan: 'Yıldız Market Ltd. Şti.',
      vergiNo: '1234567890',
      vergiDairesi: 'Kadıköy',
      adres: 'Atatürk Cad. No:45 Kadıköy/İstanbul',
      telefon: '0216 555 44 33',
      email: 'muhasebe@yildizmarket.example',
    },
    baslangic: '2026-07-01',
    bitis: '2026-07-24',
    devir: p('1250'),
    curCode: 1,
    currencyCode: 'TL',
    minorUnits: 2,
    toplamBorc: p('2400'),
    toplamAlacak: p('2000'),
    kapanis: p('1650'),
    hareketler: [
      satir('2026-07-05', 'FT-2026-0004', 'Satış Faturası', 1019, '1800', '0', '3050'),
      satir('2026-07-12', 'THS-2026-0002', 'Nakit Tahsilat', 1047, '0', '2000', '1050'),
      satir('2026-07-20', 'FT-2026-0011', 'Satış Faturası', 1019, '600', '0', '1650'),
    ],
  }
}
