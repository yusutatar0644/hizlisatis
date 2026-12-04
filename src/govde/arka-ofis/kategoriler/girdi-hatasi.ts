// Girdi doğrulama hatası (Hızlı Satış gövdesinin `ArgumentException` karşılığı). Arka ofis iş
// durumu (`hataBandi`) hatayı adından tanır ve bantta UYARI olarak gösterir; gövde kabuğu
// bilmediği için sınıf burada, aynı adla tanımlıdır (Y3).
export class GirdiHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'DogrulamaHatasi'
  }
}
