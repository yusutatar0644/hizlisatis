// SEPET PANELİ — satış ekranının sağ yarısı: sabit sekmeler (Kasa 1, Kasa 2, İade), müşteri satırı (iade
// sepetinde Fiş Bul), sütunlu sepet tablosu ve seçili satırın işlemleri, toplam ve döviz seçimi, üç ödeme
// düğmesi (Nakit · Kredi Kartı · Müşteri Satış) ve fiş düğmeleri (Askı · İndirim · Yazdır · Temizle).
// Ayrıca başlıktaki fiyat listesi seçicisi buradadır. Resim yoktur (Y10).
import { KasaDugme, KasaSecim, Simge, sor, type KasaDegradesi } from '@/bilesen'
import { paraMetni } from '@/govde/ortak/bicim'
import { FIYAT_LISTESI_PANEL_SINIRI, IndirimKaynak, IndirimTip, SonlandirmaAsamasi, kapsamDisi, miktarGoster, type SepetKalemi } from '@/govde/satis'
import { t } from '@/metin'
import { asamaMetni, type SatisDenetcisi } from '../satis-denetcisi'

export interface SatirEylemleri {
  miktar: (k: SepetKalemi) => void
  personel: (k: SepetKalemi) => void
  indirim: (k: SepetKalemi) => void
  sil: (k: SepetKalemi) => void
  sec: (k: SepetKalemi) => void
}

export interface SepetPaneliEylemleri {
  satir: SatirEylemleri
  musteriDegistir: () => void
  fisBul: () => void
  nakit: () => void
  kart: () => void
  musteriSatis: () => void
  askiyaAl: () => void
  indirim: () => void
  yazdir: () => void
  temizle: () => void
}

const SAG = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const

function altBilgi(k: SepetKalemi): string {
  const parcalar = [k.barkod || k.kod]
  if (k.lotNo) parcalar.push(t('Satir.Lot', k.lotNo))
  if (k.skt) parcalar.push(t('Satir.Skt', k.skt))
  if (k.seriNolar.length > 0) parcalar.push(t('Satir.Seri', k.seriNolar.join(', ')))
  if (k.personelAd) parcalar.push(t('Satir.PersonelRozet', k.personelAd))
  return parcalar.filter((p) => p && p.length > 0).join(' · ')
}

function indirimMetni(k: SepetKalemi, para: (p: SepetKalemi['tutar']) => string): string | null {
  if (k.indirimTip === IndirimTip.Yok || !k.indirim.pozitifMi()) return null
  if (k.indirimKaynak === IndirimKaynak.FiyatListesi && k.indirimTip === IndirimTip.Yuzde) return t('Satir.ListeIskontosu', miktarGoster(k.indirimDeger), para(k.indirim))
  return t('Satir.IndirimTutar', para(k.indirim))
}

// ─────────── sekmeler ───────────

function Sekmeler({ d }: { d: SatisDenetcisi }) {
  const islem = d.kume.islem
  return (
    <div role="tablist" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderBottom: '1px solid var(--color-kasa-kenar)', flex: 'none' }}>
      {d.kume.sepetler.map((s, i) => {
        const etkin = i === d.kume.etkinSira
        const asama = islem && islem.sepet === s ? asamaMetni(islem.asama) : undefined
        const hata = islem !== null && islem.sepet === s && islem.asama === SonlandirmaAsamasi.Hata
        const renk = s.iade ? 'var(--color-kasa-amber-metin)' : etkin ? 'var(--color-kasa-mavi)' : 'var(--color-kasa-metin-ikincil)'
        return (
          <KasaDugme
            key={s.baslik}
            kip="acikYuzey"
            role="tab"
            aria-selected={etkin}
            data-sepet-sekmesi={s.baslik}
            onClick={() => d.sekmeSec(i)}
            style={{ height: 50, borderRadius: 0, gap: 8, borderBottom: `3px solid ${etkin ? (s.iade ? 'var(--color-kasa-eylem-amber)' : 'var(--color-kasa-mavi)') : 'transparent'}` }}
          >
            <span style={{ fontSize: 15, fontWeight: etkin ? 700 : 600, color: renk }}>{s.baslik}</span>
            {s.kalemler.length > 0 && (
              <span style={{ borderRadius: 9, padding: '0 7px', fontSize: 12, fontWeight: 700, color: renk, background: etkin ? 'var(--color-kasa-mavi-zemin-10)' : 'var(--color-kasa-yuzey-hafif)' }}>
                {s.kalemler.length.toLocaleString('tr-TR')}
              </span>
            )}
            {asama && (
              <span style={{ borderRadius: 9, padding: '1px 8px', fontSize: 11, fontWeight: 700, color: '#fff', background: hata ? 'var(--color-kasa-kirmizi)' : 'var(--color-kasa-eylem-amber)' }}>{asama}</span>
            )}
          </KasaDugme>
        )
      })}
    </div>
  )
}

