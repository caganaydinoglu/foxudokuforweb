// ─────────────────────────────────────────────────────────────────────────────
// ODA YARDIMCILARI — düello (`src/duel`) ve ortak çözüm (`src/coop`) ortak temeli
//
// İki mod aynı `rooms` koleksiyonunu (farklı `mode` ile) kullandığı için oda kodu
// üretimi, kod normalizasyonu, paylaşım bağlantısı ve "buradayım" (kalp atışı)
// mantığı tek yerde durur. Bu dosya saftır: Firestore'a dokunmaz, test edilebilir.
// ─────────────────────────────────────────────────────────────────────────────

// Karıştırılmasın diye I, O, 0, 1 kullanılmıyor.
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function randomCode(len = 4): string {
  let out = ''
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  return out
}

export function randomSeed(): number {
  // 0 kullanmıyoruz: 0 "tohum yok" anlamına geliyor.
  return 1 + Math.floor(Math.random() * (2 ** 31 - 1))
}

/** Kullanıcının yazdığı kodu oda koduna çevirir (büyük harf, harf/rakam dışını at). */
export function normalizeCode(raw: string | null | undefined): string {
  return (raw ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** Paylaşılabilir bağlantı: `?oda=KOD` (düello) veya `?ortak=KOD` (ortak çözüm). */
export function makeShareLink(param: string, code: string): string {
  return `${location.origin}/?${param}=${code}`
}

/** URL'deki oda kodunu okur (geçersizse null). */
export function readCodeFromUrl(param: string): string | null {
  try {
    const raw = new URLSearchParams(location.search).get(param)
    if (!raw) return null
    const clean = normalizeCode(raw)
    return clean.length >= 3 && clean.length <= 6 ? clean : null
  } catch {
    return null
  }
}

/** Kalp atışı aralığı (ms). */
export const HEARTBEAT_MS = 5000
/** Oyuncunun "çevrimiçi" sayılması için son görülme eşiği (ms). */
export const ONLINE_MS = 45_000
/** Oyuncunun "gitmiş" sayılması eşiği (ms) — sekme arkada kalınca zamanlayıcılar yavaşlar. */
export const WALKOVER_MS = 90_000

export interface Presence {
  seen: number
}

/** Odadan gelen anlık görüntüyle ilgili ek bilgi: bağlantı/çevrimdışı durumu. */
export interface RoomMeta {
  /** Veri yerel önbellekten geldi (sunucuya bağlanılamıyor) */
  fromCache: boolean
  /** Abonelik hata verdi (kural/ağ) */
  error: boolean
}

export function isOnline(p: Presence | null, now = Date.now()): boolean {
  return !!p && now - p.seen < ONLINE_MS
}

/**
 * Oyuncu gerçekten gitmiş mi? Sekme arkada kalınca tarayıcı zamanlayıcıları
 * yavaşlattığı için varlık kontrolü cömert tutulur (kalp atışı 5 sn'de bir).
 */
export function isGone(p: Presence | null, now = Date.now()): boolean {
  return !p || now - p.seen > WALKOVER_MS
}
