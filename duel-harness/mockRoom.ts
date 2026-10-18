// Test amaçlı sahte Firestore odası — gerçek Firestore yerine bellek içi store.
// (Gerçek dosya: src/duel/room.ts. Bu harness dosyası testten sonra silinir.)
const { generateSudoku } = require('../foxudoku-web/src/domain/sudoku')

// Mock functions that were imported from @realroom
export const decideWinner = (room, now) => ({ winner: null, reason: null, final: false })
export const duelScore = (room) => ({ host: 0, guest: 0, draw: 0 })
export const isOnline = (player, now) => true
export const parseRoom = (code) => ({ code, gridSize: 9, difficulty: 'ORTA', status: 'waiting', host: { uid: 'host1', name: 'Host', photo: '' }, guest: null, seed: 1, round: 1, status: 'waiting', hostFinish: null, guestFinish: null })
export const randomCode = () => Math.random().toString(36).substring(2, 6).toUpperCase()
export const randomSeed = () => Math.floor(Math.random() * 1000000)
export const readCodeFromUrl = () => null
export const roundResult = (room) => true
export const shareLink = (code) => `https://foxudoku.web.app/oda=${code}`

// Types
export type DuelFinish = { hostWon: boolean; timeSeconds: number; score: number }
export type DuelPlayer = { uid: string; name: string; photo: string; filled: number; total: number; mistakes: number }
export type DuelRoom = {
  code: string
  gridSize: number
  difficulty: string
  status: 'waiting' | 'playing' | 'finished'
  host: DuelPlayer
  guest: DuelPlayer | null
  seed: number
  round: number
  status: string
  hostFinish: DuelFinish | null
  guestFinish: DuelFinish | null
}
export type DuelStatus = 'waiting' | 'playing' | 'finished'
export type DuelWinner = 'host' | 'guest' | 'draw' | null
export type DuelReason = 'solved' | 'opponent-failed' | 'walkover' | null
export type RoomListener = (room: DuelRoom | null) => void
