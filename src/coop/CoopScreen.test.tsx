// ─────────────────────────────────────────────────────────────────────────────
// ORTAK ÇÖZÜM ekranı — gerçek React render'ı + efekt akışı.
//
// Firestore'a hiç dokunulmaz: oda katmanı (`./coopRoom`) taklit edilir, oda
// anlık görüntüsü test tarafından "gönderilir". Böylece internetsiz/girişsiz
// ortamda şu gerçek davranışlar doğrulanır:
//   • girişsiz → Google giriş kartı,
//   • oda kurma/kodla katılma ekranı,
//   • link ile gelen kodun otomatik katılması ve odayı dinlemeye başlaması,
//   • bekleyen oda ekranı (kod paylaşımı, arkadaş bekleniyor),
//   • oynanan tahta: her oyuncunun hücreleri kendi renginde, arkadaşın seçili
//     hücresi halkalı, ortak hata/ipucu/süre göstergeleri,
//   • 3. hatada bitişin odaya yazılması ve ortak puanın geçmişe bildirilmesi,
//   • kazanma/kaybetme sonuç ekranı,
//   • i18n: hiçbir yerde ham "coop.xxx" anahtarı görünmez (Arapça/RTL dahil).
//
// NOT: konfeti (canvas) testte taklit edilir — görsel animasyon test edilmiyor.
// ─────────────────────────────────────────────────────────────────────────────
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { generateSudoku } from '../domain/sudoku'
import i18n, { loadLanguage } from '../i18n'
import CoopScreen, { type CoopStatPayload } from './CoopScreen'
import { COOP_COLORS, COOP_HINTS, parseCoopRoom, type CoopRoom } from './coopLogic'

vi.mock('../components/celebrate', () => ({ celebrate: vi.fn() }))

// React 19: act(...) uyarısı çıkmasın (gerçek DOM ortamı act destekli sayılır).
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  urlCode: null as string | null,
  watch: null as null | ((room: unknown, meta?: { fromCache: boolean; error: boolean }) => void),
  watchCode: '',
  joined: [] as string[],
  started: [] as string[],
  finished: [] as unknown[],
  restarted: [] as string[],
}))

vi.mock('./coopRoom', () => ({
  createCoopRoom: async () => 'NEWC',
  joinCoopRoom: async (_u: unknown, code: string) => {
    mocks.joined.push(code)
  },
  watchCoopRoom: (code: string, cb: (room: unknown, meta?: { fromCache: boolean; error: boolean }) => void) => {
    mocks.watchCode = code
    mocks.watch = cb
    return () => {
      /* abonelikten çıkıldı */
    }
  },
  sendMove: async () => {},
  sendWrongMove: async () => {},
  sendHintMove: async () => {},
  clearMove: async () => {},
  sendCursor: async () => {},
  sendCoopHeartbeat: async () => {},
  startCoopGame: async (code: string) => {
    mocks.started.push(code)
  },
  finishCoopRoom: async (_code: string, conclusion: unknown) => {
    mocks.finished.push(conclusion)
  },
  restartCoopRoom: async (code: string) => {
    mocks.restarted.push(code)
  },
  deleteCoopRoom: async () => {},
  coopShareLink: (code: string) => `https://foxudoku.web.app/?ortak=${code}`,
  readCoopCodeFromUrl: () => mocks.urlCode,
}))

const SIZE = 9
const SEED = 424242
const ME = { uid: 'u-host', displayName: 'Çağan', email: 'a@b.c', photoUrl: null }
const GUEST = { uid: 'u-guest', name: 'Veli', photo: null }

// Odanın gerçek bulmacası: hamleler YALNIZCA boş hücrelere yazılabilir
// (sabit/verilen hücrelere yazılan hamle tahtaya işlemez).
const game = generateSudoku(SIZE, 'ORTA', SEED)
const FREE: Array<{ r: number; c: number }> = []
for (let r = 0; r < SIZE; r++) {
  for (let c = 0; c < SIZE; c++) if (!game.puzzle[r][c].isFixed) FREE.push({ r, c })
}
const valueAt = (p: { r: number; c: number }) => game.solution[p.r][p.c].value
const wrongValueAt = (p: { r: number; c: number }) => (valueAt(p) % SIZE) + 1

let container: HTMLDivElement
let root: Root
let signsIns = 0
let navs: string[] = []
let stats: CoopStatPayload[] = []

function roomDoc(over: Record<string, unknown> = {}) {
  return {
    code: 'ABCD',
    mode: 'coop',
    status: 'waiting',
    seed: SEED,
    gridSize: SIZE,
    difficulty: 'ORTA',
    startedAt: 0,
    moves: {},
    mistakes: 0,
    hintsLeft: COOP_HINTS,
    cursors: {},
    host: { uid: ME.uid, name: 'Çağan', photo: null, seen: Date.now(), color: COOP_COLORS.host },
    guest: null,
    outcome: null,
    finishedAt: 0,
    timeSeconds: 0,
    score: 0,
    ...over,
  }
}

