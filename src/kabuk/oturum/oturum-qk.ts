// Oturum modülünün sorgu anahtarları (G33): kök `oturum`; invalidation köke bağlanır.
export const oturumQk = {
  kok: ['oturum'] as const,
  ben: () => ['oturum', 'ben'] as const,
  profil: () => ['oturum', 'profil'] as const,
}
