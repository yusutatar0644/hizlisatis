// SATIŞ ORTAMI — satış denetçisinin gerçek sunucu ve yerel depo bağları. Bütün çağrılar köprüden ana
// sürece gider (Y2); açık sepet kurtarma kaydı yerel SQLite dosyasındadır (Y4). Testler sahtesini verir.
import {
  SunucuAski,
  askiSunucusu,
  fiyatSorgusu,
  iptalIzYazici,
  kampanyaCoz,
  kdvIstisnaKatalogu,
  satisKayitSunucusu,
  urunSorgulari,
} from '@/govde/satis'
import type { SatisOrtami } from './satis-denetcisi'
import { iptalSebepleriniOku, musteriKodlaBul, satilabilirSerileriOku } from './tel/satis-tel'

export function satisOrtamiKur(): SatisOrtami {
  return {
    urunSorgulari: urunSorgulari(),
    fiyatSorgusu,
    kayitSunucusu: satisKayitSunucusu(),
    iptalIzYazici,
    kampanyaCoz,
    kdvIstisnaKatalogu,
    iptalSebepleri: iptalSebepleriniOku,
    askilar: () => new SunucuAski(askiSunucusu()),
    musteriKodlaBul,
    satilabilirSeriler: satilabilirSerileriOku,
    depo: window.hizlipos.depo,
  }
}
