/**
 * Etiket boyutu ret kodları (G35/G65) — kullanıcı mesajı koddan seçilir,
 * sunucu metni koklanmaz. Tanınmayan kod için null döner; çağıran sunucunun
 * Türkçe mesajını korur.
 */
const ETIKET_HATA_METINLERI: Record<string, string> = {
  TAG_VALUE_NOT_FOUND: 'Seçilen etiket değeri bulunamadı; silinmiş ya da görmediğiniz bir cariye ait olabilir. Etiketi yeniden seçin.',
  TAG_PARTNER_MISMATCH:
    'Seçilen etiket değeri başka bir cariye özel; bu kayıtta yalnız genel değerler ve kaydın carisine özel değerler kullanılabilir. Etiketi yeniden seçin.',
  TAG_VALUE_INACTIVE: 'Seçilen etiket değeri pasif; yeni seçimde pasif değer kullanılamaz. Etkin bir değer seçin.',
  TAG_REQUIRED: 'Bu belge türü için zorunlu bir etiket boş bırakılmış. Etiketi Ticari uygulamadan girin.',
  TAG_NOT_APPLICABLE: 'Seçilen etiket bu kayda uygulanmıyor (boyut kapalı ya da bu kayıt türüne açık değil); etiketi yeniden seçin.',
}

export function etiketHataMetni(neden: string): string | null {
  return ETIKET_HATA_METINLERI[neden] ?? null
}
