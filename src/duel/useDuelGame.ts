// Düello oyun mantığı — anasayfadaki useSudokuGame'e dokunmadan, aynı kurallarla
// (3 hata, 3 ipucu, geri al/sil, süre) düelloya özel izole bir motor.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  cloneGrid,
  generateSudoku,
  isBoardFull,
  matchesSolution,
  winScore,
  type Difficulty,
  type SudokuCell,
} from '../domain/sudoku'

export interface DuelGameState {
  /** Bu tahtanın ait olduğu tohum — tur değişiminde eski durumu ayırt etmek için. */
  seed: number
  board: SudokuCell[][]
  solution: SudokuCell[][]
  gridSize: number
  difficulty: Difficulty
  selectedRow: number
  selectedCol: number
  errorRow: number
  errorCol: number
  hintsRemaining: number
  hintsTotal: number
  mistakeLimit: number
  mistakes: number
  timeElapsed: number
  outcome: 'playing' | 'won' | 'lost'
  score: number
  history: SudokuCell[][][]
}

export const DUEL_HINTS = 3
export const DUEL_MISTAKES = 3

export interface DuelFinishPayload {
  won: boolean
  timeSeconds: number
  score: number
}

export function useDuelGame(opts: {
  seed: number | null
  gridSize: number
  difficulty: Difficulty
  /** Geri sayım bitince true olur; süre o zaman işlemeye başlar. */
  active: boolean
  onFinish: (payload: DuelFinishPayload) => void
  onProgress?: (progress: { filled: number; total: number; mistakes: number }) => void
}) {
  const { seed, gridSize, difficulty, active } = opts
  const finishRef = useRef(opts.onFinish)
  finishRef.current = opts.onFinish
  const progressRef = useRef(opts.onProgress)
  progressRef.current = opts.onProgress

  const puzzle = useMemo(() => {
    if (seed === null) return null
    return generateSudoku(gridSize, difficulty, seed)
  }, [seed, gridSize, difficulty])

  const [state, setState] = useState<DuelGameState | null>(null)
  const timerRef = useRef<number | null>(null)
  const startAtRef = useRef<number>(0)
  const finishedRef = useRef(false)

  // Yeni bulmaca (veya rövanş) geldiğinde tahtayı kur
  useEffect(() => {
    finishedRef.current = false
    if (!puzzle) {
      setState(null)
      return
    }
    setState({
      seed: seed as number,
      board: cloneGrid(puzzle.puzzle),
      solution: puzzle.solution,
      gridSize,
      difficulty,
      selectedRow: -1,
      selectedCol: -1,
      errorRow: -1,
      errorCol: -1,
      hintsRemaining: DUEL_HINTS,
      hintsTotal: DUEL_HINTS,
      mistakeLimit: DUEL_MISTAKES,
      mistakes: 0,
      timeElapsed: 0,
      outcome: 'playing',
      score: 0,
      history: [],
    })
  }, [puzzle, gridSize, difficulty, seed])

  // Süre: duvar saati üzerinden hesaplanır (setInterval biriktirmesi değil) — sekme arkada
  // kalınca da doğru kalır ve sekmeye dönüldüğü an atlar.
  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (!active) return
    // Aktif olduğundaki süre: state'te birikmiş süre (rövanş sonrası sıfırdan başlar).
    startAtRef.current = Date.now() - (state?.timeElapsed ?? 0) * 1000
    const tick = () => {
      setState((s) => {
        if (!s || s.outcome !== 'playing') return s
        const elapsed = Math.floor((Date.now() - startAtRef.current) / 1000)
        if (elapsed <= s.timeElapsed) return s
        return { ...s, timeElapsed: elapsed }
      })
    }
    tick()
    timerRef.current = window.setInterval(tick, 500)
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [active]) // eslint-disable-line react-hooks/exhaustive-deps

  // Rakip ilerlemesi: benim doldurduğum hücre sayısı + hata sayısı
  // (verilen/sabit hücreler ilerleme sayılmaz, yoksa çubuk baştan yarı dolu görünür)
  useEffect(() => {
    if (!state || !progressRef.current) return
    const total = state.gridSize * state.gridSize
    const givens = state.board.flat().filter((c) => c.isFixed).length
    // İlerleme: yalnızca DOĞRU yerleştirilen (çözümle eşleşen) hücreler sayılır;
    // yanlış bir sayı ilerleme olarak sayılmaz, aksi halde çubuk aldatıcı dolardı.
    const solFlat = state.solution.flat()
    const filled = state.board.flat().filter((c, i) => !c.isFixed && c.value !== 0 && c.value === solFlat[i]?.value).length
    progressRef.current({ filled, total: total - givens, mistakes: state.mistakes })
  }, [state])

  // Oyun bitti bilgisini durumdan okuyup DİŞARIYA (sunucuya) bir effect ile
  // bildiriyoruz: setState güncelleyicisinin içinde yan etki yapmıyoruz.
  // `state.seed !== seed` kontrolü, yeni tur geldiğinde elde kalan eski turun
  // "bitti" durumunun yanlışlıkla bildirilmesini engeller.
  useEffect(() => {
    if (!state || seed === null || state.seed !== seed || state.outcome === 'playing') return
    if (finishedRef.current) return
    finishedRef.current = true
    finishRef.current({
      won: state.outcome === 'won',
      timeSeconds: state.timeElapsed,
      score: state.score,
    })
  }, [state, seed])

  const selectCell = useCallback((r: number, c: number) => {
    setState((s) => (s && s.outcome === 'playing' ? { ...s, selectedRow: r, selectedCol: c, errorRow: -1, errorCol: -1 } : s))
  }, [])

  const undo = useCallback(() => {
    setState((s) => {
      if (!s || s.outcome !== 'playing' || s.history.length === 0) return s
      const prev = s.history[s.history.length - 1]
      return { ...s, board: cloneGrid(prev), history: s.history.slice(0, -1), errorRow: -1, errorCol: -1 }
    })
  }, [])

  const erase = useCallback(() => {
    setState((s) => {
      if (!s || s.outcome !== 'playing' || s.selectedRow < 0) return s
      if (s.board[s.selectedRow][s.selectedCol].isFixed) return s
      const next = cloneGrid(s.board)
      next[s.selectedRow][s.selectedCol].value = 0
      return { ...s, board: next, history: [...s.history, cloneGrid(s.board)], errorRow: -1, errorCol: -1 }
    })
  }, [])

  const inputNumber = useCallback(
    (num: number) => {
      setState((s) => {
        if (!s || s.outcome !== 'playing' || s.selectedRow < 0) return s
        if (s.board[s.selectedRow][s.selectedCol].isFixed) return s
        const correct = s.solution[s.selectedRow][s.selectedCol].value
        if (num !== correct) {
          const next = cloneGrid(s.board)
          next[s.selectedRow][s.selectedCol].value = num
          const mistakes = s.mistakes + 1
          if (mistakes >= s.mistakeLimit) {
            return { ...s, board: next, mistakes, outcome: 'lost', errorRow: s.selectedRow, errorCol: s.selectedCol }
          }
          return {
            ...s,
            board: next,
            errorRow: s.selectedRow,
            errorCol: s.selectedCol,
            mistakes,
            history: [...s.history, cloneGrid(s.board)],
          }
        }
        const next = cloneGrid(s.board)
        next[s.selectedRow][s.selectedCol].value = num
        if (!(isBoardFull(next) && matchesSolution(next, s.solution))) {
          return { ...s, board: next, errorRow: -1, errorCol: -1, history: [...s.history, cloneGrid(s.board)] }
        }
        const hintsUsed = s.hintsTotal - s.hintsRemaining
        const score = winScore(s.gridSize, s.difficulty, s.timeElapsed, hintsUsed)
        return { ...s, board: next, errorRow: -1, errorCol: -1, history: [...s.history, cloneGrid(s.board)], outcome: 'won', score }
      })
    },
    [],
  )

  const useHint = useCallback(() => {
    setState((s) => {
      if (!s || s.outcome !== 'playing' || s.selectedRow < 0 || s.hintsRemaining <= 0) return s
      const cell = s.board[s.selectedRow][s.selectedCol]
      if (cell.isFixed || cell.value !== 0) return s
      const next = cloneGrid(s.board)
      next[s.selectedRow][s.selectedCol].value = s.solution[s.selectedRow][s.selectedCol].value
      const hintsRemaining = s.hintsRemaining - 1
      if (!(isBoardFull(next) && matchesSolution(next, s.solution))) {
        return { ...s, board: next, hintsRemaining, errorRow: -1, errorCol: -1, history: [...s.history, cloneGrid(s.board)] }
      }
      const hintsUsed = s.hintsTotal - hintsRemaining
      const score = winScore(s.gridSize, s.difficulty, s.timeElapsed, hintsUsed)
      return {
        ...s,
        board: next,
        hintsRemaining,
        errorRow: -1,
        errorCol: -1,
        history: [...s.history, cloneGrid(s.board)],
        outcome: 'won',
        score,
      }
    })
  }, [])

  const filledCount = useMemo(() => (state ? state.board.flat().filter((c) => c.value !== 0).length : 0), [state])

  return { state, puzzle, filledCount, selectCell, undo, erase, inputNumber, useHint }
}
