import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  cloneGrid,
  generateSudoku,
  isBoardFull,
  loseScore,
  matchesSolution,
  winBadge,
  winScore,
  type Difficulty,
  type SudokuCell,
} from '../domain/sudoku'
import { insertStat, loadStats, streakBadgeOverride, type GameStat } from '../store/stats'
import { consumeBuffs, resolveStreak } from '../store/wallet'

export interface PlayingState {
  gameId: number
  board: SudokuCell[][]
  solution: SudokuCell[][]
  gridSize: number
  difficulty: Difficulty
  selectedRow: number
  selectedCol: number
  hintsRemaining: number
  hintsTotal: number
  mistakeLimit: number
  scoreMult: number
  freeHints: number
  timeElapsed: number
  gameWon: boolean
  gameLost: boolean
  score: number
  badge: string | null
  mistakes: number
  errorRow: number
  errorCol: number
  history: SudokuCell[][][]
}

/** Buluta yüklenecek bitmiş oyun kaydı (local id'siz). */
export type SavedStat = Omit<GameStat, 'id'>

function randomSize(): number {
  return Math.random() < 0.5 ? 6 : 9
}

function randomDifficulty(): Difficulty {
  return (['KOLAY', 'ORTA', 'ZOR'] as Difficulty[])[Math.floor(Math.random() * 3)]
}

