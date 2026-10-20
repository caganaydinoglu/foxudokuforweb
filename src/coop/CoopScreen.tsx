// ─────────────────────────────────────────────────────────────────────────────
// ORTAK ÇÖZÜM EKRANI (izole modül) — oda kur / katıl, aynı tahtayı birlikte çöz.
//
// Rekabet yok: ortak tahta, ortak hata hakkı (3), ortak ipucu (3), ortak süre ve
// ortak puan. Her oyuncunun kendi rengi vardır; kimin hangi hücreyi doldurduğu
// tahtada görünür, seçili hücre arkadaşta halka ile işaretlenir.
//
// Kaldırmak için: bu klasörü sil, App.tsx'teki 'coop' satırlarını ve GameScreen'deki
// tuşu kaldır. Anasayfa akışına ve düelloya dokunmaz.
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Handshake,
  Lightbulb,
  Loader2,
  LogOut,
  RefreshCw,
  UserX,
  Users,
  X,
} from 'lucide-react'
import { formatTime, winBadge, type Difficulty } from '../domain/sudoku'
import { isGone, isOnline, HEARTBEAT_MS } from '../domain/roomCode'
import { pickDiff, pickSize, type DiffChoice, type SizeChoice } from '../domain/roomSetup'
import { tactileFeedback } from '../store/feedback'
import { loadSettings } from '../store/settings'
import { BoardView } from '../components/BoardView'
import { ActionBar, NumberPad } from '../components/Controls'
import { celebrate } from '../components/celebrate'
import { GoogleLogo } from '../components/GoogleLogo'
import { ConnNote, JoinRoomCard, PlayerChip, RoomShareCard, SetupCard } from '../components/RoomUi'
import {
  COOP_COLORS,
  COOP_HINTS,
  concludeGame,
  filledBySide,
  otherSide,
  ownerOf,
  sideOf,
  type CoopConclusion,
  type CoopRoom,
  type CoopSide,
} from './coopLogic'
import { useCoopGame } from './useCoopGame'
import {
  coopShareLink,
  createCoopRoom,
  deleteCoopRoom,
  finishCoopRoom,
  joinCoopRoom,
  readCoopCodeFromUrl,
  restartCoopRoom,
  sendCoopHeartbeat,
  startCoopGame,
  watchCoopRoom,
} from './coopRoom'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop' | 'duel' | 'coop'

/** Oyun bitince anasayfaya (App) bildirilen özet — geçmişe/istatistiğe bu yazılır. */
export interface CoopStatPayload {
  gridSize: number
  difficulty: Difficulty
  timeTakenSeconds: number
  hintsUsed: number
  /** Ortak puan (iki oyuncu da aynı puanı alır) */
  score: number
  solved: boolean
  partner: string | null
  badge: string
}

function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback
}

