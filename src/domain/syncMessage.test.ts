import { describe, expect, it } from 'vitest'
import { buildSyncMessage, type SyncMessageInput } from './syncMessage'

// Sahte çeviri: hangi anahtarın seçildiğini ve geçirilen değerleri görünür kılar.
const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key}${JSON.stringify(options)}` : key

const base: SyncMessageInput = {
  uploaded: 0,
  downloaded: 0,
  walletChanged: false,
  settingsAdopted: false,
  walletAdopted: true,
}

const msg = (p: Partial<SyncMessageInput> = {}) => buildSyncMessage(t, { ...base, ...p })

describe('buildSyncMessage', () => {
  it('hiçbir şey değişmediyse: her şey güncel', () => {
    expect(msg()).toBe('sync.upToDate')
  })

  it('bulutta cüzdan yoksa (ilk yedekleme) "yüklendi" der, "her şey güncel" demez', () => {
    expect(msg({ walletAdopted: false, uploaded: 12, downloaded: 3 })).toBe('sync.backedUp')
  })

  it('yalnızca oyun geçmişi taşındıysa kısa onay verir (sayaç göstermez)', () => {
    expect(msg({ uploaded: 4 })).toBe('sync.done')
    expect(msg({ downloaded: 2 })).toBe('sync.done')
  })

  it('cüzdan değiştiyse bunu ayrıca söyler', () => {
    expect(msg({ walletChanged: true })).toBe('sync.done sync.walletSynced')
  })

  it('ayarlar buluttan alındıysa bunu ayrıca söyler', () => {
    expect(msg({ settingsAdopted: true, downloaded: 1 })).toBe('sync.done sync.settingsAdopted')
  })

  it('birden fazla şey olduysa hepsini sırayla ekler', () => {
    expect(msg({ uploaded: 3, downloaded: 1, walletChanged: true, settingsAdopted: true })).toBe(
      'sync.done sync.walletSynced sync.settingsAdopted',
    )
  })

  it('çeviriye hiçbir zaman sayaç (uploaded/downloaded) geçirmez', () => {
    const seen: { key: string; options?: Record<string, unknown> }[] = []
    const spy = (key: string, options?: Record<string, unknown>) => {
      seen.push({ key, options })
      return key
    }
    buildSyncMessage(spy, { ...base, uploaded: 7, downloaded: 9, walletChanged: true, settingsAdopted: true })

    for (const call of seen) {
      expect(call.options, call.key).toBeUndefined()
    }
    // Eski tuhaflıkların anahtarları artık hiç üretilmiyor.
    const keys = seen.map((c) => c.key)
    expect(keys).not.toContain('sync.movedStats')
    expect(keys).not.toContain('sync.walletMerged')
  })
})
