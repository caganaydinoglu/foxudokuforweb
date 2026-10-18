// Ortak çözümün saf mantığı: tahta birleştirme, sahiplik (renk), geri al/sil
// yetkisi, çakışma uyarısı, bitiş/puan ve oda belgesi okuma.
// Firestore'a dokunmayan her karar burada test edilir.
import { describe, expect, it } from 'vitest'
import { createEmptyGrid, winScore, type Difficulty, type SudokuCell } from '../domain/sudoku'
import {
  applyMoves,
  canErase,
  cellKey,
  COOP_COLORS,
  COOP_HINTS,
  COOP_MISTAKES,
  concludeGame,
  correctCount,
  detectConflict,
  elapsedSeconds,
  filledBySide,
  lastUndoableMove,
  latestWrongMove,
  moveAt,
  otherSide,
  ownerOf,
  parseCellKey,
  parseCoopRoom,
  playerOf,
  sideOf,
  type CoopMove,
  type CoopMoves,
} from './coopLogic'

const SIZE = 9

/** Boş tahta; verilen hücreler (givens) sabit işaretlenir. */
function gridWith(givens: Array<[number, number, number]> = []): SudokuCell[][] {
  const g = createEmptyGrid(SIZE)
  for (const [r, c, v] of givens) {
    g[r][c].value = v
    g[r][c].isFixed = true
  }
  return g
}

/** Çözüm: her hücrede (r*9+c)%9+1 — tahtayı doldurup "çözülmüş" senaryosu kurmak için. */
function solvedGrid(): SudokuCell[][] {
  const g = createEmptyGrid(SIZE)
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) g[r][c].value = ((r * SIZE + c) % SIZE) + 1
  return g
}

const move = (v: number, by: 'host' | 'guest', at: number, hint = false): CoopMove =>
  hint ? { v, by, at, hint: true } : { v, by, at }

describe('hücre anahtarı', () => {
  it('"satır-sütun" üretir ve geri okur', () => {
    expect(cellKey(3, 4)).toBe('3-4')
    expect(parseCellKey('3-4')).toEqual({ r: 3, c: 4 })
    expect(parseCellKey('0-0')).toEqual({ r: 0, c: 0 })
  })

  it('geçersiz anahtarı reddeder', () => {
    expect(parseCellKey('3.4')).toBeNull()
    expect(parseCellKey('a-b')).toBeNull()
    expect(parseCellKey('')).toBeNull()
    expect(parseCellKey('1-')).toBeNull()
  })
})

describe('applyMoves — ortak tahta', () => {
  it('hamleleri boş hücrelere uygular, verilen (sabit) hücrelere dokunmaz', () => {
    const base = gridWith([[0, 0, 5]])
    const moves: CoopMoves = {
      '0-0': move(9, 'host', 1), // sabit hücre: yok sayılmalı
      '1-2': move(7, 'guest', 2),
    }
    const out = applyMoves(base, moves)
    expect(out[0][0].value).toBe(5)
    expect(out[1][2].value).toBe(7)
    // Kaynak tahta değişmemeli (saf fonksiyon)
    expect(base[1][2].value).toBe(0)
  })

  it('geçersiz anahtar/değerleri atlar', () => {
    const base = gridWith()
    const moves = {
      'x-y': move(3, 'host', 1),
      '20-20': move(3, 'host', 1),
      '2-2': move(0, 'host', 1), // 0 = boş
      '3-3': move(99, 'host', 1),
    } as unknown as CoopMoves
    const out = applyMoves(base, moves)
    const filled = out.flat().filter((c) => c.value !== 0)
    expect(filled).toHaveLength(0)
  })

  it('aynı hücreye iki hamle yazıldıysa sunucudaki son hâli (haritadaki değer) geçerlidir', () => {
    // Firestore tek bir değer tutar; "son yazan kazanır" sunucu tarafında oluşur.
    const out = applyMoves(gridWith(), { '4-4': move(6, 'guest', 20) })
    expect(out[4][4].value).toBe(6)
  })
})