// ─────────── sepet tablosu ───────────

const SUTUNLAR = 'minmax(0, 1fr) 88px 96px 110px'

function SepetTablosu({ d, eylemler }: { d: SatisDenetcisi; eylemler: SatirEylemleri }) {
  const kalemler = d.sepet.kalemler
  if (kalemler.length === 0) {
    return (
      <div data-sepet-bos="" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--color-kasa-metin-soluk)' }}>
        <Simge ad="BarcodeScan" boyut={40} />
        <span style={{ fontSize: 14 }}>{t('Satis.SepetBos')}</span>
      </div>
    )
  }
  const odak = d.odakKalem?.kimlik ?? null
  const baslik = { fontSize: 12, color: 'var(--color-kasa-metin-soluk)', fontWeight: 600 } as const
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'grid', gridTemplateColumns: SUTUNLAR, columnGap: 8, padding: '6px 16px', flex: 'none' }}>
        <span style={baslik}>{t('Satis.Sutun.Urun')}</span>
        <span style={{ ...baslik, textAlign: 'center' }}>{t('Satis.Sutun.Miktar')}</span>
        <span style={{ ...baslik, ...SAG }}>{t('Satis.Sutun.Fiyat')}</span>
        <span style={{ ...baslik, ...SAG }}>{t('Satis.Sutun.Tutar')}</span>
      </div>
      <div data-sepet-listesi="" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        {kalemler.map((k) => {
          const secili = k.kimlik === odak
          const indirim = indirimMetni(k, d.para)
          const alt = altBilgi(k)
          const renk = secili ? 'var(--color-kasa-mavi)' : 'var(--color-kasa-metin)'
          return (
            <div
              key={k.kimlik}
              data-sepet-satiri={k.kimlik}
              data-secili={secili}
              onClick={() => eylemler.sec(k)}
              style={{
                display: 'grid',
                gridTemplateColumns: SUTUNLAR,
                columnGap: 8,
                alignItems: 'center',
                padding: '9px 16px',
                borderTop: '1px dashed var(--color-kasa-kenar)',
                background: secili ? 'var(--color-kasa-mavi-zemin-10)' : undefined,
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div data-satir-ad="" style={{ fontSize: 15, fontWeight: 600, color: renk, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {k.ad}
                </div>
                {alt && <div style={{ fontSize: 11, color: 'var(--color-kasa-metin-soluk)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{alt}</div>}
                {indirim && <div style={{ fontSize: 12, fontWeight: 600, color: secili ? 'var(--color-kasa-mavi)' : 'var(--color-kasa-gul)' }}>{indirim}</div>}
              </div>
              <span data-satir-miktar="" style={{ fontSize: 15, textAlign: 'center', color: renk }}>
                {miktarGoster(k.miktar)}
                <span style={{ fontSize: 11, color: 'var(--color-kasa-metin-soluk)', marginLeft: 4 }}>{k.birim}</span>
              </span>
              <span style={{ fontSize: 15, color: renk, ...SAG }}>{d.para(k.fiyat)}</span>
              <span data-satir-tutar="" style={{ fontSize: 15, fontWeight: 700, color: renk, ...SAG }}>
                {d.para(k.tutar)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SatirIslemleri({ d, eylemler }: { d: SatisDenetcisi; eylemler: SatirEylemleri }) {
  const k = d.odakKalem
  if (!k || d.sepet.kalemler.length === 0) return null
  const dugme = (metin: string, f: (k: SepetKalemi) => void, veri: string, simge?: string, tehlike?: boolean) => (
    <KasaDugme
      kip="kenarli"
      data-satir-islem={veri}
      onClick={() => f(k)}
      title={metin}
      aria-label={metin}
      style={{ height: 38, padding: simge && !tehlike ? '0 12px' : '0 12px', borderRadius: 10, gap: 6, color: tehlike ? 'var(--color-kasa-kirmizi)' : undefined }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {simge && <Simge ad={simge} boyut={18} />}
        {!tehlike && <span style={{ fontSize: 14, fontWeight: 600 }}>{metin}</span>}
      </span>
    </KasaDugme>
  )
  return (
    <div data-satir-islemleri="" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '8px 16px', flex: 'none', borderTop: '1px dashed var(--color-kasa-kenar)' }}>
      {dugme(t('Satir.Miktar'), eylemler.miktar, 'miktar', 'Calculator')}
      {dugme(t('Satir.Indirim'), eylemler.indirim, 'indirim', 'Percent')}
      {dugme(t('Satir.Personel'), eylemler.personel, 'personel', 'AccountOutline')}
      {dugme(t('Satir.Sil.Ipucu'), eylemler.sil, 'sil', 'TrashCanOutline', true)}
    </div>
  )
}

// ─────────── toplam ve ödeme ───────────

function Toplam({ d, dovizAcik }: { d: SatisDenetcisi; dovizAcik: boolean }) {
  const s = d.sepet
  const indirim = s.toplamIndirim
  const kodlar = [...d.kurlar.kodlar, 'TL']
  return (
    <div data-toplam-bandi="" style={{ padding: '12px 16px 10px', borderTop: '1px solid var(--color-kasa-kenar)', background: 'var(--color-kasa-zemin)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--color-kasa-metin-ikincil)' }}>
        <span>{t('Ekran.AraToplamOzet', s.kalemler.length, miktarGoster(s.adetSayisi))}</span>
        <span style={SAG}>{d.para(s.brutToplam)}</span>
      </div>
      {indirim.pozitifMi() && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--color-kasa-panel-hareket)' }}>
          <span>
            {t('Ekran.Indirim')}
            {s.promosyon?.ad ? ` (${s.promosyon.ad})` : ''}
          </span>
          <span style={SAG}>−{d.para(indirim)}</span>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 4 }}>
        <div style={{ display: 'flex', gap: 4 }}>
          {dovizAcik &&
            kodlar.map((kod) => {
              const kur = d.kurlar.gosterim.find((k) => k.kod === kod)
              const etkin = kod === d.etkinDoviz
              return (
                <KasaDugme
                  key={kod}
                  kip="acikYuzey"
                  data-doviz={kod}
                  title={kur ? t('Doviz.KurIpucu', kur.kod, paraMetni(kur.kur, 4)) : undefined}
                  onClick={() => d.dovizSec(kod)}
                  style={{
                    height: 30,
                    minWidth: 46,
                    padding: '0 8px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    border: `1px solid ${etkin ? 'var(--color-kasa-kenar-koyu)' : 'transparent'}`,
                    background: etkin ? 'var(--color-kasa-kart)' : undefined,
                    color: etkin ? 'var(--color-kasa-metin)' : 'var(--color-kasa-metin-soluk)',
                  }}
                >
                  {kod}
                </KasaDugme>
              )
            })}
        </div>
        <div data-satis-toplam="" style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1, color: 'var(--color-kasa-metin)', lineHeight: 1.05, ...SAG }}>
          {d.para(s.toplam)}
        </div>
      </div>
    </div>
  )
}

function OdemeDugmesi({ simge, metin, kisayol, zemin, kapali, tikla, veri }: { simge: string; metin: string; kisayol: string; zemin: KasaDegradesi; kapali: boolean; tikla: () => void; veri: string }) {
  return (
    <KasaDugme kip="eylem" golge="sm" zemin={zemin} disabled={kapali} onClick={tikla} aria-label={metin} data-eylem={veri} style={{ height: 84, flexDirection: 'column', gap: 3, color: '#fff', minWidth: 0 }}>
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: '100%', minWidth: 0 }}>
        <Simge ad={simge} boyut={24} />
        <span style={{ fontSize: 16, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>{metin}</span>
        <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.85 }}>{kisayol}</span>
      </span>
    </KasaDugme>
  )
}

function FisDugmesi({ simge, metin, ipucu, tikla, veri, kapali, tehlike }: { simge: string; metin: string; ipucu: string; tikla: () => void; veri: string; kapali?: boolean; tehlike?: boolean }) {
  return (
    <KasaDugme
      kip="kenarli"
      disabled={kapali}
      onClick={tikla}
      title={ipucu}
      aria-label={ipucu}
      data-eylem={veri}
      style={{ height: 44, gap: 8, borderRadius: 10, color: tehlike ? 'var(--color-kasa-kirmizi)' : undefined, borderColor: tehlike ? 'var(--color-kasa-tehlike-acik)' : undefined }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Simge ad={simge} boyut={18} />
        <span style={{ fontSize: 14, fontWeight: 600 }}>{metin}</span>
      </span>
    </KasaDugme>
  )
}

// ─────────── panel ───────────

export function SepetPaneli({ d, dovizAcik, sonlandirmaKapali, eylemler }: { d: SatisDenetcisi; dovizAcik: boolean; sonlandirmaKapali: boolean; eylemler: SepetPaneliEylemleri }) {
  const s = d.sepet
  return (
    <div data-sepet-paneli="" style={{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, background: 'var(--color-kasa-kart)', borderLeft: '1px solid var(--color-kasa-kenar)' }}>
      <Sekmeler d={d} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', flex: 'none', color: 'var(--color-kasa-metin-ikincil)' }}>
        <Simge ad="AccountOutline" boyut={18} />
        <span data-sepet-musterisi="" style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: s.musteri ? 'var(--color-kasa-metin)' : undefined }}>
          {s.musteri?.ad ?? t('Ekran.Perakende')}
        </span>
        <span style={{ flex: 1 }} />
        {s.iade && (
          <KasaDugme zemin="amber" onClick={eylemler.fisBul} data-fis-bul-dugme="" style={{ height: 32, borderRadius: 16, padding: '0 12px', color: '#fff' }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>{t('Satis.FisBul')}</span>
          </KasaDugme>
        )}
        <KasaDugme kip="acikYuzey" onClick={eylemler.musteriDegistir} data-musteri-degistir="" style={{ height: 32, padding: '0 8px', borderRadius: 8, color: 'var(--color-kasa-mavi)' }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{t('Ekran.Degistir')}</span>
        </KasaDugme>
      </div>
      <SepetTablosu d={d} eylemler={eylemler.satir} />
      <SatirIslemleri d={d} eylemler={eylemler.satir} />
      <Toplam d={d} dovizAcik={dovizAcik} />
      <div style={{ padding: '0 16px 16px', background: 'var(--color-kasa-zemin)', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div data-eylem-seridi="" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          <OdemeDugmesi simge="Cash" metin={t('Satis.Nakit')} kisayol="F5" zemin="yesil" kapali={sonlandirmaKapali} tikla={eylemler.nakit} veri="nakit" />
          <OdemeDugmesi simge="CreditCardOutline" metin={t('Satis.KrediKarti')} kisayol="F6" zemin="maviKoyu" kapali={sonlandirmaKapali} tikla={eylemler.kart} veri="kart" />
          <OdemeDugmesi simge="AccountOutline" metin={t('Ekran.MusteriSatis')} kisayol="F7" zemin="mor" kapali={sonlandirmaKapali} tikla={eylemler.musteriSatis} veri="musteri" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          <FisDugmesi simge="Pause" metin={t('Ekran.Aski')} ipucu={t('Cmd.Satis.AskiyaAl') + ' (F9)'} kapali={sonlandirmaKapali} tikla={eylemler.askiyaAl} veri="aski" />
          <FisDugmesi simge="Percent" metin={t('Ekran.Indirim')} ipucu={t('Cmd.Satis.Indirim') + ' (F3)'} tikla={eylemler.indirim} veri="indirim" />
          <FisDugmesi simge="PrinterOutline" metin={t('Ekran.Yazdir')} ipucu={t('Cmd.Satis.Yazdir') + ' (F12)'} tikla={eylemler.yazdir} veri="yazdir" />
          <FisDugmesi simge="Close" metin={t('Ekran.Temizle')} ipucu={t('Cmd.Satis.Temizle')} tikla={eylemler.temizle} veri="temizle" tehlike />
        </div>
      </div>
    </div>
  )
}

// ─────────── fiyat listesi seçicisi ───────────

/** Başlıktaki fiyat listesi seçimi; liste yoksa ve sepet standart kipteyse çizilmez. Özet ipucundadır. */
export function FiyatListesiSecici({ denetci, ayarAc }: { denetci: SatisDenetcisi; ayarAc: () => void }) {
  const sepet = denetci.sepet
  const secenekler = denetci.fiyatListeleri
  const listeler = secenekler.secebilirMi ? secenekler.listeler.slice(0, FIYAT_LISTESI_PANEL_SINIRI) : []
  if (listeler.length === 0 && sepet.standartKip) return null
  const dugmeler = [{ uid: '', ad: t('FiyatListesi.Standart') }, ...listeler.map((l) => ({ uid: l.uid, ad: l.ad }))]
  if (sepet.fiyatListesiUid && dugmeler.every((x) => x.uid !== sepet.fiyatListesiUid)) dugmeler.push({ uid: sepet.fiyatListesiUid, ad: sepet.fiyatListesiAdi ?? '' })
  const mesgul = denetci.fiyatlayici.mesgulSepet === sepet
  let ozet: string
  if (sepet.standartKip) ozet = t('FiyatListesi.OzetStandart')
  else {
    const { listeden, temelden } = sepet.fiyatKaynakSayilari()
    ozet = t('FiyatListesi.Ozet', sepet.fiyatListesiAdi ?? '', listeden, temelden)
    const disarida = sepet.kalemler.filter((k) => kapsamDisi(k.satir())).length
    if (disarida > 0) ozet += t('FiyatListesi.OzetKapsamDisi', disarida)
  }
  const onay = (eski: string, yeni: string, listeden: number, temelden: number) =>
    sor(t('FiyatListesi.OnayBaslik'), t('FiyatListesi.OnaySoru', eski, yeni, listeden, temelden), 'bilgi')
  return (
    <div data-fiyat-paneli="" title={ozet} style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none' }}>
      <div style={{ height: 40, borderRadius: 10, paddingLeft: 10, border: '1px solid var(--color-kasa-kenar)', background: 'var(--color-kasa-kart)', display: 'flex', alignItems: 'center', maxWidth: 220 }}>
        <KasaSecim
          olcu="palet"
          secenekler={dugmeler.map((x) => ({ deger: x.uid, etiket: mesgul && denetci.hesaplananListe === x.uid ? t('FiyatListesi.Hesaplaniyor') : x.ad, metin: x.ad }))}
          deger={sepet.fiyatListesiUid ?? ''}
          disabled={mesgul || sepet.fiyatKilitli || sepet.iade}
          degisti={(uid) => void denetci.fiyatListesiSec(uid, dugmeler.find((x) => x.uid === uid)?.ad ?? '', onay)}
          style={{ maxWidth: 190 }}
        />
      </div>
      {listeler.length > 0 && (
        <KasaDugme kip="acikYuzey" onClick={ayarAc} title={t('FiyatListesiAyari.Baslik')} aria-label={t('FiyatListesiAyari.Baslik')} style={{ width: 36, height: 36, borderRadius: 8 }}>
          <Simge ad="Tune" boyut={18} />
        </KasaDugme>
      )}
    </div>
  )
}