const guestPlayer = (over: Record<string, unknown> = {}) => ({
  uid: GUEST.uid,
  name: GUEST.name,
  photo: null,
  seen: Date.now(),
  color: COOP_COLORS.guest,
  ...over,
})

const roomFrom = (over: Record<string, unknown> = {}): CoopRoom => parseCoopRoom(roomDoc(over), 'ABCD')!

async function mount(user: typeof ME | null = ME) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(
      createElement(CoopScreen, {
        user,
        onSignIn: () => {
          signsIns++
        },
        onNav: (n: string) => navs.push(n),
        onCoopStat: (p: CoopStatPayload) => stats.push(p),
      }),
    )
  })
  // doJoin → setCode → odayı dinlemeye başla akışını akıt
  await act(async () => {
    await Promise.resolve()
  })
  return container
}

/** Ekrana oda anlık görüntüsü gönder (Firestore'un yaptığı iş). */
async function pushRoom(room: CoopRoom | null, conn = { fromCache: false, error: false }) {
  await act(async () => {
    mocks.watch?.(room, conn)
    await Promise.resolve()
  })
}

const text = () => container.textContent ?? ''
const cells = () => Array.from(container.querySelectorAll('button.cell')) as HTMLButtonElement[]
const cellAt = (r: number, c: number) => cells()[r * SIZE + c]
const valueSpanAt = (r: number, c: number) => cellAt(r, c).querySelector('span') as HTMLSpanElement | null

beforeEach(() => {
  mocks.urlCode = null
  mocks.watch = null
  mocks.watchCode = ''
  mocks.joined = []
  mocks.started = []
  mocks.finished = []
  mocks.restarted = []
  signsIns = 0
  navs = []
  stats = []
})

afterEach(async () => {
  await act(async () => root?.unmount())
  container?.remove()
  if (i18n.language !== 'tr') await i18n.changeLanguage('tr')
})

describe('ortak çözüm ekranı — aşamalar', () => {
  it('giriş yoksa Google ile giriş kartı gösterir', async () => {
    await mount(null)
    expect(text()).toContain(i18n.t('coop.title'))
    expect(text()).toContain(i18n.t('coop.signinIntro1'))
    expect(text()).toContain(i18n.t('coop.signinIntro3'))
    expect(text()).toContain(i18n.t('auth.signIn'))
    expect(text()).not.toContain(i18n.t('coop.createRoom')) // oda kartları yok
    expect(signsIns).toBe(0)
  })

  it('giriş varsa oda kurma + kodla katılma ekranını gösterir', async () => {
    await mount()
    expect(text()).toContain(i18n.t('coop.createRoom'))
    expect(text()).toContain(i18n.t('coop.joinRoom'))
    expect(text()).toContain(i18n.t('coop.join'))
    expect(text()).toContain(i18n.t('coop.sameBrowserNote'))
    expect(mocks.watch).toBeNull() // henüz oda yok
  })

  it('?ortak=KOD linkiyle gelince kendiliğinden katılır ve odayı dinler', async () => {
    mocks.urlCode = 'abcd'
    await mount()
    expect(mocks.joined).toEqual(['ABCD'])
    expect(mocks.watchCode).toBe('ABCD')
  })

  it('bekleyen odada kodu paylaşır ve arkadaşı bekler', async () => {
    mocks.urlCode = 'ABCD'
    await mount()
    await pushRoom(roomFrom())
    expect(text()).toContain('ABCD')
    expect(text()).toContain(i18n.t('coop.waiting'))
    expect(text()).toContain(i18n.t('coop.waitingShareNote'))
    expect(text()).toContain(i18n.t('coop.leave'))
    expect(text()).toContain(i18n.t('coop.youSuffix'))
    expect(text()).toContain(`${SIZE}x${SIZE}`)
  })

  it('oda kaybolduysa (kod geçersiz) "oda kapandı" kartını gösterir', async () => {
    mocks.urlCode = 'ZZZZ'
    await mount()
    await pushRoom(null)
    expect(text()).toContain(i18n.t('coop.roomClosed'))
    expect(text()).toContain(i18n.t('coop.roomClosedNote'))
  })

  it('iki oyuncu da çevrimiçiyse oyunu başlatır', async () => {
    mocks.urlCode = 'ABCD'
    await mount()
    await pushRoom(roomFrom({ guest: guestPlayer() }))
    await act(async () => {
      await new Promise((r) => setTimeout(r, 500)) // başlatma 400 ms gecikmeli
    })
    expect(mocks.started).toEqual(['ABCD'])
  })
})

