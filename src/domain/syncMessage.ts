// Bir senkron turundan sonra kullanıcıya gösterilecek KISA mesajı üretir (saf fonksiyon).
//
// Neden böyle: eskiden "(0 yüklendi, 0 indirildi) cüzdan bulutla birleştirildi"
// gibi ham sayaçlar ve teknik jargon gösteriliyordu. Sayaçlar artık hiç
// gösterilmez — hem gürültü hem de 14 dilde çoğul uyumu sorunu çıkarıyordu
// ("1 games"). Yerine yalnızca gerçekten olan şey söylenir.
export interface SyncMessageInput {
  /** Buluta yüklenen oyun sayısı. */
  uploaded: number
  /** Buluttan indirilen oyun sayısı. */
  downloaded: number
  /** Cüzdan buluttan gelen veriyle değişti mi? */
  walletChanged: boolean
  /** Ayarlar buluttan alındı mı? */
  settingsAdopted: boolean
  /** Bulutta zaten bir cüzdan belgesi var mıydı? (yoksa bu ilk yedeklemedir) */
  walletAdopted: boolean
}

type Translate = (key: string, options?: Record<string, unknown>) => string

export function buildSyncMessage(t: Translate, s: SyncMessageInput): string {
  const parts: string[] = []
  if (s.walletChanged) parts.push(t('sync.walletSynced'))
  if (s.settingsAdopted) parts.push(t('sync.settingsAdopted'))

  // İlk kez yedekleniyorsa "her şey güncel" demek yanıltıcı olurdu.
  if (!s.walletAdopted) return t('sync.backedUp')

  // Ne oyun taşındı ne cüzdan/ayar değişti: hiçbir şey yapılmadı.
  if (parts.length === 0 && s.uploaded + s.downloaded === 0) return t('sync.upToDate')

  return [t('sync.done'), ...parts].join(' ')
}
