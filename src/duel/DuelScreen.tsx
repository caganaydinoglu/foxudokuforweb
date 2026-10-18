// ─────────────────────────────────────────────────────────────────────────────
// DÜELLO EKRANI (izole modül) — oda kur / katıl, geri sayım, yarış, sonuç.
//
// Kaldırmak için: bu klasörü sil, GameScreen'deki düello tuşunu ve App.tsx'teki
// 'duel' satırlarını kaldır. Anasayfa akışına dokunmaz.
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import confetti from 'canvas-confetti'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Crown,
  Loader2,
  LogOut,
  Send,
  Share2,
  Swords,
  Trophy,
  UserX,
  WifiOff,
  X,
} from 'lucide-react'
import { formatTime, winBadge, type Difficulty } from '../domain/sudoku'
import { tactileFeedback } from '../store/feedback'
import { loadSettings } from '../store/settings'
import type { DuelResultKind } from '../store/stats'
import { BoardView } from '../components/BoardView'
import { ActionBar, NumberPad } from '../components/Controls'
import { GoogleLogo } from '../components/GoogleLogo'
import type { AuthUser } from '../store/firebase'
import { useDuelGame, type DuelFinishPayload } from './useDuelGame'
import {
  acceptRematch,
  cancelRematch,
  createRoom,
  decideWinner,
  deleteRoom,
  duelScore,
  isOnline,
  joinRoom,
  readCodeFromUrl,
  recordResult,
  rejectRematch,
  requestRematch,
  roundResult,
  sendFinish,
  sendHeartbeat,
  sendProgress,
  shareLink,
  startRoom,
  watchRoom,
  type DuelPlayer,
  type DuelReason,
  type DuelRoom,
} from './room'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop' | 'duel'

/** Tur bitince anasayfaya (App) bildirilen özet — geçmişe/istatistiğe bu yazılır. */
export interface DuelStatPayload {
  gridSize: number
  difficulty: Difficulty
  timeTakenSeconds: number
  hintsUsed: number
  /** Bulmacayı gerçekten çözdüysem kazanılan puan, yoksa 0 */
  score: number
  solved: boolean
  won: boolean
  resultKind: DuelResultKind
  opponent: string | null
  round: number
  badge: string
}

/** İstek/gönderi zaman aşımı (ms) */
const REQUEST_TTL = 60_000
/** Geri sayımın toplam süresi (3-2-1) */
const COUNTDOWN_MS = 2400
/** Rakibe ilerleme gönderme aralığı (ms) — canlı hissettirir ama yazı fırtınası yapmaz */
const PROGRESS_MS = 700
/** Kalp atışı aralığı (ms) */
const HEARTBEAT_MS = 5000

const SIZES = [6, 9] as const
const DIFFS: Difficulty[] = ['KOLAY', 'ORTA', 'ZOR']

/** "Rastgele" seçimi: oda kurulurken gerçek değere çevrilir (iki cihaz da odadan okur). */
const RANDOM = 'R'
type SizeChoice = (typeof SIZES)[number] | typeof RANDOM
type DiffChoice = Difficulty | typeof RANDOM

function pickSize(c: SizeChoice): number {
  return c === RANDOM ? SIZES[Math.floor(Math.random() * SIZES.length)] : c
}
function pickDiff(c: DiffChoice): Difficulty {
  return c === RANDOM ? DIFFS[Math.floor(Math.random() * DIFFS.length)] : c
}

function celebrate() {
  try {
    const primary = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#ff8c00'
    const colors = [primary, '#ffffff']
    void confetti({ particleCount: 140, spread: 85, origin: { y: 0.55 }, colors })
    window.setTimeout(() => void confetti({ particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors }), 220)
    window.setTimeout(() => void confetti({ particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors }), 380)
  } catch {
    /* yoksay */
  }
}

function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback
}

