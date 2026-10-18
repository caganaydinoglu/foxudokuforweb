import { describe, expect, it } from 'vitest'
import {
  boxDims,
  cloneGrid,
  countSolutions,
  createEmptyGrid,
  formatTime,
  generateSudoku,
  isBoardFull,
  isValidAt,
  loseScore,
  matchesSolution,
  removeCountFor,
  seededRng,
  winBadge,
  winScore,
  type Difficulty,
  type SudokuCell,
} from './sudoku'

const DIFFICULTIES: Difficulty[] = ['KOLAY', 'ORTA', 'ZOR']

const toValues = (grid: SudokuCell[][]): number[][] => grid.map((row) => row.map((c) => c.value))

// Üretimdeki `countSolutions`tan bağımsız, sıfırdan yazılmış çözüm sayacı.
// Üretilen bulmacanın gerçekten tek çözümlü olduğunu doğrulamak için kullanılır.
function solveAll(grid: SudokuCell[][], limit = 2): { count: number; first: number[][] | null } {
  const size = grid.length
  const { boxWidth, boxHeight } = boxDims(size)
  const g = toValues(grid)
  const solutions: number[][][] = []

  const valid = (row: number, col: number, num: number): boolean => {
    for (let c = 0; c < size; c++) if (g[row][c] === num) return false
    for (let r = 0; r < size; r++) if (g[r][col] === num) return false
    const sr = Math.floor(row / boxHeight) * boxHeight
    const sc = Math.floor(col / boxWidth) * boxWidth
    for (let r = sr; r < sr + boxHeight; r++)
      for (let c = sc; c < sc + boxWidth; c++) if (g[r][c] === num) return false
    return true
  }

  const solve = (): boolean => {
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (g[row][col] !== 0) continue
        for (let num = 1; num <= size; num++) {
          if (!valid(row, col, num)) continue
          g[row][col] = num
          if (solve()) return true
          g[row][col] = 0
        }
        return false
      }
    }
    solutions.push(g.map((r) => [...r]))
    return solutions.length >= limit
  }

  solve()
  return { count: solutions.length, first: solutions[0] ?? null }
}

describe('generateSudoku', () => {
  for (const size of [6, 9]) {
    for (const difficulty of DIFFICULTIES) {
      it(`${size}x${size} / ${difficulty}: tek çözümlü ve dönen çözümle tutarlı`, () => {
        const seed = 1000 + size * 10 + DIFFICULTIES.indexOf(difficulty)
        const { puzzle, solution } = generateSudoku(size, difficulty, seed)
        const puz = toValues(puzzle)
        const sol = toValues(solution)

        // Sabit (dolu) hücreler çözümle birebir aynı olmalı.
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            if (puz[r][c] !== 0) expect(puz[r][c]).toBe(sol[r][c])
          }
        }

        // Bulmaca en az bir boş hücre içermeli (yoksa bulmaca değil, çözümdür).
        const empties = puz.flat().filter((v) => v === 0).length
        expect(empties).toBeGreaterThan(0)

        // Bağımsız sayaç: tam olarak tek çözüm ve o çözüm dönen çözüme eşit.
        const { count, first } = solveAll(puzzle, 2)
        expect(count).toBe(1)
        expect(first).toEqual(sol)

        // Üretimdeki sayaç da aynı sonucu vermeli.
        expect(countSolutions(puzzle, size, 2)).toBe(1)
      }, 30_000)
    }
  }

  it('aynı tohum aynı bulmacayı üretir', () => {
    const a = generateSudoku(9, 'ORTA', 424_242)
    const b = generateSudoku(9, 'ORTA', 424_242)
    expect(toValues(a.puzzle)).toEqual(toValues(b.puzzle))
    expect(toValues(a.solution)).toEqual(toValues(b.solution))
  }, 30_000)

  it('farklı tohumlar farklı bulmaca üretir', () => {
    const a = generateSudoku(9, 'ORTA', 1)
    const b = generateSudoku(9, 'ORTA', 2)
    expect(toValues(a.solution)).not.toEqual(toValues(b.solution))
  }, 30_000)

  it('verilen hücreler isFixed olarak işaretlenir', () => {
    const { puzzle } = generateSudoku(6, 'KOLAY', 77)
    for (const row of puzzle) {
      for (const cell of row) {
        expect(cell.isFixed).toBe(cell.value !== 0)
      }
    }
  }, 30_000)
})