export default function CoopScreen({
  user,
  onSignIn,
  onNav,
  onCoopStat,
}: {
  user: { uid: string; displayName: string | null; email: string | null; photoUrl: string | null } | null
  onSignIn: () => void
  onNav: (n: Nav) => void
  /** Oyun bitince çağrılır — oyun geçmişine/seriye yazılması App'in işi. */
  onCoopStat?: (payload: CoopStatPayload) => void
}) {
  const { t } = useTranslation()
  const settings = useMemo(() => loadSettings(), [])
  const vib = settings.vibrationEnabled

  const [pendingCode] = useState<string | null>(() => readCoopCodeFromUrl())
  const [joinCode, setJoinCode] = useState(() => (readCoopCodeFromUrl() ?? '').toUpperCase())
  const [code, setCode] = useState<string | null>(null)
  const [room, setRoom] = useState<CoopRoom | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [mySize, setMySize] = useState<SizeChoice>(9)
  const [myDiff, setMyDiff] = useState<DiffChoice>('ORTA')
  const [now, setNow] = useState(() => Date.now())
  const [conn, setConn] = useState({ fromCache: false, error: false })

  const isHostRef = useRef(false)
  const autoJoinRef = useRef(false)
  const finishWriteRef = useRef<string | null>(null)
  const celebratedRef = useRef(false)
  /** Geçmişe yazılan bulmacalar: "kod-tohum" — aynı bulmaca iki kez yazılmaz. */
  const recordedRef = useRef<Set<string>>(new Set())
  const statRef = useRef(onCoopStat)
  statRef.current = onCoopStat

  const mySide: CoopSide | null = room ? sideOf(room, user?.uid) : null
  isHostRef.current = mySide === 'host'
  const partner = room && mySide ? (mySide === 'host' ? room.guest : room.host) : null
  const partnerOnline = isOnline(partner, now)
  const partnerGone = !!partner && isGone(partner, now)

  const phase: 'signin' | 'lobby' | 'connecting' | 'waiting' | 'playing' | 'result' = !user
    ? 'signin'
    : !code
      ? 'lobby'
      : !room
        ? 'connecting'
        : room.status === 'waiting'
          ? 'waiting'
          : room.status === 'finished'
            ? 'result'
            : 'playing'

  const game = useCoopGame({ room, mySide, onError: setError })

  // Oyun bitti mi? İki cihaz da aynı veriden aynı sonucu hesaplar → bitişi yazar.
  const conclusion: CoopConclusion | null = useMemo(() => {
    if (!room || room.status !== 'playing' || !game.puzzle) return null
    return concludeGame({
      grid: game.board,
      solution: game.solution,
      gridSize: room.gridSize,
      difficulty: room.difficulty,
      mistakes: room.mistakes,
      hintsLeft: room.hintsLeft,
      startedAt: room.startedAt,
    })
  }, [room, room?.status, room?.mistakes, room?.hintsLeft, game.board, game.solution, game.puzzle])

  // URL'deki oda kodunu temizle (yenilemede tekrar ortak çözüme düşmeyelim).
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
    return watchCoopRoom(code, (r, meta) => {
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

  // Kalp atışı: odada olduğum sürece "buradayım" de.
  useEffect(() => {
    if (!code || !mySide) return
    const beat = () => void sendCoopHeartbeat(code, mySide)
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
  }, [code, mySide])

  // İki taraf da çevrimiçiyse oyun kendiliğinden başlar (ortak süre odadan işler).
  useEffect(() => {
    if (!room || !code) return
    if (room.status !== 'waiting' || !room.guest) return
    if (!isOnline(room.guest, now)) return
    if (!isOnline(room.host, now) && mySide === 'host') return
    const id = window.setTimeout(() => void startCoopGame(code).catch(() => undefined), 400)
    return () => window.clearTimeout(id)
  }, [room, code, now, mySide])

  // Oyun bittiyse bitişi odaya yaz (tur başına bir kez).
  useEffect(() => {
    if (!code || !room || !conclusion) return
    const key = `${code}-${room.seed}`
    if (finishWriteRef.current === key) return
    finishWriteRef.current = key
    void finishCoopRoom(code, conclusion).catch(() => setError(t('coop.finishSaveError')))
  }, [conclusion, code, room?.seed])

  // Bitmiş bulmacayı kendi oyun geçmişime yaz (bulmaca başına bir kez).
  useEffect(() => {
    if (!room || !user || !mySide) return
    if (room.status !== 'finished' || !room.outcome) return
    const key = `${room.code}-${room.seed}`
    if (recordedRef.current.has(key)) return
    recordedRef.current.add(key)
    const solved = room.outcome === 'won'
    const hintsUsed = Math.max(0, COOP_HINTS - room.hintsLeft)
    statRef.current?.({
      gridSize: room.gridSize,
      difficulty: room.difficulty,
      timeTakenSeconds: room.timeSeconds,
      hintsUsed,
      score: room.score,
      solved,
      partner: partner?.name ?? null,
      badge: solved ? winBadge(room.timeSeconds, hintsUsed, room.difficulty) : 'Başarısız',
    })
  }, [room?.status, room?.outcome, room?.seed, room?.score, user, mySide, partner?.name])

  // Birlikte çözünce konfeti
  useEffect(() => {
    if (phase !== 'result' || room?.outcome !== 'won') return
    if (celebratedRef.current) return
    celebratedRef.current = true
    celebrate()
    tactileFeedback(vib, 'win')
  }, [phase, room?.outcome, vib])
  useEffect(() => {
    if (phase === 'waiting') celebratedRef.current = false
  }, [phase])

  // ── Eylemler ──────────────────────────────────────────────────────────────
  const doCreate = useCallback(async () => {
    if (!user) return
    setBusy(true)
    setError(null)
    try {
      const c = await createCoopRoom(user, { gridSize: pickSize(mySize), difficulty: pickDiff(myDiff) })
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
        setError(t('coop.enterRoomCode'))
        return
      }
      setBusy(true)
      setError(null)
      try {
        await joinCoopRoom(user, c)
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
    finishWriteRef.current = null
    if (c && wasHost && waiting) void deleteCoopRoom(c)
  }, [code, room?.status])

  const copyCode = useCallback(async () => {
    if (!room) return
    try {
      await navigator.clipboard.writeText(coopShareLink(room.code))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      /* yoksay */
    }
  }, [room])

  const shareRoom = useCallback(async () => {
    if (!room) return
    const text = t('coop.shareText', { code: room.code, link: coopShareLink(room.code) })
    try {
      if (navigator.share) await navigator.share({ title: t('coop.shareTitle'), text })
      else {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      /* iptal */
    }
  }, [room, t])

  const doRestart = useCallback(() => {
    if (!room) return
    setError(null)
    finishedRefReset()
    void restartCoopRoom(room.code).catch(() => setError(t('coop.restartError')))
  }, [room, t])

  function finishedRefReset() {
    celebratedRef.current = false
  }

  // Klavye desteği
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (phase !== 'playing' || !game.selected) return
      if (e.key >= '1' && e.key <= '9') {
        const n = Number(e.key)
        if (n <= (room?.gridSize ?? 9)) {
          e.preventDefault()
          game.inputNumber(n)
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        game.erase()
      } else if (e.key.toLowerCase() === 'u') {
        game.undo()
      } else if (e.key.toLowerCase() === 'h') {
        game.useHint()
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const size = room?.gridSize ?? 9
        const r = game.selected.r
        const c = game.selected.c
        if (e.key === 'ArrowUp') game.selectCell(Math.max(0, r - 1), c)
        if (e.key === 'ArrowDown') game.selectCell(Math.min(size - 1, r + 1), c)
        if (e.key === 'ArrowLeft') game.selectCell(r, Math.max(0, c - 1))
        if (e.key === 'ArrowRight') game.selectCell(r, Math.min(size - 1, c + 1))
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [phase, game, room?.gridSize])

  // ── Görünüm ───────────────────────────────────────────────────────────────
  const header = (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="icon-btn" title={t('common.back')} onClick={() => (code ? doLeave() : onNav('game'))}>
          <ArrowLeft size={20} />
        </button>
        <div>
          <div style={{ color: 'var(--primary)', fontWeight: 800 }}>{t('game.title')}</div>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--on-surface-variant)' }}>{t('coop.title')}</div>
        </div>
      </div>
      {room && (
        <div className="duel-code-mini" title={t('coop.roomCode')}>
          <Users size={14} /> {room.code}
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
            <Handshake size={42} color="var(--primary)" />
            <h3>{t('coop.title')}</h3>
            <p className="duel-note">{t('coop.signinIntro1')}</p>
            <p className="duel-note">{t('coop.signinIntro2')}</p>
            <p className="duel-note">{t('coop.signinIntro3')}</p>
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
          <div className="duel-card center">
            <Handshake size={34} color="var(--primary)" />
            <h3>{t('coop.title')}</h3>
            <p className="duel-note">{t('coop.lobbyIntro')}</p>
          </div>

          <SetupCard
            variant="coop"
            mySize={mySize}
            myDiff={myDiff}
            onSize={setMySize}
            onDiff={setMyDiff}
            busy={busy}
            onCreate={() => void doCreate()}
          />

          <JoinRoomCard
            variant="coop"
            value={joinCode}
            onChange={setJoinCode}
            onJoin={() => void doJoin()}
            busy={busy}
          />

          {error && <div className="duel-error">{error}</div>}
          <div className="duel-note center" style={{ padding: '0 24px 24px' }}>
            {t('coop.sameBrowserNote')}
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
              <h3>{t('coop.roomClosed')}</h3>
              <p className="duel-note">{t('coop.roomClosedNote')}</p>
              <button className="btn" onClick={doLeave}>
                <ArrowLeft size={16} /> {t('coop.goBack')}
              </button>
            </div>
          )}
        </div>
      </>
    )
  }

  if (phase === 'waiting' && room) {
    const guestHere = !!room.guest && isOnline(room.guest, now)
    return (
      <>
        {header}
        <div className="page duel">
          <div className="duel-card center">
            <RoomShareCard
              variant="coop"
              code={room.code}
              meta={`${room.gridSize}x${room.gridSize} • ${t(`difficulty.${room.difficulty}`)}`}
              shareUrl={coopShareLink(room.code)}
              copied={copied}
              onCopy={() => void copyCode()}
              onShare={() => void shareRoom()}
            />
          </div>

          <div className="duel-players">
            <PlayerChip
              variant="coop"
              player={room.host}
              me={mySide === 'host'}
              label={room.host.name + (room.host.uid === user?.uid ? ` ${t('coop.youSuffix')}` : '')}
              online={isOnline(room.host, now)}
              finish={null}
              progress={0}
              color={room.host.color || COOP_COLORS.host}
            />
            <PlayerChip
              variant="coop"
              player={room.guest}
              me={mySide === 'guest'}
              label={room.guest ? room.guest.name + (room.guest.uid === user?.uid ? ` ${t('coop.youSuffix')}` : '') : t('coop.waiting')}
              online={guestHere}
              finish={null}
              progress={0}
              color={room.guest?.color || COOP_COLORS.guest}
            />
          </div>

          <ConnNote variant="coop" conn={conn} />

          <div className="duel-wait">
            {guestHere ? (
              <>
                <Loader2 size={16} className="spin" /> {t('coop.partnerHere')}
              </>
            ) : (
              <>{t('coop.waitingShareNote')}</>
            )}
          </div>

          {error && <div className="duel-error">{error}</div>}

          <div className="center" style={{ padding: '0 24px 32px' }}>
            <button className="btn ghost" onClick={doLeave}>
              <LogOut size={16} /> {t('coop.leave')}
            </button>
          </div>
        </div>
      </>
    )
  }

  if (!room) return <>{header}</>

  const colorOf = (side: CoopSide): string => {
    const p = side === 'host' ? room.host : room.guest
    return (p?.color || COOP_COLORS[side]) as string
  }
  const peerSide: CoopSide | null = mySide ? otherSide(mySide) : null
  const peerCursorRaw = peerSide ? room.cursors[peerSide] : null
  const peerCursor = peerCursorRaw && now - peerCursorRaw.at < 15_000 ? peerCursorRaw : null
  const finished = room.status === 'finished'
  const won = finished && room.outcome === 'won'
  const myFilled = mySide ? filledBySide(room.moves, mySide) : 0
  const partnerFilled = peerSide ? filledBySide(room.moves, peerSide) : 0

  return (
    <>
      {header}
      <div className="page duel duel-play">
        <div className="duel-head">
          <div className="duel-roundbar">
            <span className="duel-round">{t('coop.title').toUpperCase()}</span>
            <span className="duel-scoreline">
              {mySide === 'host' ? `${room.guest?.name ?? t('coop.waiting')}` : room.host.name}
              {partner ? (partnerOnline ? '' : ` • ${t('coop.partnerOffline')}`) : ` • ${t('coop.waiting')}`}
            </span>
          </div>
          <div className="meta">
            <span className="meta-item">
              <Users size={13} /> {room.gridSize}x{room.gridSize} {t(`difficulty.${room.difficulty}`)}
            </span>
            <span className="sep">|</span>
            <span className="meta-item err">
              <AlertTriangle size={13} /> {t('coop.mistakesLabel')} {room.mistakes}/{3}
            </span>
            <span className="sep">|</span>
            <span className="meta-item">
              <Lightbulb size={13} /> {room.hintsLeft}/{COOP_HINTS}
            </span>
            <span className="sep">|</span>
            <span className="meta-item t">
              <Clock size={13} /> {formatTime(game.elapsed)}
            </span>
          </div>
        </div>

        <ConnNote variant="coop" conn={conn} />

        <div className="duel-players compact">
          <PlayerChip
            variant="coop"
            player={mySide ? (mySide === 'host' ? room.host : room.guest) : null}
            me
            label={t('coop.you')}
            online
            finish={null}
            progress={0}
            color={mySide ? colorOf(mySide) : null}
          />
          <PlayerChip
            variant="coop"
            player={partner}
            me={false}
            label={t('coop.partner')}
            online={partnerOnline}
            finish={null}
            progress={0}
            color={peerSide ? colorOf(peerSide) : null}
          />
        </div>

        {/* Arkadaş çevrimdışıysa oyun sürer; durum kısa bir satırla hatırlatılır. */}
        {!!partner && !partnerOnline && (
          <div className="duel-wait">
            <UserX size={14} /> {t('coop.partnerOffline')}
          </div>
        )}

        <div className="coop-hud">
          <span className="coop-legend">
            <i className="coop-dot" style={{ background: mySide ? colorOf(mySide) : 'transparent' }} />
            {t('coop.you')} <b>{myFilled}</b>
          </span>
          <span className="coop-legend">
            <i className="coop-dot" style={{ background: peerSide ? colorOf(peerSide) : 'transparent' }} />
            {t('coop.partner')} <b>{partnerFilled}</b>
          </span>
          <span className="coop-progress">
            <span style={{ width: `${game.progress.total > 0 ? Math.round((game.progress.filled / game.progress.total) * 100) : 0}%` }} />
          </span>
          <span className="coop-progress-count">
            {game.progress.filled}/{game.progress.total}
          </span>
        </div>

        <div className="game-layout">
          <div className="board-wrap">
            {game.puzzle ? (
              <BoardView
                key={`${room.code}-${room.seed}`}
                board={game.board}
                selectedRow={game.selected?.r ?? -1}
                selectedCol={game.selected?.c ?? -1}
                errorRow={game.wrong?.r ?? -1}
                errorCol={game.wrong?.c ?? -1}
                hideError={false}
                won={won}
                onCell={(r, c) => {
                  tactileFeedback(vib, 'select')
                  game.selectCell(r, c)
                }}
                ownerColor={(r, c) => {
                  const cell = game.board[r]?.[c]
                  if (!cell || cell.isFixed) return null
                  const side = ownerOf(room.moves, r, c)
                  return side ? colorOf(side) : null
                }}
                peerRow={peerCursor?.r}
                peerCol={peerCursor?.c}
                peerColor={peerSide ? colorOf(peerSide) : undefined}
              />
            ) : (
              <div className="duel-board-loading">
                <Loader2 size={26} className="spin" />
                <span>{t('coop.loadingBoard')}</span>
              </div>
            )}
          </div>

          <div className="controls">
            <NumberPad
              size={room.gridSize}
              onNumber={(n) => {
                const sel = game.selected
                const wrongNumber = !!sel && game.solution[sel.r]?.[sel.c]?.value !== n
                tactileFeedback(vib, wrongNumber ? 'error' : 'tap')
                game.inputNumber(n)
              }}
            />
            <ActionBar
              canUndo={game.canUndo}
              canErase={game.canEraseSelected}
              hints={game.hintsRemaining}
              hintsTotal={game.hintsTotal}
              onUndo={() => {
                tactileFeedback(vib, 'tap')
                game.undo()
              }}
              onErase={() => {
                tactileFeedback(vib, 'tap')
                game.erase()
              }}
              onHint={() => {
                tactileFeedback(vib, 'tap')
                game.useHint()
              }}
            />
            <div className="footer-note keyboard-hint">
              {t('game.kbKeyboard')} <kbd>1</kbd>–<kbd>9</kbd> {t('game.kbType')} • <kbd>←↑↓→</kbd> {t('game.kbSelect')} •{' '}
              <kbd>⌫</kbd> {t('game.kbErase')} • <kbd>U</kbd> {t('game.kbUndo')} • <kbd>H</kbd> {t('game.kbHint')}
            </div>
            <div className="center duel-exit">
              <button className="btn ghost" onClick={doLeave}>
                <LogOut size={16} /> {t('coop.exit')}
              </button>
            </div>
          </div>
        </div>

        {error && <div className="duel-error">{error}</div>}
        {game.conflictKey && (
          <div className="coop-toast">
            <AlertTriangle size={14} /> {t('coop.conflictNote')}
          </div>
        )}
      </div>

      {phase === 'result' && (
        <div className="overlay">
          <div className="dialog">
            <h2>
              {won ? (
                <>
                  <Handshake size={24} color="var(--primary)" /> {t('coop.resultWin')}
                </>
              ) : (
                <>
                  <X size={24} color="var(--error)" /> {t('coop.resultLost')}
                </>
              )}
            </h2>
            <div style={{ color: 'var(--on-surface-variant)' }}>{won ? t('coop.noteWin') : t('coop.noteLost')}</div>

            <div className="duel-result-row">
              <div className="duel-result-cell">
                <div className="duel-label">{t('coop.resultTime')}</div>
                <div className="duel-result-time">{formatTime(room.timeSeconds)}</div>
              </div>
              <div className="duel-result-cell">
                <div className="duel-label">{t('coop.resultScore')}</div>
                <div className="duel-result-time">{room.score}</div>
              </div>
            </div>

            <div className="duel-scorebox">
              <div className="duel-label">{t('coop.resultShared')}</div>
              <div className="duel-bigscore">
                {t('coop.you')} – {partner ? partner.name : t('coop.partner')}
              </div>
              <div className="duel-meta-mini">
                {t('coop.resultMeta', {
                  mistakes: room.mistakes,
                  hints: Math.max(0, COOP_HINTS - room.hintsLeft),
                  cells: filledBySide(room.moves, 'host') + filledBySide(room.moves, 'guest'),
                })}
              </div>
            </div>

            {partner && isGone(partner, now) && <div className="duel-note">{t('coop.partnerLeft')}</div>}

            <div className="btn-row duel-result-actions">
              <button className="btn" onClick={doRestart}>
                <RefreshCw size={16} /> {t('coop.newPuzzle')}
              </button>
              <button className="btn ghost" onClick={() => onNav('game')}>
                {t('coop.home')}
              </button>
            </div>
            <div className="duel-meta-mini" style={{ marginTop: 6 }}>
              {t('coop.newPuzzleNote')}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