export function useSudokuGame(onStatSaved?: (s: SavedStat) => void) {
  const [state, setState] = useState<PlayingState | null>(null)
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<GameStat[]>(() => loadStats())
  const timerRef = useRef<number | null>(null)
  const gameIdRef = useRef(0)
  const savedRef = useRef(onStatSaved)
  savedRef.current = onStatSaved

  const streakInfo = useMemo(() => resolveStreak(stats), [stats])
  const streak = streakInfo.streak
  const freezes = streakInfo.freezes

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const startTimer = useCallback(() => {
    stopTimer()
    timerRef.current = window.setInterval(() => {
      setState((s) => (s && !s.gameWon && !s.gameLost ? { ...s, timeElapsed: s.timeElapsed + 1 } : s))
    }, 1000)
  }, [])

  // Android'deki gibi: her yeni oyun rastgele boyut + rastgele zorluk
  const startNewGame = useCallback(() => {
    setLoading(true)
    stopTimer()
    // Üretim bir kare donmasın diye bir sonraki tick'te yap
    window.setTimeout(() => {
      const size = randomSize()
      const difficulty = randomDifficulty()
      const { puzzle, solution } = generateSudoku(size, difficulty)
      gameIdRef.current += 1
      const buffs = consumeBuffs()
      if (buffs.opener) {
        // Açılış hediyesi: rastgele 2 boş hücreyi çözümlü aç
        const empties: [number, number][] = []
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            if (puzzle[r][c].value === 0) empties.push([r, c])
          }
        }
        for (let i = empties.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[empties[i], empties[j]] = [empties[j], empties[i]]
        }
        for (const [r, c] of empties.slice(0, 2)) {
          puzzle[r][c].value = solution[r][c].value
        }
      }
      setState({
        gameId: gameIdRef.current,
        board: puzzle,
        solution,
        gridSize: size,
        difficulty,
        selectedRow: -1,
        selectedCol: -1,
        hintsRemaining: buffs.hintsStart,
        hintsTotal: buffs.hintsStart,
        mistakeLimit: buffs.mistakeLimit,
        scoreMult: buffs.scoreMult,
        freeHints: buffs.freeHints,
        timeElapsed: 0,
        gameWon: false,
        gameLost: false,
        score: 0,
        badge: null,
        mistakes: 0,
        errorRow: -1,
        errorCol: -1,
        history: [],
      })
      setLoading(false)
      startTimer()
    }, 30)
  }, [startTimer])

  useEffect(() => {
    startNewGame()
    return stopTimer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const selectCell = useCallback((r: number, c: number) => {
    setState((s) => (s && !s.gameWon && !s.gameLost ? { ...s, selectedRow: r, selectedCol: c, errorRow: -1, errorCol: -1 } : s))
  }, [])

  const undo = useCallback(() => {
    setState((s) => {
      if (!s || s.gameWon || s.gameLost || s.history.length === 0) return s
      const prev = s.history[s.history.length - 1]
      return { ...s, board: cloneGrid(prev), history: s.history.slice(0, -1), errorRow: -1, errorCol: -1 }
    })
  }, [])

  const erase = useCallback(() => {
    setState((s) => {
      if (!s || s.gameWon || s.gameLost || s.selectedRow < 0) return s
      if (s.board[s.selectedRow][s.selectedCol].isFixed) return s
      const next = cloneGrid(s.board)
      next[s.selectedRow][s.selectedCol].value = 0
      return { ...s, board: next, history: [...s.history, cloneGrid(s.board)], errorRow: -1, errorCol: -1 }
    })
  }, [])

  const persistFinished = (
    payload: Omit<GameStat, 'id' | 'timestamp'>,
  ): GameStat[] => {
    const timestamp = Date.now()
    const updated = insertStat({ ...payload, timestamp })
    setStats(updated)
    savedRef.current?.({ ...payload, timestamp })
    return updated
  }

  const inputNumber = useCallback((num: number) => {
    setState((s) => {
      if (!s || s.gameWon || s.gameLost || s.selectedRow < 0) return s
      if (s.board[s.selectedRow][s.selectedCol].isFixed) return s
      const correct = s.solution[s.selectedRow][s.selectedCol].value
      if (num !== correct) {
        const next = cloneGrid(s.board)
        next[s.selectedRow][s.selectedCol].value = num
        const mistakes = s.mistakes + 1
        if (mistakes >= s.mistakeLimit) {
          const penalty = loseScore(s.gridSize, s.difficulty)
          const lost: PlayingState = {
            ...s,
            board: next,
            errorRow: s.selectedRow,
            errorCol: s.selectedCol,
            mistakes,
            gameLost: true,
            score: penalty,
            badge: 'Başarısız',
          }
          persistFinished({
            gridSize: s.gridSize,
            difficulty: s.difficulty,
            timeTakenSeconds: s.timeElapsed,
            hintsUsed: s.hintsTotal - s.hintsRemaining,
            score: penalty,
            badge: 'Başarısız',
          })
          stopTimer()
          return lost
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
      const won = isBoardFull(next) && matchesSolution(next, s.solution)
      if (!won) {
        return { ...s, board: next, errorRow: -1, errorCol: -1, history: [...s.history, cloneGrid(s.board)] }
      }
      const hintsUsed = s.hintsTotal - s.hintsRemaining
      const score = Math.round(winScore(s.gridSize, s.difficulty, s.timeElapsed, hintsUsed) * s.scoreMult)
      let badge = winBadge(s.timeElapsed, hintsUsed, s.difficulty)
      const override = streakBadgeOverride(loadStats())
      if (override) badge = override
      persistFinished({
        gridSize: s.gridSize,
        difficulty: s.difficulty,
        timeTakenSeconds: s.timeElapsed,
        hintsUsed,
        score,
        badge,
      })
      stopTimer()
      return { ...s, board: next, errorRow: -1, errorCol: -1, history: [...s.history, cloneGrid(s.board)], gameWon: true, score, badge }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const useHint = useCallback(() => {
    setState((s) => {
      if (!s || s.gameWon || s.gameLost || s.selectedRow < 0) return s
      if (s.hintsRemaining <= 0 && s.freeHints <= 0) return s
      const cell = s.board[s.selectedRow][s.selectedCol]
      if (cell.isFixed || cell.value !== 0) return s
      const correct = s.solution[s.selectedRow][s.selectedCol].value
      const next = cloneGrid(s.board)
      next[s.selectedRow][s.selectedCol].value = correct
      // Ücretsiz ipucu varsa stoktan düşmez, skora işlemez
      const useFree = s.freeHints > 0
      const hintsRemaining = useFree ? s.hintsRemaining : s.hintsRemaining - 1
      const freeHints = useFree ? s.freeHints - 1 : s.freeHints
      const won = isBoardFull(next) && matchesSolution(next, s.solution)
      if (!won) {
        return { ...s, board: next, hintsRemaining, freeHints, errorRow: -1, errorCol: -1, history: [...s.history, cloneGrid(s.board)] }
      }
      const hintsUsed = s.hintsTotal - hintsRemaining
      const score = Math.round(winScore(s.gridSize, s.difficulty, s.timeElapsed, hintsUsed) * s.scoreMult)
      let badge = winBadge(s.timeElapsed, hintsUsed, s.difficulty)
      const override = streakBadgeOverride(loadStats())
      if (override) badge = override
      persistFinished({
        gridSize: s.gridSize,
        difficulty: s.difficulty,
        timeTakenSeconds: s.timeElapsed,
        hintsUsed,
        score,
        badge,
      })
      stopTimer()
      return { ...s, board: next, hintsRemaining, freeHints, gameWon: true, score, badge, history: [...s.history, cloneGrid(s.board)] }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const refreshStats = useCallback(() => setStats(loadStats()), [])

  return { state, loading, stats, streak, freezes, refreshStats, setStats, selectCell, undo, erase, inputNumber, useHint, startNewGame }
}

export type GameApi = ReturnType<typeof useSudokuGame>
