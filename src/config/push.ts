// Web Push (VAPID) genel anahtarı.
//
// Bu anahtar GİZLİ DEĞİLDİR: tarayıcıya gömülür ve push aboneliği oluştururken
// kullanılır. Özel anahtar (VAPID_PRIVATE_KEY) yalnızca GitHub Actions
// secret'ında durur; bu dosyaya asla yazılmaz.
//
// Anahtar çiftini yeniden üretmek için: docs/STREAK-REMINDERS.md
export const VAPID_PUBLIC_KEY =
  'BNFkoSevaA2aa1-55nhLbn6noEqI4ioDQoQRJQVbloaKFwHqIMPXYN5NrdM5uNAbG36ihmP627DGKCzLwVmXry0'
