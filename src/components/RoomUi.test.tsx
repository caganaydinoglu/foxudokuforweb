// ─────────────────────────────────────────────────────────────────────────────
// ORTAK ODA ARAYÜZ PARÇALARI (RoomUi.tsx)
//
// Bu bileşenler düello ve ortak çözüm tarafından paylaşılır. Düello görünümü
// buraya taşınırken birebir korunduğu, HEAD'deki eski kodla karşılaştırılarak
// doğrulandı (14 karşılaştırma, HTML düzeyinde aynı). Aşağıdaki testler o
// sözleşmeyi kalıcı hâle getirir: sınıf adları, metin kaynakları ve sayılar.
// ─────────────────────────────────────────────────────────────────────────────
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { RANDOM } from '../domain/roomSetup'
import { ConnNote, JoinRoomCard, PlayerChip, RoomShareCard, SetupCard } from './RoomUi'

const html = (el: React.ReactElement) => renderToStaticMarkup(el)
const dom = (el: React.ReactElement) => {
  const div = document.createElement('div')
  div.innerHTML = html(el)
  return div
}
const q = (el: React.ReactElement, sel: string) => dom(el).querySelector(sel)
const qa = (el: React.ReactElement, sel: string) => Array.from(dom(el).querySelectorAll(sel))

const player = { uid: 'u2', name: 'Veli', photo: null, seen: Date.now() }

describe('PlayerChip — düello görünümü korunuyor', () => {
  const base = { variant: 'duel' as const, me: false, label: 'Veli', online: true, finish: null }

  it('ilerleme, hücre sayısı ve hata sayısı eski düzenle çizilir', () => {
    const el = (
      <PlayerChip {...base} player={player} progress={0.75} count={{ filled: 30, total: 40, mistakes: 2 }} />
    )
    expect(q(el, '.duel-chip')).toBeTruthy()
    expect(q(el, '.duel-chip.me')).toBeNull()
    expect(q(el, '.duel-avatar')?.textContent).toBe('V') // fotoğraf yoksa baş harf
    expect(q(el, '.duel-me-dot')).toBeNull()
    expect(q(el, '.duel-chip-name')?.textContent).toContain('Veli')
    expect(q(el, '.duel-prog span')?.getAttribute('style')).toContain('width:75%')
    expect(q(el, '.duel-chip-count b')?.textContent).toBe('30')
    expect(q(el, '.duel-chip-count')?.textContent).toContain(`/40 ${i18n.t('duel.cells')}`)
    expect(q(el, '.duel-chip-err')?.textContent).toContain(`2 ${i18n.t('duel.mistakesUnit')}`)
    // Ortak çözüme özel renk noktası düelloda görünmez
    expect(q(el, '.chip-color')).toBeNull()
  })

  it('benim kartımda işaret ve fotoğraf gösterilir', () => {
    const el = (
      <PlayerChip {...base} me player={{ ...player, photo: 'https://ornek/x.png' }} label="Çağan (sen)" />
    )
    expect(q(el, '.duel-chip.me')).toBeTruthy()
    expect(q(el, '.duel-me-dot')).toBeTruthy()
    expect(q(el, '.duel-avatar')?.getAttribute('style')).toContain('https://ornek/x.png')
    expect(q(el, '.duel-chip-count')).toBeNull() // sayaç yoksa çizilmez
  })

  it('bitti/doldu bilgisi eski metinlerle gelir', () => {
    const won = <PlayerChip {...base} player={player} finish={{ won: true, timeSeconds: 95 }} progress={1} />
    expect(q(won, '.duel-chip-sub')?.textContent).toContain(i18n.t('duel.chipDone', { time: '01:35' }))
    expect(q(won, '.duel-prog')).toBeNull()

    const lost = <PlayerChip {...base} player={player} finish={{ won: false, timeSeconds: 0 }} />
    expect(q(lost, '.duel-chip-sub')?.textContent).toContain(i18n.t('duel.threeMistakes'))
  })

  it('çevrimiçi noktası çeviri anahtarını düellodan alır', () => {
    const el = <PlayerChip {...base} player={player} />
    expect(q(el, '.duel-online')?.getAttribute('title')).toBe(i18n.t('duel.online'))
  })
})

