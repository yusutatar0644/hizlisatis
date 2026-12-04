// Ayar girdisi doğrulama hatası: kullanıcıya uyarı bandında gösterilir (hata kaydına gitmez).
export class AyarHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'AyarHatasi'
  }
}
