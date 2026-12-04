// Oturum sağlayıcısı (G55, G67): giriş sonrası `OturumServisi/Getir` (Ben) ile kullanıcı ve hak
// bağlamını okur, `OturumDurumu`'nu kurar ve ekranlara `useOturum()` ile verir. Ben düzenli
// aralıkla, pencere odağa/görünüre gelince ve ana süreç oturumu yenileyince yeniden sorulur.
// Sunucunun reddi (oturum düştü, erişim kısıtı) girişe döndürür; ağ hatası son bilinen bağlamı
// korur (kapı her istekte sunucudadır). Oturum sırasında e-posta kapısı (G70) gelirse tek bir
// e-posta penceresi açılır; kilitli adımdan oturum kapatılarak çıkılır.
import { onayKancasiAyarla } from '@/tel/api/onay-kanca'
import { onayKoduKancasi } from '@/kabuk/ayarlar/onay/onay-kodu-istemi'
import { MesgulKatmani } from '@/bilesen'
import { kullaniciAyniMi, hakAyniMi } from '@/govde/oturum/baglam'
import type { EpostaAdimi } from '@/govde/oturum/eposta'
import { EPOSTA_NEDEN } from '@/govde/oturum/eposta'
import { hataSinifi, sunucuMesaji } from '@/govde/oturum/hata-sinifi'
import { oturumIzle } from '@/govde/oturum/izleyici'
import { firmaModuluAcik } from '@/govde/yetki/firma-modulu'
import { yetenekAcik } from '@/govde/yetki/yetenek-politikasi'
import { gerekceGerekli, yetkili } from '@/govde/yetki/yetki'
import { EpostaDogrulamaPenceresi } from '@/kabuk/giris/EpostaDogrulamaPenceresi'
import { t } from '@/metin'
import { epostaKapisiKancasiBagla, erisimReddiKancasiBagla, RpcHatasi } from '@/tel/api/connect'
import { oturumGetir, type OturumGoruntusu } from '@/tel/api/oturum/oturum'
import { Code } from '@connectrpc/connect'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { OturumBaglami, type OturumDurumu } from './baglam'
import { oturumKapandi, type AcikOturum } from './oturum-asamasi'
import { oturumQk } from './oturum-qk'

/** Oturumu kapatır: sunucu oturumu kapanır, belirteç unutulur, giriş ekranına dönülür. */
export async function cikisYap(neden?: string): Promise<void> {
  try {
    await window.hizlipos.oturum.kapat()
  } catch {
    /* ana süreç belirteci yine unutur */
  }
  oturumKapandi(neden)
}

/** Görüntüyü öncekiyle karşılaştırır: değişmeyen parça aynı nesne kalır (gereksiz çizim olmaz). */
function kararli(onceki: OturumGoruntusu | null, yeni: OturumGoruntusu): OturumGoruntusu {
  if (!onceki) return yeni
  const kullanici = kullaniciAyniMi(onceki.kullanici, yeni.kullanici) ? onceki.kullanici : yeni.kullanici
  const hak = hakAyniMi(onceki.hak, yeni.hak) ? onceki.hak : yeni.hak
  if (kullanici === onceki.kullanici && hak === onceki.hak && onceki.eposta.adim === yeni.eposta.adim) return onceki
  return { ...yeni, kullanici, hak }
}