function PlayerChip({
  player,
  me,
  label,
  online,
  finish,
  progress,
  showCount,
}: {
  player: DuelPlayer | null
  me: boolean
  label: string
  online: boolean
  finish: { won: boolean; timeSeconds: number } | null
  progress: number
  /** Rakip kartında doldurulan hücre + hata sayısını göster */
  showCount?: boolean
}) {
  const { t } = useTranslation()
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)))
  return (
    <div className={me ? 'duel-chip me' : 'duel-chip'}>
      <div className="duel-avatar" style={player?.photo ? { backgroundImage: `url(${player.photo})` } : undefined}>
        {!player?.photo && (player?.name.slice(0, 1).toUpperCase() ?? '?')}
        {me && <span className="duel-me-dot" />}
      </div>
      <div className="duel-chip-body">
        <div className="duel-chip-name">
          {label}
          {online && <span className="duel-online" title={t('duel.online')} />}
        </div>
        {finish ? (
          <div className="duel-chip-sub">
            {finish.won ? <Trophy size={12} /> : <AlertTriangle size={12} />}
            {finish.won ? t('duel.chipDone', { time: formatTime(finish.timeSeconds) }) : t('duel.threeMistakes')}
          </div>
        ) : (
          <>
            <div className="duel-prog">
              <span style={{ width: `${pct}%` }} />
            </div>
            {showCount && player && player.total > 0 && (
              <div className="duel-chip-count">
                <b>{player.filled}</b>/{player.total} {t('duel.cells')}
                {player.mistakes > 0 && (
                  <span className="duel-chip-err">
                    <AlertTriangle size={11} /> {player.mistakes} {t('duel.mistakesUnit')}
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/** Sekme arkada kalınca/çevrimdışıyken gerçek nedeni gösteren küçük uyarı. */
function ConnNote({ conn }: { conn: { fromCache: boolean; error: boolean } }) {
  const { t } = useTranslation()
  if (!conn.error && !conn.fromCache) return null
  return (
    <div className="duel-conn">
      <WifiOff size={13} />
      {conn.error ? t('duel.connectionError') : t('duel.connectionPending')}
    </div>
  )
}

export default function DuelScreen({
  user,
  onSignIn,
  onNav,
  onDuelStat,
}: {
  user: AuthUser | null
  onSignIn: () => void
  onNav: (n: Nav) => void
  /** Tur bitince çağrılır — oyun geçmişine/seriye yazılması App'in işi. */
  onDuelStat?: (payload: DuelStatPayload) => void
}) {
  const { t } = useTranslation()
  const settings = useMemo(() => loadSettings(), [])
  const vib = settings.vibrationEnabled

  const [pendingCode] = useState<string | null>(() => readCodeFromUrl())
  const [joinCode, setJoinCode] = useState(() => (readCodeFromUrl() ?? '').toUpperCase())
  const [code, setCode] = useState<string | null>(null)
  const [room, setRoom] = useState<DuelRoom | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [mySize, setMySize] = useState<SizeChoice>(9)
  const [myDiff, setMyDiff] = useState<DiffChoice>('ORTA')
  const [countdown, setCountdown] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  /** Firestore bağlantısı: önbellekten mi geliyor (çevrimdışı) yoksa abonelik hatalı mı? */
  const [conn, setConn] = useState({ fromCache: false, error: false })

  const countedRoundRef = useRef<number | null>(null)
  /** Geri sayımın bitiş anı (duvar saati) — zamanlayıcı yavaşlasa da kaymaz. */
  const countDeadlineRef = useRef(0)
  /** Bekleyen ilerleme gönderimi (son değeri geciktirip yollar). */
  const progressTimerRef = useRef<number | null>(null)
  const isHostRef = useRef(false)
  const autoJoinRef = useRef(false)
  const progressRef = useRef({ at: 0, filled: -1, mistakes: -1 })
  const celebratedRef = useRef(false)
  /** Geçmişe yazılan turlar: "kod-tur" — aynı tur iki kez yazılmaz. */
  const recordedRoundsRef = useRef<Set<string>>(new Set())
  const statRef = useRef(onDuelStat)
  statRef.current = onDuelStat

  const isHost = !!room && !!user && room.host.uid === user.uid
  isHostRef.current = isHost
  const mySide: 'host' | 'guest' | null = !room || !user
    ? null
    : room.host.uid === user.uid
      ? 'host'
      : room.guest?.uid === user.uid
        ? 'guest'
        : null
  const opponent: DuelPlayer | null = room ? (isHost ? room.guest : room.host) : null
  const oppOnline = isOnline(opponent, now)

  const result = useMemo(
    () => (room ? decideWinner(room, now) : { winner: null as null | 'host' | 'guest' | 'draw', reason: null as DuelReason, final: false }),
    [room, now],
  )
  const score = useMemo(() => (room ? duelScore(room) : { host: 0, guest: 0, draw: 0 }), [room])
  const myRoundWins = mySide === 'host' ? score.host : score.guest
  const oppRoundWins = mySide === 'host' ? score.guest : score.host

  // Rövanş isteği durumu
  const req = room?.rematch ?? null
  const reqMine = !!req && !!user && req.from === user.uid
  const reqTheirs = !!req && !!user && req.from !== user.uid
  const reqExpired = !!req && now - req.at > REQUEST_TTL
  const lastRejected = room?.rematchRejected ?? null
  // Reddedilme notu yalnızca isteği gönderene gösterilir (yeni turda temizlenir).
  const showRejected = !req && !!lastRejected && !!user && lastRejected.from !== user.uid

  const phase: 'signin' | 'lobby' | 'connecting' | 'waiting' | 'playing' | 'result' = !user
    ? 'signin'
    : !code
      ? 'lobby'
      : !room
        ? 'connecting' // oda kapandı/okunamadı ya da hâlâ yükleniyor
        : result.winner !== null
          ? 'result'
          : room.status === 'waiting'
            ? 'waiting'
            : 'playing'

  // URL'deki oda kodunu temizle (yenilemede tekrar düelloya düşmeyelim).
  useEffect(() => {
    if (!pendingCode) return
    try {
      history.replaceState(null, '', location.pathname)
    } catch {
      /* yoksay */
    }
  }, [pendingCode])

  // Odayı canlı dinle
  useEffect(() => {
    if (!code) return
    setLoaded(false)
    setConn({ fromCache: false, error: false })
    return watchRoom(code, (r, meta) => {
      setRoom(r)
      setLoaded(true)
      if (meta) setConn({ fromCache: meta.fromCache, error: meta.error })
    })
  }, [code])

  // Canlılık (çevrimiçi/çevrimdışı) için 3 sn'de bir saat tazele
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 3000)
    return () => window.clearInterval(id)
  }, [])

  // Kalp atışı: odada olduğumuz sürece "buradayım" de. Sekme öne geldiğinde/çevrimiçi
  // olunca hemen tazeliyoruz ki arka planda kalan sekme "gitmiş" sayılmasın.
  useEffect(() => {
    if (!code || !room || !user) return
    const host = room.host.uid === user.uid
    const beat = () => void sendHeartbeat(code, host)
    beat()
    const id = window.setInterval(beat, HEARTBEAT_MS)
    document.addEventListener('visibilitychange', beat)
    window.addEventListener('focus', beat)
    window.addEventListener('online', beat)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', beat)
      window.removeEventListener('focus', beat)
      window.removeEventListener('online', beat)
    }
  }, [code, room?.host.uid, user])

  // İki taraf da hazırsa oyun başlar (geri sayım iki tarafta da aynı anda olur).
  // Kural: misafir çevrimiçiyse kurucu başlatır; kurucu yoksa misafir başlatır.
  useEffect(() => {
    if (!room || !code) return
    if (room.status !== 'waiting' || !room.guest) return
    if (!isOnline(room.guest, now)) return
    if (!isOnline(room.host, now) && isHost) return
    // Kısa gecikme: misafirin katılımı otursun, sonra hemen başlasın.
    const t = window.setTimeout(() => void startRoom(code).catch(() => undefined), 400)
    return () => window.clearTimeout(t)
  }, [room, code, isHost, now])

  // Durum 'playing' olunca 3-2-1 geri sayım (her turda yeniden).
  useEffect(() => {
    if (room?.status !== 'playing') {
      countedRoundRef.current = null
      countDeadlineRef.current = 0
      setCountdown(null)
      return
    }
    if (countedRoundRef.current === room.round) return
    countedRoundRef.current = room.round
    countDeadlineRef.current = Date.now() + COUNTDOWN_MS
    setCountdown(3)
  }, [room?.status, room?.round])

  // Geri sayım duvar saatinden hesaplanır: sekme arka planda kalıp zamanlayıcılar
  // yavaşlasa bile süre kaymaz, sekmeye dönüldüğü an doğru yere oturur.
  useEffect(() => {
    if (countdown === null) return
    const tick = () => {
      const left = countDeadlineRef.current ? Math.ceil((countDeadlineRef.current - Date.now()) / 1000) : 0
      setCountdown((c) => (c === null ? null : Math.max(0, Math.min(c, left))))
    }
    tick()
    const id = window.setInterval(tick, 200)
    return () => window.clearInterval(id)
  }, [countdown === null])

  const onFinish = useCallback(
    (p: DuelFinishPayload) => {
      const c = code
      if (!c) return
      void sendFinish(c, isHostRef.current, p).catch(() =>
        setError(t('duel.finishSaveError')),
      )
    },
    [code, t],
  )

  const onProgress = useCallback(
    (p: { filled: number; total: number; mistakes: number }) => {
      const c = code
      if (!c) return
      const st = progressRef.current
      const mistakesChanged = p.mistakes !== st.mistakes
      if (!mistakesChanged && p.filled === st.filled) return
      const send = () => {
        progressTimerRef.current = null
        progressRef.current = { at: Date.now(), filled: p.filled, mistakes: p.mistakes }
        void sendProgress(c, isHostRef.current, p)
      }
      // Hata değişimi anında gider; dolu hücre sayısı en fazla PROGRESS_MS'de bir yollanır.
      // Trailing send: en son değeri kaybetmeyiz.
      const wait = mistakesChanged ? 0 : PROGRESS_MS - (Date.now() - st.at)
      if (wait <= 0) {
        if (progressTimerRef.current !== null) {
          window.clearTimeout(progressTimerRef.current)
          progressTimerRef.current = null
        }
        send()
        return
      }
      if (progressTimerRef.current !== null) window.clearTimeout(progressTimerRef.current)
      progressTimerRef.current = window.setTimeout(send, wait)
    },
    [code],
  )

  const duel = useDuelGame({
    seed: room && room.seed > 0 ? room.seed : null,
    gridSize: room?.gridSize ?? 9,
    difficulty: room?.difficulty ?? 'ORTA',
    active: phase === 'playing' && countdown === 0,
    onFinish,
    onProgress,
  })
  const gs = duel.state
  const gsRef = useRef(gs)
  gsRef.current = gs

  // Tur sonucu netleşince odadaki tur skoruna işle (iki cihaz da aynı değeri yazar).
  useEffect(() => {
    if (!room || !code || !result.final || result.winner === null) return
    if (roundResult(room)) return
    void recordResult(code, room.round, result.winner)
  }, [room, code, result.final, result.winner])

  // Tur bitince kendi oyun geçmişime yaz (tur başına bir kez) — istatistik ve seri buradan işler.
  useEffect(() => {
    if (!room || !user || !mySide || !result.final || result.winner === null) return
    const key = `${room.code}-${room.round}`
    if (recordedRoundsRef.current.has(key)) return
    recordedRoundsRef.current.add(key)

    const myFinishData = mySide === 'host' ? room.hostFinish : room.guestFinish
    const timeSeconds = myFinishData?.timeSeconds ?? gsRef.current?.timeElapsed ?? 0
    const live = gsRef.current
    const hintsUsed = live ? live.hintsTotal - live.hintsRemaining : 0
    const myWin = result.winner === mySide
    const kind: DuelResultKind =
      result.winner === 'draw'
        ? 'draw'
        : myWin
          ? result.reason === 'solved'
            ? 'solved'
            : result.reason === 'opponent-failed'
              ? 'opponent-failed'
              : 'walkover'
          : 'lost'
    const solved = kind === 'solved'
    const score = solved ? (myFinishData?.score ?? live?.score ?? 0) : 0
    const badge = solved
      ? winBadge(timeSeconds, hintsUsed, room.difficulty)
      : kind === 'draw'
        ? 'Berabere'
        : kind === 'lost'
          ? 'Başarısız'
          : 'Hükmen'

    statRef.current?.({
      gridSize: room.gridSize,
      difficulty: room.difficulty,
      timeTakenSeconds: timeSeconds,
      hintsUsed,
      score,
      solved,
      won: myWin,
      resultKind: kind,
      opponent: opponent?.name ?? null,
      round: room.round,
      badge,
    })
  }, [room, user, mySide, result.final, result.winner, result.reason, opponent?.name])

  // Kazandıysam konfeti
  useEffect(() => {
    if (phase !== 'result' || !mySide) return
    if (result.winner !== mySide) return
    if (celebratedRef.current) return
    celebratedRef.current = true
    celebrate()
    tactileFeedback(vib, 'win')
  }, [phase, result.winner, mySide, vib])
  useEffect(() => {
    if (phase === 'waiting' || phase === 'lobby') celebratedRef.current = false
  }, [phase])

  // Klavye desteği
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!gs || phase !== 'playing' || countdown !== 0 || gs.outcome !== 'playing') return
      if (e.key >= '1' && e.key <= '9') {
        const n = Number(e.key)
        if (n <= gs.gridSize) {
          e.preventDefault()
          duel.inputNumber(n)
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        duel.erase()
      } else if (e.key.toLowerCase() === 'u') {
        duel.undo()
      } else if (e.key.toLowerCase() === 'h') {
        duel.useHint()
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const r = gs.selectedRow < 0 ? 0 : gs.selectedRow
        const c = gs.selectedCol < 0 ? 0 : gs.selectedCol
        if (e.key === 'ArrowUp') duel.selectCell(Math.max(0, r - 1), c)
        if (e.key === 'ArrowDown') duel.selectCell(Math.min(gs.gridSize - 1, r + 1), c)
        if (e.key === 'ArrowLeft') duel.selectCell(r, Math.max(0, c - 1))
        if (e.key === 'ArrowRight') duel.selectCell(r, Math.min(gs.gridSize - 1, c + 1))
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [gs, duel, phase, countdown])

  // ── Eylemler ──────────────────────────────────────────────────────────────
  const doCreate = useCallback(async () => {
    if (!user) return
    setBusy(true)
    setError(null)
    try {
      const c = await createRoom(user, { gridSize: pickSize(mySize), difficulty: pickDiff(myDiff) })
      setCode(c)
    } catch (e) {
      setError(errMsg(e, t('errors.generic')))
    } finally {
      setBusy(false)
    }
  }, [user, mySize, myDiff, t])

  const doJoin = useCallback(
    async (raw?: string) => {
      if (!user) return
      const c = (raw ?? joinCode).trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
      if (c.length < 3) {
        setError(t('duel.enterRoomCode'))
        return
      }
      setBusy(true)
      setError(null)
      try {
        await joinRoom(user, c)
        setCode(c)
      } catch (e) {
        setError(errMsg(e, t('errors.generic')))
      } finally {
        setBusy(false)
      }
    },
    [user, joinCode, t],
  )

  // Link ile gelindiyse (giriş yapıldıysa) otomatik katıl.
  useEffect(() => {
    if (!user || !pendingCode || autoJoinRef.current || code) return
    autoJoinRef.current = true
    void doJoin(pendingCode)
  }, [user, pendingCode, code, doJoin])

  const doLeave = useCallback(() => {
    const c = code
    const wasHost = isHostRef.current
    const waiting = room?.status === 'waiting'
    setCode(null)
    setRoom(null)
    setLoaded(false)
    setError(null)
    setCopied(false)
    countedRoundRef.current = null
    setCountdown(null)
    progressRef.current = { at: 0, filled: -1, mistakes: -1 }
    if (c && wasHost && waiting) void deleteRoom(c)
  }, [code, room?.status])

  // Rövans: istek gönder → karşı taraf kabul ederse aynı odada yeni tur.
  const doRequestRematch = useCallback(() => {
    if (!code || !user) return
    setError(null)
    void requestRematch(code, user.uid).catch(() => setError(t('duel.rematchSendError')))
  }, [code, user, t])

  const doCancelRematch = useCallback(() => {
    if (!code) return
    void cancelRematch(code).catch(() => undefined)
  }, [code])

  const doAcceptRematch = useCallback(() => {
    if (!code) return
    setError(null)
    celebratedRef.current = false
    countedRoundRef.current = null
    // Yeni bulmaca + yeni tur; geri sayım iki ekranda da aynı anda başlar.
    void acceptRematch(code).catch(() => setError(t('duel.rematchStartError')))
  }, [code, t])

  const doRejectRematch = useCallback(() => {
    if (!code || !user) return
    void rejectRematch(code, user.uid).catch(() => undefined)
  }, [code, user])

  const copyCode = useCallback(async () => {
    if (!room) return
    try {
      await navigator.clipboard.writeText(shareLink(room.code))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* yoksay */
    }
  }, [room])

  const shareRoom = useCallback(async () => {
    if (!room) return
    const text = t('duel.shareText', { code: room.code, link: shareLink(room.code) })
    try {
      if (navigator.share) await navigator.share({ title: t('duel.shareTitle'), text })
      else {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      /* iptal */
    }
  }, [room, t])

  // ── Görünüm ───────────────────────────────────────────────────────────────
  const header = (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="icon-btn" title={t('common.back')} onClick={() => (code ? doLeave() : onNav('game'))}>
          <ArrowLeft size={20} />
        </button>
        <div>
          <div style={{ color: 'var(--primary)', fontWeight: 800 }}>{t('game.title')}</div>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--on-surface-variant)' }}>{t('game.duelButton')}</div>
        </div>
      </div>
      {room && (
        <div className="duel-code-mini" title={t('duel.roomCode')}>
          <Swords size={14} /> {room.code}
        </div>
      )}
    </header>
  )

  if (phase === 'signin') {
    return (
      <>
        {header}
        <div className="page duel">
          <div className="duel-card center">
            <Swords size={42} color="var(--primary)" />
            <h3>{t('game.duelTitle')}</h3>
            <p className="duel-note">{t('duel.signinIntro1')}</p>
            <p className="duel-note">{t('duel.signinIntro2')}</p>
            <p className="duel-note">{t('duel.signinIntro3')}</p>
            <button className="btn" onClick={onSignIn}>
              <GoogleLogo size={17} /> {t('auth.signIn')}
            </button>
          </div>
        </div>
      </>
    )
  }

  if (phase === 'lobby') {
    return (
      <>
        {header}
        <div className="page duel">
          <div className="duel-card">
            <h3>
              <Swords size={18} /> {t('duel.createRoom')}
            </h3>
            <div className="duel-field">
              <span className="duel-label">{t('duel.boardLabel')}</span>
              <div className="duel-seg">
                {SIZES.map((s) => (
                  <button key={s} className={mySize === s ? 'on' : ''} onClick={() => setMySize(s)}>
                    {s}x{s}
                  </button>
                ))}
                <button className={mySize === RANDOM ? 'on' : ''} onClick={() => setMySize(RANDOM)}>
                  {t('duel.random')}
                </button>
              </div>
            </div>
            <div className="duel-field">
              <span className="duel-label">{t('settings.difficulty').toUpperCase()}</span>
              <div className="duel-seg">
                {DIFFS.map((d) => (
                  <button key={d} className={myDiff === d ? 'on' : ''} onClick={() => setMyDiff(d)}>
                    {t(`difficulty.${d}`)}
                  </button>
                ))}
                <button className={myDiff === RANDOM ? 'on' : ''} onClick={() => setMyDiff(RANDOM)}>
                  {t('duel.random')}
                </button>
              </div>
            </div>
            <button className="btn" disabled={busy} onClick={() => void doCreate()}>
              {busy ? <Loader2 size={16} className="spin" /> : <Swords size={16} />} {t('duel.createRoom').toUpperCase()}
            </button>
            <p className="duel-note">{t('duel.noteSetup')}</p>
          </div>

          <div className="duel-card">
            <h3>
              <Crown size={18} /> {t('duel.joinRoom')}
            </h3>
            <input
              className="duel-input"
              value={joinCode}
              placeholder={t('duel.roomCode').toUpperCase()}
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void doJoin()
              }}
            />
            <button className="btn ghost" disabled={busy || joinCode.length < 3} onClick={() => void doJoin()}>
              {busy ? <Loader2 size={16} className="spin" /> : <Check size={16} />} {t('duel.join')}
            </button>
          </div>

          {error && <div className="duel-error">{error}</div>}
          <div className="duel-note center" style={{ padding: '0 24px 24px' }}>
            {t('duel.lobbyNote')}
          </div>
        </div>
      </>
    )
  }

  if (phase === 'connecting') {
    return (
      <>
        {header}
        <div className="page duel">
          {!loaded ? (
            <div className="loading">
              <div className="spinner" />
            </div>
          ) : (
            <div className="duel-card center">
              <UserX size={38} color="var(--on-surface-variant)" />
              <h3>{t('duel.roomClosed')}</h3>
              <p className="duel-note">{t('duel.roomClosedNote')}</p>
              <button className="btn" onClick={doLeave}>
                <ArrowLeft size={16} /> {t('duel.goBack')}
              </button>
            </div>
          )}
        </div>
      </>
    )
  }

  if (phase === 'waiting' && room) {
    const guest = room.guest
    const guestHere = !!guest && isOnline(guest, now)
    const newRound = room.round > 1
    return (
      <>
        {header}
        <div className="page duel">
          <div className="duel-card center">
            {newRound ? (
              <>
                <div className="duel-label">{t('duel.round').toUpperCase()} {room.round}</div>
                <div className="duel-bigscore">
                  {t('duel.you')} <b>{myRoundWins}</b> – <b>{oppRoundWins}</b> {t('duel.opponent')}
                </div>
                <div className="duel-meta-mini">
                  {room.gridSize}x{room.gridSize} • {t(`difficulty.${room.difficulty}`)}
                </div>
                <div className="duel-wait">
                  <Loader2 size={16} className="spin" /> {t('duel.preparingRound')}
                </div>
              </>
            ) : (
              <>
                <div className="duel-label">{t('duel.roomCode').toUpperCase()}</div>
                <div className="duel-code">{room.code}</div>
                <div className="duel-qr">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(shareLink(room.code))}`}
                    alt={t('duel.qrAlt')}
                    width={160}
                    height={160}
                    loading="lazy"
                  />
                  <div className="duel-meta-mini">{t('duel.notePayShare')}</div>
                </div>
                <div className="duel-meta-mini">
                  {room.gridSize}x{room.gridSize} • {t(`difficulty.${room.difficulty}`)}
                </div>
                <div className="btn-row" style={{ width: '100%' }}>
                  <button className="btn ghost" onClick={() => void copyCode()}>
                    {copied ? <Check size={16} /> : <Copy size={16} />} {t('common.copy').toUpperCase()}
                  </button>
                  <button className="btn" onClick={() => void shareRoom()}>
                    <Share2 size={16} /> {t('common.share').toUpperCase()}
                  </button>
                </div>
                <div className="duel-link">{shareLink(room.code)}</div>
              </>
            )}
          </div>

          <div className="duel-players">
            <PlayerChip
              player={room.host}
              me={mySide === 'host'}
              label={room.host.name + (room.host.uid === user?.uid ? ` ${t('duel.youSuffix')}` : '')}
              online={isOnline(room.host, now)}
              finish={null}
              progress={0}
            />
            <PlayerChip
              player={guest}
              me={mySide === 'guest'}
              label={guest ? guest.name + (guest.uid === user?.uid ? ` ${t('duel.youSuffix')}` : '') : t('duel.waiting')}
              online={guestHere}
              finish={null}
              progress={0}
            />
          </div>

          <ConnNote conn={conn} />

          <div className="duel-wait">
            {guest && guestHere ? (
              <>
                <Loader2 size={16} className="spin" /> {t('duel.opponentHere')}
              </>
            ) : (
              <>{t('duel.waitingShareNote')}</>
            )}
          </div>

          {error && <div className="duel-error">{error}</div>}

          <div className="center" style={{ padding: '0 24px 32px' }}>
            <button className="btn ghost" onClick={doLeave}>
              <LogOut size={16} /> {t('duel.leave')}
            </button>
          </div>
        </div>
      </>
    )
  }

  const total = room ? room.gridSize * room.gridSize : 81
  const myGivens = gs ? gs.board.flat().filter((c) => c.isFixed).length : 0
  // Yalnızca doğru yerleştirilen hücreler (rakiple aynı tanım).
  const myFilled = gs
    ? gs.board.flat().filter((c, i) => !c.isFixed && c.value !== 0 && c.value === gs.solution.flat()[i]?.value).length
    : 0
  const myFinish = room ? (mySide === 'host' ? room.hostFinish : room.guestFinish) : null
  const oppFinish = room ? (mySide === 'host' ? room.guestFinish : room.hostFinish) : null
  const myWin = result.winner === mySide
  const reasonText =
    result.winner === 'draw'
      ? t('duel.noteDraw')
      : myWin
        ? result.reason === 'walkover'
          ? t('duel.noteWalkoverYou')
          : result.reason === 'opponent-failed'
            ? t('duel.notePremature')
            : oppFinish?.won
              ? t('duel.noteYouFaster', { time: formatTime(oppFinish.timeSeconds) })
              : t('duel.noteResultYou')
        : result.reason === 'walkover'
          ? t('duel.noteWalkoverOpp')
          : myFinish && !myFinish.won
            ? t('duel.note3Hata')
            : oppFinish?.won
              ? t('duel.noteOppFaster', { time: formatTime(oppFinish.timeSeconds) })
              : t('duel.noteResultOpp')

  return (
    <>
      {header}
      <div className="page duel duel-play">
        <div className="duel-head">
          <div className="duel-roundbar">
            <span className="duel-round">{t('duel.round').toUpperCase()} {room?.round ?? 1}</span>
            <span className="duel-scoreline">
              {t('duel.you')} <b>{myRoundWins}</b> – <b>{oppRoundWins}</b> {t('duel.opponent')}
            </span>
          </div>
          <div className="meta">
            <span className="meta-item">
              <Swords size={13} /> {room?.gridSize}x{room?.gridSize} {room?.difficulty ? t(`difficulty.${room.difficulty}`) : ''}
            </span>
            <span className="sep">|</span>
            <span className="meta-item err">
              <AlertTriangle size={13} /> {t('duel.mistakesLabel')} {gs?.mistakes ?? 0}/{gs?.mistakeLimit ?? 3}
            </span>
            <span className="sep">|</span>
            <span className="meta-item t">
              <Clock size={13} /> {formatTime(gs?.timeElapsed ?? 0)}
            </span>
          </div>
        </div>

        <ConnNote conn={conn} />

        <div className="duel-players compact">
          <PlayerChip
            player={mySide === 'host' ? room?.host ?? null : room?.guest ?? null}
            me
            label={t('duel.you')}
            online
            finish={myFinish}
            progress={total > myGivens ? myFilled / (total - myGivens) : 0}
          />
          <div className={oppOnline ? 'duel-vs' : 'duel-vs off'}>
            <Swords size={16} />
            <span>{oppOnline ? t('duel.opponentPlaying') : t('duel.opponentOffline')}</span>
          </div>
          <PlayerChip
            player={opponent}
            me={false}
            label={t('duel.opponent')}
            online={oppOnline}
            finish={oppFinish}
            progress={opponent && opponent.total > 0 ? opponent.filled / opponent.total : 0}
            showCount
          />
        </div>

        <div className="game-layout">
          <div className="board-wrap">
            {gs ? (
              <BoardView
                key={`${room?.code}-${room?.seed}`}
                board={gs.board}
                selectedRow={gs.selectedRow}
                selectedCol={gs.selectedCol}
                errorRow={gs.errorRow}
                errorCol={gs.errorCol}
                hideError={false}
                won={gs.outcome === 'won'}
                onCell={(r, c) => {
                  tactileFeedback(vib, 'select')
                  duel.selectCell(r, c)
                }}
              />
            ) : (
              <div className="duel-board-loading">
                <Loader2 size={26} className="spin" />
                <span>{t('duel.loadingBoard')}</span>
              </div>
            )}
          </div>

          <div className="controls">
            <NumberPad
              size={room?.gridSize ?? 9}
              onNumber={(n) => {
                if (gs && gs.errorRow !== -1) tactileFeedback(vib, 'error')
                else tactileFeedback(vib, 'tap')
                duel.inputNumber(n)
              }}
            />
            <ActionBar
              canUndo={!!gs && gs.history.length > 0}
              canErase={!!gs && gs.selectedRow !== -1}
              hints={gs?.hintsRemaining ?? 0}
              hintsTotal={gs?.hintsTotal ?? 3}
              onUndo={() => {
                tactileFeedback(vib, 'tap')
                duel.undo()
              }}
              onErase={() => {
                tactileFeedback(vib, 'tap')
                duel.erase()
              }}
              onHint={() => {
                tactileFeedback(vib, 'tap')
                duel.useHint()
              }}
            />
            <div className="footer-note">
              {t('game.kbKeyboard')} <kbd>1</kbd>–<kbd>9</kbd> {t('game.kbType')} • <kbd>←↑↓→</kbd> {t('game.kbSelect')} •{' '}
              <kbd>⌫</kbd> {t('game.kbErase')} • <kbd>U</kbd> {t('game.kbUndo')} • <kbd>H</kbd> {t('game.kbHint')}
            </div>
            <div className="center duel-exit">
              <button className="btn ghost" onClick={doLeave}>
                <LogOut size={16} /> {t('duel.exit')}
              </button>
            </div>
          </div>
        </div>

        {error && <div className="duel-error">{error}</div>}
      </div>

      {phase === 'playing' && countdown !== null && countdown > 0 && (
        <div className="overlay duel-countdown">
          <div className="duel-count">{countdown}</div>
        </div>
      )}

      {phase === 'result' && (
        <div className="overlay">
          <div className="dialog">
            <h2>
              {result.winner === 'draw' ? (
                t('duel.noteResultDraw').toUpperCase()
              ) : myWin ? (
                <>
                  <Trophy size={24} color="var(--primary)" /> {t('duel.resultWin')}
                </>
              ) : (
                t('duel.resultLoss')
              )}
            </h2>
            <div style={{ color: 'var(--on-surface-variant)' }}>{reasonText}</div>

            <div className="duel-result-row">
              <div className="duel-result-cell">
                <div className="duel-label">{t('duel.you')}</div>
                <div className="duel-result-time">
                  {myFinish ? (myFinish.won ? formatTime(myFinish.timeSeconds) : t('duel.threeMistakes')) : '—'}
                </div>
              </div>
              <div className="duel-result-cell">
                <div className="duel-label">{t('duel.opponent')}</div>
                <div className="duel-result-time">
                  {oppFinish ? (oppFinish.won ? formatTime(oppFinish.timeSeconds) : t('duel.threeMistakes')) : '—'}
                </div>
              </div>
            </div>

            <div className="duel-scorebox">
              <div className="duel-label">{t('duel.roundMatchScore', { round: room?.round ?? 1 })}</div>
              <div className="duel-bigscore">
                {t('duel.you')} <b>{myRoundWins}</b> – <b>{oppRoundWins}</b> {t('duel.opponent')}
              </div>
              {score.draw > 0 && <div className="duel-meta-mini">{t('duel.drawCount', { count: score.draw })}</div>}
            </div>

            {!opponent || !oppOnline ? (
              <div className="duel-note">{t('duel.opponentLeft')}</div>
            ) : reqTheirs ? (
              reqExpired ? (
                <div className="duel-note">{t('duel.rematchExpired')}</div>
              ) : (
                <div className="duel-request">
                  <div className="duel-request-head">
                    <Swords size={16} /> <b>{opponent.name}</b> {t('duel.rematchWants')}
                  </div>
                  <div className="btn-row" style={{ width: '100%' }}>
                    <button className="btn ghost" onClick={doRejectRematch}>
                      <X size={16} /> {t('duel.reject')}
                    </button>
                    <button className="btn" onClick={doAcceptRematch}>
                      <Check size={16} /> {t('duel.accept')}
                    </button>
                  </div>
                </div>
              )
            ) : reqMine ? (
              reqExpired ? (
                <div className="duel-request">
                  <div className="duel-note">{t('duel.requestUnanswered')}</div>
                  <button className="btn" onClick={doRequestRematch}>
                    <Send size={16} /> {t('duel.requestAgain')}
                  </button>
                </div>
              ) : (
                <div className="duel-request">
                  <div className="duel-request-head">
                    <Loader2 size={16} className="spin" /> {t('duel.rematchSent')}
                  </div>
                  <button className="btn ghost" onClick={doCancelRematch}>
                    {t('duel.cancelRequest')}
                  </button>
                </div>
              )
            ) : (
              <>
                {showRejected && <div className="duel-note">{t('duel.rematchRejected')}</div>}
                <button className="btn" onClick={doRequestRematch}>
                  <Send size={16} /> {t('duel.rematch')}
                </button>
              </>
            )}

            <div className="btn-row duel-result-actions">
              <button className="btn ghost" onClick={doLeave}>
                <Swords size={16} /> {t('duel.newRoom')}
              </button>
              <button className="btn ghost" onClick={() => onNav('game')}>
                {t('duel.home')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
