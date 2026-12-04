// Köprü (preload, Y2): `window.hizlipos` dar ve tipli yüzeyi. Ekran yalnız
// bu işlevlerle ana sürece ulaşır; Node ve Electron ekrana açılmaz.
import { contextBridge, ipcRenderer } from 'electron'
import type { AnaOlay, HizliPosKoprusu } from '../../src/kopru-tipi'

const c = (kanal: string) => (...girdi: unknown[]) => ipcRenderer.invoke(kanal, ...girdi)

const kopru: HizliPosKoprusu = {
  rpc: { ilet: c('rpc.ilet') as HizliPosKoprusu['rpc']['ilet'] },
  oturum: {
    sunucu: c('oturum.sunucu') as HizliPosKoprusu['oturum']['sunucu'],
    sunucuYenile: c('oturum.sunucuYenile') as HizliPosKoprusu['oturum']['sunucuYenile'],
    bilgi: c('oturum.bilgi') as HizliPosKoprusu['oturum']['bilgi'],
    kapat: c('oturum.kapat') as HizliPosKoprusu['oturum']['kapat'],
    guvenilirCihaziUnut: c('oturum.guvenilirCihaziUnut') as HizliPosKoprusu['oturum']['guvenilirCihaziUnut'],
    sifreKaydi: c('oturum.sifreKaydi') as HizliPosKoprusu['oturum']['sifreKaydi'],
    sifreKaydet: c('oturum.sifreKaydet') as HizliPosKoprusu['oturum']['sifreKaydet'],
  },
  depo: {
    durum: c('depo.durum') as HizliPosKoprusu['depo']['durum'],
    ayarOku: c('depo.ayarOku') as HizliPosKoprusu['depo']['ayarOku'],
    ayarYaz: c('depo.ayarYaz') as HizliPosKoprusu['depo']['ayarYaz'],
    ayarlar: c('depo.ayarlar') as HizliPosKoprusu['depo']['ayarlar'],
    sepetYaz: c('depo.sepetYaz') as HizliPosKoprusu['depo']['sepetYaz'],
    sepetler: c('depo.sepetler') as HizliPosKoprusu['depo']['sepetler'],
  },
  hata: { bildir: c('hata.bildir') as HizliPosKoprusu['hata']['bildir'] },
  gunluk: { yaz: c('gunluk.yaz') as HizliPosKoprusu['gunluk']['yaz'] },
  pencere: {
    tamEkran: c('pencere.tamEkran') as HizliPosKoprusu['pencere']['tamEkran'],
    programiKapat: c('pencere.programiKapat') as HizliPosKoprusu['pencere']['programiKapat'],
    kucult: c('pencere.kucult') as HizliPosKoprusu['pencere']['kucult'],
    ekranKlavyesiAc: c('pencere.ekranKlavyesiAc') as HizliPosKoprusu['pencere']['ekranKlavyesiAc'],
    musteriEkraniAc: c('pencere.musteriEkraniAc') as HizliPosKoprusu['pencere']['musteriEkraniAc'],
    musteriEkraniKapat: c('pencere.musteriEkraniKapat') as HizliPosKoprusu['pencere']['musteriEkraniKapat'],
    musteriEkraniGonder: c('pencere.musteriEkraniGonder') as HizliPosKoprusu['pencere']['musteriEkraniGonder'],
  },
  yazici: {
    listele: c('yazici.listele') as HizliPosKoprusu['yazici']['listele'],
    hamGonder: c('yazici.hamGonder') as HizliPosKoprusu['yazici']['hamGonder'],
    htmlBas: c('yazici.htmlBas') as HizliPosKoprusu['yazici']['htmlBas'],
    pdfUret: c('yazici.pdfUret') as HizliPosKoprusu['yazici']['pdfUret'],
    pdfKaydet: c('yazici.pdfKaydet') as HizliPosKoprusu['yazici']['pdfKaydet'],
    pdfAc: c('yazici.pdfAc') as HizliPosKoprusu['yazici']['pdfAc'],
  },
  dosya: {
    kaydet: c('dosya.kaydet') as HizliPosKoprusu['dosya']['kaydet'],
  },
  seri: {
    listele: c('seri.listele') as HizliPosKoprusu['seri']['listele'],
    yaz: c('seri.yaz') as HizliPosKoprusu['seri']['yaz'],
    cerceveOku: c('seri.cerceveOku') as HizliPosKoprusu['seri']['cerceveOku'],
  },
  sistem: {
    surum: c('sistem.surum') as HizliPosKoprusu['sistem']['surum'],
    platform: c('sistem.platform') as HizliPosKoprusu['sistem']['platform'],
  },
  olayDinle(dinleyici) {
    const sar = (_: unknown, olay: AnaOlay) => dinleyici(olay)
    ipcRenderer.on('olay', sar)
    return () => {
      ipcRenderer.removeListener('olay', sar)
    }
  },
  musteriVeriDinle(dinleyici) {
    const sar = (_: unknown, veri: string) => dinleyici(veri)
    ipcRenderer.on('musteri-veri', sar)
    return () => {
      ipcRenderer.removeListener('musteri-veri', sar)
    }
  },
}

contextBridge.exposeInMainWorld('hizlipos', kopru)