describe('seededRng', () => {
  it('aynı tohumda aynı diziyi üretir ve [0,1) aralığında kalır', () => {
    const a = seededRng(7)
    const b = seededRng(7)
    const seqA = Array.from({ length: 50 }, () => a())
    const seqB = Array.from({ length: 50 }, () => b())
    expect(seqA).toEqual(seqB)
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
    // Sabit bir değere saplanmamalı.
    expect(new Set(seqA).size).toBeGreaterThan(10)
  })

  it('farklı tohum farklı dizi verir', () => {
    const a = seededRng(1)
    const b = seededRng(2)
    expect(Array.from({ length: 10 }, () => a())).not.toEqual(Array.from({ length: 10 }, () => b()))
  })
})

describe('createEmptyGrid / cloneGrid', () => {
  it('istenen boyutta boş ve bağımsız kopya üretir', () => {
    const g = createEmptyGrid(9)
    expect(g).toHaveLength(9)
    expect(g[0]).toHaveLength(9)
    expect(isBoardFull(g)).toBe(false)
    const copy = cloneGrid(g)
    copy[0][0].value = 9
    expect(g[0][0].value).toBe(0)
  })
})

describe('boxDims', () => {
  it('9x9 için 3x3, 6x6 için 3x2', () => {
    expect(boxDims(9)).toEqual({ boxWidth: 3, boxHeight: 3 })
    expect(boxDims(6)).toEqual({ boxWidth: 3, boxHeight: 2 })
  })
})

describe('isValidAt', () => {
  it('boş tahtada her değer geçerlidir', () => {
    const g = createEmptyGrid(9)
    expect(isValidAt(g, 9, 0, 0, 5)).toBe(true)
    expect(isValidAt(g, 9, 8, 8, 9)).toBe(true)
  })

  it('9x9: satır, sütun ve kutu çakışmasını yakalar', () => {
    const row = createEmptyGrid(9)
    row[0][1].value = 5
    expect(isValidAt(row, 9, 0, 0, 5)).toBe(false)

    const col = createEmptyGrid(9)
    col[1][0].value = 7
    expect(isValidAt(col, 9, 0, 0, 7)).toBe(false)

    const box = createEmptyGrid(9)
    box[1][1].value = 3
    expect(isValidAt(box, 9, 0, 0, 3)).toBe(false)

    const otherBox = createEmptyGrid(9)
    otherBox[3][3].value = 3
    expect(isValidAt(otherBox, 9, 0, 0, 3)).toBe(true)
  })

  it('6x6: kutu düzeni 3x2 olduğu için dikey komşu kutuya komşudur', () => {
    const sameBox = createEmptyGrid(6)
    sameBox[1][2].value = 4
    expect(isValidAt(sameBox, 6, 0, 0, 4)).toBe(false) // satır 0-1 aynı kutu

    const belowBox = createEmptyGrid(6)
    belowBox[2][3].value = 4
    expect(isValidAt(belowBox, 6, 0, 0, 4)).toBe(true) // satır 2-3 ayrı kutu
  })
})

describe('isBoardFull / matchesSolution', () => {
  it('dolu tahtayı tanır', () => {
    const g = createEmptyGrid(6)
    expect(isBoardFull(g)).toBe(false)
    for (const row of g) for (const cell of row) cell.value = 1
    expect(isBoardFull(g)).toBe(true)
  })

  it('çözümle eşleşmeyi kontrol eder', () => {
    const board = createEmptyGrid(6)
    board[0][0].value = 1
    const solution = cloneGrid(board)
    expect(matchesSolution(board, solution)).toBe(true)
    solution[0][0].value = 2
    expect(matchesSolution(board, solution)).toBe(false)
  })
})

