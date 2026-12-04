// Düzeltme kuralının girdi hatası (Hızlı Satış gövdesinin `ArgumentException` karşılığı). Arka ofis iş
// durumu (`hataBandi`) hatayı adından tanır ve bantta UYARI olarak gösterir; gövde kabuğu bilmez (Y3).
export class DuzeltmeHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'DogrulamaHatasi'
  }
}