describe('sahiplik ve sayaçlar', () => {
  const moves: CoopMoves = {
    '0-1': move(3, 'host', 10),
    '0-2': move(4, 'guest', 11),
    '5-5': move(9, 'host', 12, true), // ipucu
  }

  it('hücreyi kimin doldurduğunu söyler', () => {
    expect(ownerOf(moves, 0, 1)).toBe('host')
    expect(ownerOf(moves, 0, 2)).toBe('guest')
    expect(ownerOf(moves, 7, 7)).toBeNull()
    expect(moveAt(moves, 0, 1)?.v).toBe(3)
  })

  it('oyuncu başına doldurulan hücreyi sayar', () => {
    expect(filledBySide(moves, 'host')).toBe(2)
    expect(filledBySide(moves, 'guest')).toBe(1)
  })

  it('doğru doldurulmuş hücreyi sayar (verilenler hariç)', () => {
    const solution = solvedGrid()
    const grid = gridWith([[0, 0, ((0 * SIZE + 0) % SIZE) + 1]])
    grid[1][1].value = solution[1][1].value // doğru
    grid[2][2].value = ((solution[2][2].value % SIZE) + 1) // yanlış
    expect(correctCount(grid, solution)).toBe(1)
  })

  it('taraf yardımcıları', () => {
    expect(otherSide('host')).toBe('guest')
    expect(otherSide('guest')).toBe('host')
  })
})

describe('geri al / sil — yalnızca kendi hücrelerim', () => {
  const moves: CoopMoves = {
    '0-1': move(3, 'host', 100),
    '2-2': move(5, 'guest', 200),
    '3-3': move(7, 'host', 300),
    '4-4': move(9, 'host', 400, true), // ipucu: geri alınamaz
  }

  it('kendi son (ipucu olmayan) hamlesini bulur', () => {
    expect(lastUndoableMove(moves, 'host')).toBe('3-3')
    expect(lastUndoableMove(moves, 'guest')).toBe('2-2')
  })

  it('ipucu hamlesi geri alınmaz; başka hamle yoksa null döner', () => {
    const onlyHint: CoopMoves = { '4-4': move(9, 'host', 400, true) }
    expect(lastUndoableMove(onlyHint, 'host')).toBeNull()
  })

  it('hiç hamlesi olmayan oyuncu için null', () => {
    expect(lastUndoableMove({ '0-1': move(3, 'host', 100) }, 'guest')).toBeNull()
  })

  it('silebilmek için hücrenin sahibi olmak gerekir', () => {
    const grid = gridWith()
    grid[0][1].value = 3
    grid[2][2].value = 5
    grid[6][6].value = 1
    expect(canErase(moves, 'host', grid, 0, 1)).toBe(true)
    expect(canErase(moves, 'guest', grid, 0, 1)).toBe(false) // arkadaşımın hücresi
    expect(canErase(moves, 'host', grid, 2, 2)).toBe(false) // arkadaşımın hücresi
    expect(canErase(moves, 'host', grid, 6, 6)).toBe(false) // sahibi yok
  })

  it('sabit (verilen) hücre ve boş hücre silinemez', () => {
    const grid = gridWith([[0, 1, 3]])
    expect(canErase({ '0-1': move(3, 'host', 1) }, 'host', grid, 0, 1)).toBe(false)
    expect(canErase(moves, 'host', gridWith(), 8, 8)).toBe(false)
  })
})