describe('PlayerChip — ortak çözüm farkları', () => {
  const base = { variant: 'coop' as const, me: false, label: i18n.t('coop.partner'), finish: null, progress: 0 }

  it('oyuncu rengi noktası ve kendi çeviri grubu kullanılır', () => {
    const el = <PlayerChip {...base} player={player} online color="#a855f7" count={{ filled: 4, total: 50, mistakes: 0 }} />
    expect(q(el, '.chip-color')?.getAttribute('style')).toContain('#a855f7')
    expect(q(el, '.duel-online')?.getAttribute('title')).toBe(i18n.t('coop.online'))
    expect(q(el, '.duel-chip-count')?.textContent).toContain(i18n.t('coop.cells'))
  })

  it('ipucu/bitiş metinleri ortak çözüm grubundan gelir', () => {
    const el = <PlayerChip {...base} player={player} online={false} finish={{ won: false, timeSeconds: 0 }} />
    expect(q(el, '.duel-chip-sub')?.textContent).toContain(i18n.t('coop.threeMistakes'))
  })
})

describe('ConnNote — bağlantı uyarısı', () => {
  it('sorun yoksa hiçbir şey çizmez', () => {
    expect(html(<ConnNote variant="duel" conn={{ fromCache: false, error: false }} />)).toBe('')
  })

  it('sebebi doğru metinle söyler (düello)', () => {
    const pending = dom(<ConnNote variant="duel" conn={{ fromCache: true, error: false }} />)
    expect(pending.querySelector('.duel-conn')?.textContent).toContain(i18n.t('duel.connectionPending'))
    const err = dom(<ConnNote variant="duel" conn={{ fromCache: false, error: true }} />)
    expect(err.querySelector('.duel-conn')?.textContent).toContain(i18n.t('duel.connectionError'))
  })

  it('ortak çözümde kendi metinlerini kullanır', () => {
    const el = dom(<ConnNote variant="coop" conn={{ fromCache: false, error: true }} />)
    expect(el.querySelector('.duel-conn')?.textContent).toContain(i18n.t('coop.connectionError'))
  })
})

describe('SetupCard — oda kurma', () => {
  const props = { mySize: 9 as const, myDiff: 'ORTA' as const, onSize: () => {}, onDiff: () => {}, busy: false, onCreate: () => {} }

  it('düelloda eski düzen ve metinler', () => {
    const el = <SetupCard variant="duel" {...props} />
    expect(q(el, 'h3')?.textContent).toContain(i18n.t('duel.createRoom'))
    expect(q(el, '.duel-label')?.textContent).toBe(i18n.t('duel.boardLabel'))
    expect(qa(el, '.duel-seg button').map((b) => b.textContent)).toContain('9x9')
    expect(qa(el, '.duel-seg button').map((b) => b.textContent)).toContain(i18n.t('duel.random'))
    expect(dom(el).textContent).toContain(i18n.t('settings.difficulty').toUpperCase())
    expect(dom(el).textContent).toContain(i18n.t('duel.noteSetup'))
    expect(q(el, 'button.btn:not(.ghost)')?.textContent).toContain(i18n.t('duel.createRoom').toUpperCase())
  })

  it('ortak çözümde kendi metinlerini ve simgesini kullanır', () => {
    const duel = <SetupCard variant="duel" {...props} />
    const coop = <SetupCard variant="coop" {...props} />
    expect(q(coop, 'h3')?.textContent).toContain(i18n.t('coop.createRoom'))
    expect(dom(coop).textContent).toContain(i18n.t('coop.noteSetup'))
    expect(q(coop, '.duel-label')?.textContent).toBe(i18n.t('coop.boardLabel'))
    // Simge farklı (düello: kılıçlar, ortak: kişiler)
    expect(q(duel, 'h3 svg')?.outerHTML).not.toBe(q(coop, 'h3 svg')?.outerHTML)
  })

  it('kurulurken düğme kilitlenir ve dönen simge çıkar', () => {
    const el = <SetupCard variant="duel" {...props} busy />
    expect(q(el, 'button.btn:not(.ghost)')?.hasAttribute('disabled')).toBe(true)
    expect(q(el, 'button.btn .spin')).toBeTruthy()
  })

  it('seçili boyut/zorluk işaretlenir', () => {
    const el = <SetupCard variant="coop" {...props} mySize={RANDOM} myDiff="ZOR" />
    const on = qa(el, '.duel-seg button.on').map((b) => b.textContent)
    expect(on).toContain(i18n.t('coop.random'))
    expect(on).toContain(i18n.t('difficulty.ZOR'))
  })
})