export function OturumSaglayici({ acik, children }: { acik: AcikOturum; children: ReactNode }) {
  const qc = useQueryClient()
  const onceki = useRef<OturumGoruntusu | null>(null)
  const ben = useQuery({
    queryKey: oturumQk.ben(),
    queryFn: async () => {
      const g = kararli(onceki.current, await oturumGetir())
      onceki.current = g
      return g
    },
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const [epostaKapisi, setEpostaKapisi] = useState<EpostaAdimi | null>(null)

  const tazele = useCallback(async () => {
    await qc.refetchQueries({ queryKey: oturumQk.ben(), exact: true })
  }, [qc])

  // İzleyici: düzenli aralık, odak ve görünürlük (hemen sorma yok — ilk okuma sorgunundur).
  useEffect(() => oturumIzle({ sor: tazele, hemen: false, hedef: { pencere: window, belge: document } }), [tazele])

  // Ana süreç olayları: oturum yenilenince Ben yeniden sorulur.
  useEffect(
    () =>
      window.hizlipos.olayDinle((o) => {
        if (o.tur === 'oturum-yenilendi') void tazele()
      }),
    [tazele],
  )

  // Kancalar: e-posta kapısı pencereyi açar; erişim reddi girişe döndürür ve nedeni gösterir.
  useEffect(() => {
    epostaKapisiKancasiBagla((neden) => setEpostaKapisi(neden === EPOSTA_NEDEN.GirisiGerekli ? 'giris' : 'dogrulama'))
    erisimReddiKancasiBagla((mesaj) => void cikisYap(mesaj))
    return () => {
      epostaKapisiKancasiBagla(null)
      erisimReddiKancasiBagla(null)
    }
  }, [])

  // Onay kodu istemi (sunucunun onay kodu isteyen reddi): oturum açıkken bağlıdır, çıkışta çözülür.
  useEffect(() => {
    onayKancasiAyarla(onayKoduKancasi)
    return () => onayKancasiAyarla(null)
  }, [])

  // Ben'in reddi: oturum düştüyse girişe dönülür. Ağ hatasında son bağlam korunur; ilk okuma
  // ağ yüzünden düştüyse giriş ekranı "sunucuya ulaşılamıyor" der.
  useEffect(() => {
    const e = ben.error
    if (!e) return
    const sinif = hataSinifi(e)
    if (sinif === 'iptal' || sinif === 'erisim') return
    if (sinif === 'ag') {
      if (!ben.data) void cikisYap(t('Giris.CevrimdisiYok'))
      return
    }
    if ((e instanceof RpcHatasi && e.kod === Code.Unauthenticated) || !ben.data) void cikisYap(sunucuMesaji(e))
  }, [ben.error, ben.data])

  const g = ben.data
  const durum = useMemo<OturumDurumu | null>(() => {
    if (!g) return null
    const k = g.kullanici
    const h = g.hak
    const yk = { roleType: k.rolTipi, permissions: k.izinler, reasonPermissions: k.gerekceIzinleri }
    const yb = { programlar: h.programlar, moduller: h.moduller, saltOkunur: h.saltOkunur }
    return {
      origin: acik.origin,
      firmaUid: acik.firmaUid,
      kullanici: k,
      hak: h,
      yetkili: (kod) => yetkili(yk, kod, yb),
      gerekceGerekli: (kod) => gerekceGerekli(yk, kod),
      modulAcik: (kod) => firmaModuluAcik(h.firmaModulleri, kod),
      yetenekAcik: (kod) => yetenekAcik(h.yetenekler, kod),
      yonetici: k.rolTipi === 1 || k.rolTipi === 2,
      sistemYoneticisi: k.rolTipi === 1,
      tazele,
      cikis: () => cikisYap(),
    }
  }, [g?.kullanici, g?.hak, acik.origin, acik.firmaUid, tazele])

  if (!durum || !g) return <MesgulKatmani gorunur pencere ileti={t('Giris.Bekleniyor')} />

  return (
    <OturumBaglami.Provider value={durum}>
      {children}
      {epostaKapisi && (
        <EpostaDogrulamaPenceresi
          adim={epostaKapisi}
          kartEposta={g.kullanici.eposta}
          maskeliEposta={g.eposta.maskeliEposta}
          bitti={(s) => {
            setEpostaKapisi(null)
            if (s === 'dogrulandi') void tazele()
            else void cikisYap(t('Eposta.GirisKapandi'))
          }}
        />
      )}
    </OturumBaglami.Provider>
  )
}