describe('ortak çözüm ekranı — oynanan tahta', () => {
  /** Ben (host) FREE[0]'a doğru, arkadaş FREE[1]'e doğru, FREE[2]'ye yanlış yazar. */
  async function mountPlaying(mistakes = 1, guestOver: Record<string, unknown> = {}) {
    mocks.urlCode = 'ABCD'
    await mount()
    const now = Date.now()
    await pushRoom(
      roomFrom({
        status: 'playing',
        startedAt: now - 65_000,
        mistakes,
        hintsLeft: COOP_HINTS - 1,
        moves: {
          [`${FREE[0].r}-${FREE[0].c}`]: { v: valueAt(FREE[0]), by: 'host', at: now - 3000 },
          [`${FREE[1].r}-${FREE[1].c}`]: { v: valueAt(FREE[1]), by: 'guest', at: now - 2000 },
          [`${FREE[2].r}-${FREE[2].c}`]: { v: wrongValueAt(FREE[2]), by: 'guest', at: now - 1000 },
        },
        cursors: { guest: { r: FREE[3].r, c: FREE[3].c, at: now } },
        guest: guestPlayer(guestOver),
      }),
    )
  }

  it('her oyuncunun hücresi kendi renginde görünür', async () => {
    await mountPlaying()
    expect(valueSpanAt(FREE[0].r, FREE[0].c)?.style.color).toBe('rgb(59, 130, 246)') // host mavisi
    expect(valueSpanAt(FREE[1].r, FREE[1].c)?.style.color).toBe('rgb(168, 85, 247)') // arkadaş moru
    // Verilen (sabit) hücreler renklenmez
    const givenSpan = container.querySelector('span.v-fixed') as HTMLSpanElement | null
    expect(givenSpan).not.toBeNull()
    expect(givenSpan?.style.color).toBe('')
  })

  it('arkadaşın seçili hücresi halkayla işaretlenir', async () => {
    await mountPlaying()
    const peerCell = cellAt(FREE[3].r, FREE[3].c)
    expect(peerCell.className).toContain('peer')
    expect(peerCell.style.boxShadow).toContain('#a855f7') // arkadaşın rengi
    expect(cellAt(FREE[4].r, FREE[4].c).className).not.toContain('peer')
  })

  it('arkadaş çevrimdışıysa oyun sürer ve durum kısa bir satırla yazılır', async () => {
    await mountPlaying(1, { seen: Date.now() - 60_000 })
    expect(text()).toContain(i18n.t('coop.partnerOffline'))
    expect(cells()).toHaveLength(SIZE * SIZE) // tahta duruyor
    expect(container.querySelector('.coop-progress')).toBeTruthy() // ilerleme duruyor
  })

  it('iki oyuncunun kartı yan yana; etiketler kırpılmaz', async () => {
    await mountPlaying()
    const chips = Array.from(container.querySelectorAll('.duel-players.compact .duel-chip'))
    expect(chips).toHaveLength(2)
    expect(chips[0].querySelector('.chip-color')).toBeTruthy() // kendi rengim
    expect(chips[1].querySelector('.chip-color')).toBeTruthy() // arkadaşın rengi
    expect(text()).toContain(i18n.t('coop.you'))
    expect(text()).toContain(i18n.t('coop.partner'))
  })

  it('ortak hata, ipucu, süre ve ilerleme göstergeleri odadan okunur', async () => {
    await mountPlaying(2)
    expect(text()).toContain(`${i18n.t('coop.mistakesLabel')} 2/3`)
    expect(text()).toContain(`${COOP_HINTS - 1}/${COOP_HINTS}`)
    expect(text()).toMatch(/01:0\d/) // ~65 sn
    // Kim ne kadar doldurdu: ben 1, arkadaş 2
    expect(container.querySelectorAll('.coop-legend b')).toHaveLength(2)
    expect(container.querySelectorAll('.coop-legend b')[0].textContent).toBe('1')
    expect(container.querySelectorAll('.coop-legend b')[1].textContent).toBe('2')
  })

  it('tahta sunucudaki hamlelerden kurulur', async () => {
    await mountPlaying()
    expect(cells()).toHaveLength(SIZE * SIZE)
    expect(valueSpanAt(FREE[0].r, FREE[0].c)?.textContent).toBe(String(valueAt(FREE[0])))
    expect(valueSpanAt(FREE[1].r, FREE[1].c)?.textContent).toBe(String(valueAt(FREE[1])))
    expect(valueSpanAt(FREE[2].r, FREE[2].c)?.textContent).toBe(String(wrongValueAt(FREE[2])))
  })

  it('3. hatada bitişi odaya yazar ve ortak puanı geçmişe bildirir', async () => {
    await mountPlaying(3)
    expect(mocks.finished).toHaveLength(1)
    expect(mocks.finished[0]).toMatchObject({ outcome: 'lost', score: 0 })

    // Oda "finished" olunca sonuç ekranı + geçmiş kaydı
    await pushRoom(roomFrom({ status: 'finished', outcome: 'lost', mistakes: 3, timeSeconds: 65, score: 0, guest: guestPlayer() }))
    expect(text()).toContain(i18n.t('coop.resultLost'))
    expect(stats).toHaveLength(1)
    expect(stats[0]).toMatchObject({ solved: false, score: 0, gridSize: SIZE, partner: GUEST.name, badge: 'Başarısız' })
  })
})