describe('JoinRoomCard — kodla katılma', () => {
  const base = { onChange: () => {}, onJoin: () => {}, busy: false }

  it('kod alanı büyük harf ve en fazla 6 karakter', () => {
    const el = <JoinRoomCard variant="duel" value="ABCDE" {...base} />
    const input = q(el, 'input.duel-input') as HTMLInputElement
    expect(input.value).toBe('ABCDE')
    expect(input.getAttribute('maxlength')).toBe('6')
    expect(input.getAttribute('placeholder')).toBe(i18n.t('duel.roomCode').toUpperCase())
    expect(q(el, 'h3')?.textContent).toContain(i18n.t('duel.joinRoom'))
    expect(q(el, 'button')?.textContent).toContain(i18n.t('duel.join'))
  })

  it('kod kısa ya da meşgulken katılma düğmesi kapalı', () => {
    expect(q(<JoinRoomCard variant="duel" value="AB" {...base} />, 'button')?.hasAttribute('disabled')).toBe(true)
    expect(q(<JoinRoomCard variant="duel" value="ABC" {...base} />, 'button')?.hasAttribute('disabled')).toBe(false)
    expect(q(<JoinRoomCard variant="duel" value="ABC" {...base} busy />, 'button')?.hasAttribute('disabled')).toBe(true)
  })

  it('ortak çözüm metinleri', () => {
    const el = <JoinRoomCard variant="coop" value="WXYZ" {...base} />
    expect(q(el, 'h3')?.textContent).toContain(i18n.t('coop.joinRoom'))
    expect(q(el, 'button')?.textContent).toContain(i18n.t('coop.join'))
  })
})

describe('RoomShareCard — kodu paylaşma', () => {
  const shareUrl = 'https://foxudoku.web.app/?oda=WXYZ'
  const base = { code: 'WXYZ', meta: '9x9 • ORTA', shareUrl, copied: false, onCopy: () => {}, onShare: () => {} }

  it('kod, karekod, kopyala/paylaş ve bağlantı gösterilir', () => {
    const el = <RoomShareCard variant="duel" {...base} />
    expect(dom(el).textContent).toContain(i18n.t('duel.roomCode').toUpperCase())
    expect(q(el, '.duel-code')?.textContent).toBe('WXYZ')
    expect(q(el, 'img')?.getAttribute('src')).toContain(encodeURIComponent(shareUrl))
    expect(q(el, 'img')?.getAttribute('alt')).toBe(i18n.t('duel.qrAlt'))
    expect(dom(el).textContent).toContain(i18n.t('duel.notePayShare'))
    expect(dom(el).textContent).toContain('9x9 • ORTA')
    const buttons = qa(el, '.btn-row button').map((b) => b.textContent?.trim())
    expect(buttons[0]).toContain(i18n.t('common.copy').toUpperCase())
    expect(buttons[1]).toContain(i18n.t('common.share').toUpperCase())
    expect(q(el, '.duel-link')?.textContent).toBe(shareUrl)
  })

  it('ortak çözümde kendi metinlerini kullanır', () => {
    const el = <RoomShareCard variant="coop" {...base} />
    expect(dom(el).textContent).toContain(i18n.t('coop.roomCode').toUpperCase())
    expect(q(el, 'img')?.getAttribute('alt')).toBe(i18n.t('coop.qrAlt'))
    expect(dom(el).textContent).toContain(i18n.t('coop.notePayShare'))
  })
})