describe('çakışma uyarısı — son yazan kazanır', () => {
  const t0 = 1_000_000
  it('arkadaşım benim hücremi farklı bir sayıyla değiştirdiyse uyarır', () => {
    const key = detectConflict({ '1-1': { v: 4, at: t0 } }, { '1-1': move(7, 'guest', t0 + 50) }, 'host', 6000, t0 + 100)
    expect(key).toBe('1-1')
  })

  it('aynı sayı yazıldıysa uyarı yok (çakışma değil)', () => {
    const key = detectConflict({ '1-1': { v: 4, at: t0 } }, { '1-1': move(4, 'guest', t0 + 50) }, 'host', 6000, t0 + 100)
    expect(key).toBeNull()
  })

  it('hücre hâlâ benimse uyarı yok', () => {
    const key = detectConflict({ '1-1': { v: 4, at: t0 } }, { '1-1': move(4, 'host', t0 + 50) }, 'host', 6000, t0 + 100)
    expect(key).toBeNull()
  })

  it('eski yazmalar için uyarı verilmez (pencere dışı)', () => {
    const key = detectConflict({ '1-1': { v: 4, at: t0 } }, { '1-1': move(7, 'guest', t0 + 50) }, 'host', 6000, t0 + 9000)
    expect(key).toBeNull()
  })

  it('arkadaşımın hücresini ben ezdiysem ben uyarı almam', () => {
    const key = detectConflict({ '1-1': { v: 4, at: t0 } }, { '9-9': move(1, 'guest', t0 + 50) }, 'host', 6000, t0 + 100)
    expect(key).toBeNull()
  })
})

describe('yanlış hamle ve süre', () => {
  const solution = solvedGrid()

  it('en son yapılan yanlış hamlenin hücresini bulur (iki oyuncu aynı hücreyi görsün)', () => {
    const moves: CoopMoves = {
      '0-1': move(solution[0][1].value, 'host', 10), // doğru
      '2-2': move(((solution[2][2].value % SIZE) + 1), 'guest', 20), // yanlış
      '5-6': move(((solution[5][6].value % SIZE) + 1), 'host', 30), // yanlış (daha yeni)
    }
    expect(latestWrongMove(moves, solution)).toEqual({ r: 5, c: 6 })
  })

  it('hiç yanlış yoksa null', () => {
    expect(latestWrongMove({ '0-1': move(solution[0][1].value, 'host', 10) }, solution)).toBeNull()
  })

  it('süre odadaki başlangıç anından hesaplanır', () => {
    expect(elapsedSeconds(1000, 1000 + 5000)).toBe(5)
    expect(elapsedSeconds(0, 999999)).toBe(0) // oyun başlamadı
    expect(elapsedSeconds(5000, 1000)).toBe(0) // saat kayması: eksiye düşmez
  })
})

describe('bitiş ve ortak puan', () => {
  const base = {
    gridSize: 9,
    difficulty: 'ORTA' as Difficulty,
    hintsLeft: COOP_HINTS,
    startedAt: 10_000,
  }

  it('3. hatada kayıp (puan 0)', () => {
    const c = concludeGame({ ...base, grid: gridWith(), solution: solvedGrid(), mistakes: COOP_MISTAKES, now: 70_000 })
    expect(c).toEqual({ outcome: 'lost', timeSeconds: 60, hintsUsed: 0, score: 0 })
  })

  it('tahta dolup çözümle eşleşince kazanç; puan süre ve ipucuna göre', () => {
    const solution = solvedGrid()
    const c = concludeGame({ ...base, grid: solution, solution, mistakes: 0, hintsLeft: 1, now: 130_000 })
    expect(c).not.toBeNull()
    expect(c?.outcome).toBe('won')
    expect(c?.timeSeconds).toBe(120)
    expect(c?.hintsUsed).toBe(2)
    expect(c?.score).toBe(winScore(9, 'ORTA', 120, 2))
  })

  it('tahta dolu ama yanlışsa oyun bitmez', () => {
    const solution = solvedGrid()
    const grid = solvedGrid()
    grid[3][3].value = ((grid[3][3].value % SIZE) + 1)
    const c = concludeGame({ ...base, grid, solution, mistakes: 1, now: 130_000 })
    expect(c).toBeNull()
  })

  it('tahta tam dolmadan bitmez', () => {
    const c = concludeGame({ ...base, grid: gridWith(), solution: solvedGrid(), mistakes: 0, now: 130_000 })
    expect(c).toBeNull()
  })
})