describe('formatTime', () => {
  it('dakika:saniye biçiminde iki haneli gösterir', () => {
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(65)).toBe('01:05')
    expect(formatTime(3599)).toBe('59:59')
  })
})

describe('winScore (Taban - Zaman*2 - İpucu*15, en az 100)', () => {
  it('zorluk/boyut taban değerleri', () => {
    expect(winScore(9, 'KOLAY', 0, 0)).toBe(1000)
    expect(winScore(6, 'KOLAY', 0, 0)).toBe(500)
    expect(winScore(9, 'ORTA', 0, 0)).toBe(2000)
    expect(winScore(6, 'ORTA', 0, 0)).toBe(1000)
    expect(winScore(9, 'ZOR', 0, 0)).toBe(3000)
    expect(winScore(6, 'ZOR', 0, 0)).toBe(1500)
  })

  it('formülü uygular', () => {
    expect(winScore(9, 'ORTA', 100, 2)).toBe(2000 - 100 * 2 - 2 * 15)
    expect(winScore(6, 'KOLAY', 50, 1)).toBe(500 - 50 * 2 - 1 * 15)
  })

  it('alt sınır 100 puandır', () => {
    expect(winScore(9, 'KOLAY', 99_999, 0)).toBe(100)
    expect(winScore(6, 'KOLAY', 1000, 10)).toBe(100)
  })
})

describe('loseScore', () => {
  it('zorluk ve boyuta göre negatif puan döner', () => {
    expect(loseScore(6, 'KOLAY')).toBe(-300)
    expect(loseScore(9, 'KOLAY')).toBe(-200)
    expect(loseScore(6, 'ORTA')).toBe(-150)
    expect(loseScore(9, 'ORTA')).toBe(-100)
    expect(loseScore(6, 'ZOR')).toBe(-50)
    expect(loseScore(9, 'ZOR')).toBe(-25)
  })
})

describe('winBadge', () => {
  it('hızlı ve ipucusuz oyun "Hızlı Zekâ"', () => {
    expect(winBadge(179, 0, 'KOLAY')).toBe('Hızlı Zekâ')
  })

  it('ipucusuz (yavaş) oyun "Kusursuz Seçim"', () => {
    expect(winBadge(500, 0, 'KOLAY')).toBe('Kusursuz Seçim')
  })

  it('ZOR ve 300 saniyenin altında "Sudoku Ustası"', () => {
    expect(winBadge(200, 1, 'ZOR')).toBe('Sudoku Ustası')
    expect(winBadge(100, 2, 'ZOR')).toBe('Sudoku Ustası')
  })

  it('aksi halde "Tamamlandı"', () => {
    expect(winBadge(400, 1, 'ZOR')).toBe('Tamamlandı')
    expect(winBadge(200, 1, 'ORTA')).toBe('Tamamlandı')
  })
})

describe('removeCountFor', () => {
  it('her zorluk için silinecek hücre aralığını döner', () => {
    const low = () => 0
    const high = () => 0.999_999
    expect(removeCountFor(9, 'KOLAY', low)).toBe(30)
    expect(removeCountFor(9, 'KOLAY', high)).toBe(40)
    expect(removeCountFor(9, 'ORTA', low)).toBe(41)
    expect(removeCountFor(9, 'ORTA', high)).toBe(50)
    expect(removeCountFor(9, 'ZOR', low)).toBe(51)
    expect(removeCountFor(9, 'ZOR', high)).toBe(60)
    expect(removeCountFor(6, 'KOLAY', low)).toBe(10)
    expect(removeCountFor(6, 'KOLAY', high)).toBe(14)
    expect(removeCountFor(6, 'ORTA', low)).toBe(15)
    expect(removeCountFor(6, 'ORTA', high)).toBe(17)
    expect(removeCountFor(6, 'ZOR', low)).toBe(18)
    expect(removeCountFor(6, 'ZOR', high)).toBe(22)
  })
})