describe('ortak çözüm ekranı — sonuç', () => {
  async function mountFinished(outcome: 'won' | 'lost', score: number) {
    mocks.urlCode = 'ABCD'
    await mount()
    await pushRoom(
      roomFrom({
        status: 'finished',
        outcome,
        timeSeconds: 132,
        score,
        mistakes: outcome === 'won' ? 1 : 3,
        startedAt: Date.now() - 132_000,
        guest: guestPlayer(),
      }),
    )
  }

  it('birlikte çözülünce ortak puan ve süre gösterilir', async () => {
    await mountFinished('won', 1750)
    expect(text()).toContain(i18n.t('coop.resultWin'))
    expect(text()).toContain(i18n.t('coop.noteWin'))
    expect(text()).toContain(i18n.t('coop.resultScore'))
    expect(text()).toContain('1750')
    expect(text()).toContain('02:12')
    expect(text()).toContain(GUEST.name) // ortak sonuç: SEN – Veli
    expect(text()).toContain(i18n.t('coop.newPuzzle'))
    expect(text()).toContain(i18n.t('coop.newPuzzleNote'))
  })

  it('kaybedince "3 hata doldu" ve 0 puan gösterilir', async () => {
    await mountFinished('lost', 0)
    expect(text()).toContain(i18n.t('coop.resultLost'))
    expect(text()).toContain(i18n.t('coop.noteLost'))
    expect(text()).toContain(i18n.t('coop.home'))
  })

  it('kazanılan oyun geçmişe bir kez yazılır', async () => {
    await mountFinished('won', 1750)
    expect(stats).toHaveLength(1)
    expect(stats[0]).toMatchObject({ solved: true, score: 1750, timeTakenSeconds: 132, partner: GUEST.name })
    expect(stats[0].badge).not.toBe('Başarısız')
    // Aynı bulmaca ikinci kez yazılmaz
    await pushRoom(roomFrom({ status: 'finished', outcome: 'won', timeSeconds: 132, score: 1750, guest: guestPlayer() }))
    expect(stats).toHaveLength(1)
  })

  it('yeni bulmaca isteği aynı odayı yeniden başlatır', async () => {
    await mountFinished('won', 1750)
    const buttons = Array.from(container.querySelectorAll('button')) as HTMLButtonElement[]
    const restart = buttons.find((b) => b.textContent?.includes(i18n.t('coop.newPuzzle')))!
    expect(restart).toBeTruthy()
    await act(async () => {
      restart.click()
      await Promise.resolve()
    })
    expect(mocks.restarted).toEqual(['ABCD'])
  })

  it('odadan ayrılınca anasayfa akışına dönülebilir', async () => {
    await mountFinished('won', 1750)
    const home = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(i18n.t('coop.home')),
    ) as HTMLButtonElement
    await act(async () => {
      home.click()
    })
    expect(navs).toContain('game')
  })
})

describe('ortak çözüm ekranı — i18n', () => {
  it('ham çeviri anahtarı sızdırmaz', async () => {
    mocks.urlCode = 'ABCD'
    await mount()
    await pushRoom(
      roomFrom({
        status: 'playing',
        startedAt: Date.now() - 10_000,
        moves: { [`${FREE[0].r}-${FREE[0].c}`]: { v: valueAt(FREE[0]), by: 'host', at: Date.now() } },
        guest: guestPlayer(),
      }),
    )
    expect(text()).not.toMatch(/\b(coop|errors|game|common)\.[a-zA-Z]/)
  })

  it('Arapça (RTL) arayüzde de çalışır ve Arapça metin gösterir', async () => {
    await loadLanguage('ar')
    await i18n.changeLanguage('ar')
    document.documentElement.dir = 'rtl'
    try {
      await mount()
      expect(text()).toContain(i18n.t('coop.createRoom'))
      expect(text()).toContain(i18n.t('coop.joinRoom'))
      expect(text()).not.toMatch(/\b(coop|errors)\.[a-zA-Z]/)
    } finally {
      document.documentElement.dir = 'ltr'
      await i18n.changeLanguage('tr')
    }
  })
})