describe('oda belgesini okuma', () => {
  const doc = {
    mode: 'coop',
    status: 'playing',
    seed: 12345,
    gridSize: 9,
    difficulty: 'ZOR',
    startedAt: 1000,
    moves: {
      '0-1': { v: 3, by: 'host', at: 10 },
      '0-2': { v: 9, by: 'guest', at: 11, hint: true },
      '0-3': { v: 99, by: 'host', at: 12 }, // boyut dışı: atılır
      '0-4': { v: 3, by: 'x', at: 13 }, // geçersiz taraf: atılır
      '30-30': { v: 3, by: 'host', at: 14 }, // tahta dışı: atılır
    },
    mistakes: 2,
    hintsLeft: 2,
    cursors: { host: { r: 3, c: 4, at: 20 }, guest: { r: 100, c: 0, at: 21 } },
    host: { uid: 'u1', name: 'Ali', photo: null, seen: 100, color: '#111111' },
    guest: { uid: 'u2', name: 'Veli', photo: 'https://x/y.png', seen: 200, color: '#222222' },
    outcome: null,
    finishedAt: 0,
    timeSeconds: 0,
    score: 0,
  }

  it('geçerli belgeyi okur', () => {
    const room = parseCoopRoom(doc, 'ABCD')
    expect(room).not.toBeNull()
    expect(room!.code).toBe('ABCD')
    expect(room!.mode).toBe('coop')
    expect(room!.status).toBe('playing')
    expect(room!.difficulty).toBe('ZOR')
    expect(room!.host.name).toBe('Ali')
    expect(room!.guest?.name).toBe('Veli')
    expect(room!.mistakes).toBe(2)
    expect(room!.hintsLeft).toBe(2)
  })

  it('geçersiz hamleleri ve imleçleri ayıklar', () => {
    const room = parseCoopRoom(doc, 'ABCD')!
    expect(Object.keys(room.moves).sort()).toEqual(['0-1', '0-2'])
    expect(room.moves['0-2'].hint).toBe(true)
    expect(room.cursors.host).toEqual({ r: 3, c: 4, at: 20 })
    expect(room.cursors.guest).toBeNull()
  })

  it('düello odasını (mode yok/farklı) ortak çözüm saymaz', () => {
    expect(parseCoopRoom({ ...doc, mode: 'duel' }, 'ABCD')).toBeNull()
    expect(parseCoopRoom({ ...doc, mode: undefined }, 'ABCD')).toBeNull()
  })

  it('bozuk belgeyi reddeder', () => {
    expect(parseCoopRoom(null, 'ABCD')).toBeNull()
    expect(parseCoopRoom('x', 'ABCD')).toBeNull()
    expect(parseCoopRoom({ mode: 'coop' }, 'ABCD')).toBeNull() // host yok
    expect(parseCoopRoom({ mode: 'coop', host: { name: 'x' } }, 'ABCD')).toBeNull() // uid yok
  })

  it('eksik/aykırı alanlarda güvenli varsayılanlar kullanır', () => {
    const room = parseCoopRoom(
      { mode: 'coop', host: { uid: 'u1' }, hintsLeft: 99, mistakes: -5, gridSize: 6, status: 'yok' },
      'WXYZ',
    )!
    expect(room.gridSize).toBe(6)
    expect(room.difficulty).toBe('ORTA')
    expect(room.status).toBe('waiting')
    expect(room.hintsLeft).toBe(COOP_HINTS) // üstten kırpılır
    expect(room.mistakes).toBe(0) // alttan kırpılır
    expect(room.host.color).toBe(COOP_COLORS.host) // renk yoksa varsayılan
  })

  it('taraf/oyuncu yardımcıları odadan doğru cevap verir', () => {
    const room = parseCoopRoom(doc, 'ABCD')!
    expect(sideOf(room, 'u1')).toBe('host')
    expect(sideOf(room, 'u2')).toBe('guest')
    expect(sideOf(room, 'u3')).toBeNull()
    expect(sideOf(room, null)).toBeNull()
    expect(playerOf(room, 'host')?.name).toBe('Ali')
    expect(playerOf(room, 'guest')?.name).toBe('Veli')
  })
})
