import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import confetti from 'canvas-confetti'
import { BarChart3, Check, Coins, Flame, Gift, Handshake, Medal, Plus, Settings as SettingsIcon, Share2, Shield, Star, Swords, Timer, Trophy, Users, X, Zap } from 'lucide-react'
import { formatTime } from '../domain/sudoku'
import type { GameApi } from '../game/useSudokuGame'
import type { AppSettings, ThemeColor, ThemeMode } from '../store/settings'
import { tactileFeedback } from '../store/feedback'
import { loadSettings } from '../store/settings'
import { startRain, startFire, startCafe } from '../store/ambient'
import { evaluateAchievements, loadSeenBadges, saveSeenBadges, type EvaluatedAchievement } from '../store/achievements'
import { randomFact } from '../store/foxFacts'
import type { AuthUser } from '../store/firebase'
import { BoardView } from '../components/BoardView'
import { StreakReminderBanner } from '../components/StreakReminderBanner'
import { ActionBar, NumberPad } from '../components/Controls'
import { FoxLogo } from '../components/FoxLogo'
import type { Equipped } from '../domain/accessories'
import { GoogleLogo } from '../components/GoogleLogo'
import { difficultyLabel, isFailedRating, ratingLabel } from '../i18n/labels'
import i18n from '../i18n'

// DÜELLO ve ORTAK ÇÖZÜM modülleri izole: bu rotalar App.tsx'te ayrı paket olarak yüklenir.
type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop' | 'duel' | 'coop'

const THEME_HEX = {
  ORANGE: '#FF8C00',
  CYAN: '#00B8D4',
  EMERALD: '#00E676',
  PURPLE: '#A55EEA',
  GOLD: '#FFD60A',
  ROSE: '#FF5FA2',
} as const

// Tema rengi easter egg: sırayla gezinme düzeni (Ayarlar ekranındaki sırayla aynı).
const THEME_ORDER: ThemeColor[] = ['ORANGE', 'CYAN', 'EMERALD', 'PURPLE', 'GOLD', 'ROSE']

// Kısayol tuşları metin alanlarında (ör. parola) devreye girmesin.
function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
}

function celebrate(color: string) {
  try {
    const colors = [color, '#ffffff']
    void confetti({ particleCount: 130, spread: 80, origin: { y: 0.6 }, colors })
    window.setTimeout(
      () => void confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors }),
      250,
    )
    window.setTimeout(
      () => void confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors }),
      400,
    )
  } catch {
    /* yoksay */
  }
}

export function GameScreen({
  game,
  settings,
  user,
  coins,
  equipped,
  unlockedThemes,
  onSettingsChange,
  onSignIn,
  onNav,
}: {
  game: GameApi
  settings: AppSettings
  user: AuthUser | null
  coins: number
  equipped: Equipped
  unlockedThemes: { GOLD: boolean; ROSE: boolean }
  onSettingsChange: (s: AppSettings) => void
  onSignIn: () => void
  onNav: (n: Nav) => void
}) {
  const { state, loading, streak } = game
  const { t } = useTranslation()
  const endRef = useRef<string | null>(null)
  const ambientRef = useRef<ReturnType<typeof startRain> | null>(null)

  useEffect(() => {
    const s = loadSettings()
    if (s.relaxationMode && s.ambientEnabled) {
      const vol = Math.max(0.02, Math.min(0.35, s.ambientVolume || 0.1))
      ambientRef.current = startRain(vol)
    }
    return () => { ambientRef.current?.stop?.(); ambientRef.current = null }
  }, [settings.relaxationMode, settings.ambientEnabled, settings.ambientVolume])
  const [copied, setCopied] = useState(false)
  const [newBadges, setNewBadges] = useState<EvaluatedAchievement[]>([])
  const [fact, setFact] = useState<string | null>(null)
  const [focusMode, setFocusMode] = useState(false)
  const [modesOpen, setModesOpen] = useState(false)
  const modesRef = useRef<HTMLDivElement | null>(null)
  const lastFact = useRef(-1)
  const factTimer = useRef<number | null>(null)
  const fPressCount = useRef(0)
  const fPressTimer = useRef<number | null>(null)
  const tPressCount = useRef(0)
  const tPressTimer = useRef<number | null>(null)
  const rPressCount = useRef(0)
  const rPressTimer = useRef<number | null>(null)

  const showFact = () => {
    tactileFeedback(settings.vibrationEnabled, 'select')
    const f = randomFact(i18n.resolvedLanguage || i18n.language || 'tr', lastFact.current)
    lastFact.current = f.index
    setFact(f.text)
    if (factTimer.current !== null) window.clearTimeout(factTimer.current)
    factTimer.current = window.setTimeout(() => setFact(null), 8000)
  }

  useEffect(() => () => {
    if (factTimer.current !== null) window.clearTimeout(factTimer.current)
  }, [])

  // Modlar menüsü: dışına tıklayınca veya Esc ile kapanır.
  useEffect(() => {
    if (!modesOpen) return
    const onPointer = (e: PointerEvent) => {
      if (modesRef.current && !modesRef.current.contains(e.target as Node)) setModesOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModesOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [modesOpen])

  // Oyun bitiminde tek seferlik geri bildirim (timer her saniye render eder, ref ile korunur)
  useEffect(() => {
    if (!state || (!state.gameWon && !state.gameLost)) {
      endRef.current = null
      return
    }
    const key = state.gameWon ? 'w' : 'l'
    if (endRef.current !== key) {
      endRef.current = key
      tactileFeedback(settings.vibrationEnabled, state.gameWon ? 'win' : 'error')
      if (state.gameWon) celebrate(THEME_HEX[settings.themeColor])
      // Yeni kazanılan rozetler
      const seen = loadSeenBadges()
      const fresh = evaluateAchievements(game.stats).filter((e) => e.unlocked && !seen.has(e.def.id))
      if (fresh.length > 0) {
        setNewBadges(fresh)
        saveSeenBadges(new Set([...seen, ...fresh.map((f) => f.def.id)]))
        if (!state.gameWon) celebrate(THEME_HEX[settings.themeColor])
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, settings.vibrationEnabled, settings.themeColor])

  // Klavye: sayılar, oklar, sil, geri al, ipucu
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!state || state.gameWon || state.gameLost) return
      if (e.key >= '1' && e.key <= '9') {
        const n = Number(e.key)
        if (n <= state.gridSize) {
          tactileFeedback(settings.vibrationEnabled, 'tap')
          game.inputNumber(n)
        }
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        tactileFeedback(settings.vibrationEnabled, 'tap')
        game.erase()
      } else if (e.key === 'u' || e.key === 'U') {
        game.undo()
      } else if (e.key === 'h' || e.key === 'H') {
        game.useHint()
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const r = state.selectedRow < 0 ? 0 : state.selectedRow
        const c = state.selectedCol < 0 ? 0 : state.selectedCol
        if (e.key === 'ArrowUp') game.selectCell(Math.max(0, r - 1), c)
        if (e.key === 'ArrowDown') game.selectCell(Math.min(state.gridSize - 1, r + 1), c)
        if (e.key === 'ArrowLeft') game.selectCell(r, Math.max(0, c - 1))
        if (e.key === 'ArrowRight') game.selectCell(r, Math.min(state.gridSize - 1, c + 1))
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [game, state, settings.vibrationEnabled])

  // Odak modu easter egg: 3×F → tahtayı tam ekran yap / geri al
  useEffect(() => {
    const fPressed = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'f') return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      e.preventDefault()
      if (fPressTimer.current !== null) window.clearTimeout(fPressTimer.current)

      fPressCount.current = fPressCount.current + 1
      if (fPressCount.current >= 3) {
        setFocusMode((prev) => !prev)
        fPressCount.current = 0
      } else {
        fPressTimer.current = window.setTimeout(() => {
          fPressCount.current = 0
        }, 1500)
      }
    }

    window.addEventListener('keydown', fPressed)
    return () => {
      window.removeEventListener('keydown', fPressed)
      if (fPressTimer.current !== null) {
        window.clearTimeout(fPressTimer.current)
        fPressTimer.current = null
      }
    }
  }, [])

  // Tema modu easter egg: 3×T → açık/karanlık arasında geçiş.
  useEffect(() => {
    const tPressed = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 't') return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      e.preventDefault()
      if (tPressTimer.current !== null) window.clearTimeout(tPressTimer.current)

      tPressCount.current = tPressCount.current + 1
      if (tPressCount.current >= 3) {
        tPressCount.current = 0
        // Ekranda görünen tema üzerinden tersini seç: SYSTEM'de de doğru çalışır.
        const shown = document.documentElement.dataset.effective
        const isDark = shown ? shown === 'dark' : settings.themeMode === 'DARK'
        const next: ThemeMode = isDark ? 'LIGHT' : 'DARK'
        onSettingsChange({ ...settings, themeMode: next })
      } else {
        tPressTimer.current = window.setTimeout(() => {
          tPressCount.current = 0
        }, 1500)
      }
    }

    window.addEventListener('keydown', tPressed)
    return () => {
      window.removeEventListener('keydown', tPressed)
      if (tPressTimer.current !== null) {
        window.clearTimeout(tPressTimer.current)
        tPressTimer.current = null
      }
    }
  }, [settings, onSettingsChange])

  // Tema rengi easter egg: 3×R → kilitli olmayan renkler arasında sırayla geçiş.
  useEffect(() => {
    const rPressed = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'r') return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      e.preventDefault()
      if (rPressTimer.current !== null) window.clearTimeout(rPressTimer.current)

      rPressCount.current = rPressCount.current + 1
      if (rPressCount.current >= 3) {
        rPressCount.current = 0
        // Yalnızca erişilebilir (kilitli olmayan) renkler arasında gez.
        const available = THEME_ORDER.filter((c) => {
          if (c === 'GOLD') return unlockedThemes.GOLD
          if (c === 'ROSE') return unlockedThemes.ROSE
          return true
        })
        const idx = available.indexOf(settings.themeColor)
        const next = available[(idx + 1) % available.length]
        if (next && next !== settings.themeColor) onSettingsChange({ ...settings, themeColor: next })
      } else {
        rPressTimer.current = window.setTimeout(() => {
          rPressCount.current = 0
        }, 1500)
      }
    }

    window.addEventListener('keydown', rPressed)
    return () => {
      window.removeEventListener('keydown', rPressed)
      if (rPressTimer.current !== null) {
        window.clearTimeout(rPressTimer.current)
        rPressTimer.current = null
      }
    }
  }, [settings, unlockedThemes, onSettingsChange])

  // Odak modu (easter egg): yalnızca tahta, tam ekran ve ortalanmış.
  // Diğer her şey (başlık, meta, tuşlar, butonlar) render edilmez.
  if (focusMode && state) {
    return (
      <div className="focus-container">
        <BoardView
          key={`focus-${state.gameId}`}
          board={state.board}
          selectedRow={state.selectedRow}
          selectedCol={state.selectedCol}
          errorRow={state.errorRow}
          errorCol={state.errorCol}
          hideError={settings.hardcoreMode}
          won={state.gameWon}
          onCell={(r, c) => {
            tactileFeedback(settings.vibrationEnabled, 'select')
            game.selectCell(r, c)
          }}
        />
      </div>
    )
  }

  return (
    <>
      <header className="topbar">
        <div className="brand fox-zone">
          <button className="fox-btn" onClick={showFact} title={t('game.foxTapTitle')} aria-label={t('game.foxInfo')}>
            <FoxLogo size={32} equipped={equipped} />
          </button>
          <span className="brand-text">{t('game.title')}<span className="brand-sub">{t('game.brandSub')} <b>CGN</b></span></span>
          {fact && (
            <div className="fox-bubble" onClick={() => setFact(null)}>
              <b>{t('game.foxSays')}</b>
              <p>{fact}</p>
            </div>
          )}
        </div>
        <div className="top-actions">
          <button className="streak-pill" onClick={() => onNav('streak')} title={t('game.streaksTitle')}>
            <Flame size={16} /> {streak}
          </button>
          <button className="coin-pill" onClick={() => onNav('shop')} title={t('game.shopTitle')}>
            <Coins size={15} /> {coins}
          </button>
          {/* Mobilde Düello + Ortak Çözüm tek menüde (üst panel). Masaüstünde alttaki iki tuş kalır. */}
          <div className="modes-wrap modes-mobile" ref={modesRef}>
            <button
              type="button"
              className="icon-btn"
              title={t('game.modes')}
              aria-label={t('game.modes')}
              aria-haspopup="menu"
              aria-expanded={modesOpen}
              onClick={() => {
                tactileFeedback(settings.vibrationEnabled, 'tap')
                setModesOpen(v => !v)
              }}
            >
              <Users size={20} />
            </button>
            {modesOpen && (
              <div className="modes-dropdown" role="menu" aria-label={t('game.modes')}>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setModesOpen(false)
                    tactileFeedback(settings.vibrationEnabled, 'tap')
                    onNav('duel')
                  }}
                >
                  <Swords size={17} /> {t('game.duelButton')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setModesOpen(false)
                    tactileFeedback(settings.vibrationEnabled, 'tap')
                    onNav('coop')
                  }}
                >
                  <Handshake size={17} /> {t('game.coopButton')}
                </button>
              </div>
            )}
          </div>
          {user ? (
            <button
              className="avatar"
              onClick={() => onNav('settings')}
              title={user.displayName ?? t('game.myAccount')}
              style={{ overflow: 'hidden', padding: 0 }}
            >
              {user.photoUrl ? (
                <img src={user.photoUrl} alt="" width={32} height={32} style={{ display: 'block' }} />
              ) : (
                (user.displayName?.slice(0, 1) ?? 'U').toUpperCase()
              )}
            </button>
          ) : (
            <span className="tip" data-tip={t('game.googleSignIn')}>
              <button
                className="avatar google-avatar"
                onClick={onSignIn}
                aria-label={t('game.googleSignIn')}
              >
                <GoogleLogo size={17} />
              </button>
            </span>
          )}
          <button
            className="icon-btn"
            title={t('game.newGameTitle')}
            onClick={() => {
              tactileFeedback(settings.vibrationEnabled, 'tap')
              game.startNewGame()
            }}
          >
            <Plus size={20} />
          </button>
          <button className="icon-btn" title={t('game.settingsTitle')} onClick={() => onNav('settings')}>
            <SettingsIcon size={20} />
          </button>
        </div>
      </header>

      <StreakReminderBanner
        settings={settings}
        stats={game.stats}
        streak={game.streak}
        freezes={game.freezes}
      />

      {loading || !state ? (
        <div className="loading">
          <div className="spinner" />
        </div>
      ) : (
        <>
          <div className="meta">
            <span className="meta-item">
              <Star size={13} /> {difficultyLabel(state.difficulty, t)}
            </span>
            {!settings.hardcoreMode && (
              <>
                <span className="sep">|</span>
                <span className="meta-item err">
                  <X size={13} strokeWidth={3} /> {t('game.mistakesProgress', { mistakes: state.mistakes, limit: state.mistakeLimit })}
                </span>
              </>
            )}
            {!settings.relaxationMode && (
              <>
                <span className="sep">|</span>
                <span className="meta-item t">
                  <Timer size={13} /> {formatTime(state.timeElapsed)}
                </span>
              </>
            )}
            <span className="sep">|</span>
            <span>
              {state.gridSize}x{state.gridSize}
            </span>
            {state.mistakeLimit > 3 && (
              <span className="meta-item t" title={t('game.armorActive')}>
                <Shield size={13} />
              </span>
            )}
            {state.scoreMult > 1 && (
              <span className="meta-item t" title={t('game.goldenDice')}>
                <Zap size={13} /> ×1,5
              </span>
            )}
            {state.freeHints > 0 && (
              <span className="meta-item t" title={t('game.freeHint')}>
                <Gift size={13} />
              </span>
            )}
          </div>

          <div className="game-layout">
            <div className="board-wrap">
              <BoardView
                key={state.gameId}
                board={state.board}
                selectedRow={state.selectedRow}
                selectedCol={state.selectedCol}
                errorRow={state.errorRow}
                errorCol={state.errorCol}
                hideError={settings.hardcoreMode}
                won={state.gameWon}
                onCell={(r, c) => {
                  tactileFeedback(settings.vibrationEnabled, 'select')
                  game.selectCell(r, c)
                }}
              />
            </div>

            <div className="controls">
              <NumberPad
                size={state.gridSize}
                onNumber={(n) => {
                  if (state.errorRow !== -1 && !settings.hardcoreMode) tactileFeedback(settings.vibrationEnabled, 'error')
                  else tactileFeedback(settings.vibrationEnabled, 'tap')
                  game.inputNumber(n)
                }}
              />
              <ActionBar
                canUndo={state.history.length > 0}
                canErase={state.selectedRow !== -1}
                hints={state.hintsRemaining}
                hintsTotal={state.hintsTotal}
                onUndo={() => {
                  tactileFeedback(settings.vibrationEnabled, 'tap')
                  game.undo()
                }}
                onErase={() => {
                  tactileFeedback(settings.vibrationEnabled, 'tap')
                  game.erase()
                }}
                onHint={() => {
                  tactileFeedback(settings.vibrationEnabled, 'tap')
                  game.useHint()
                }}
              />
              <div className="footer-note keyboard-hint">
                {t('game.kbKeyboard')} <kbd>1</kbd>–<kbd>9</kbd> {t('game.kbType')} • <kbd>←↑↓→</kbd> {t('game.kbSelect')} •{' '}
                <kbd>⌫</kbd> {t('game.kbErase')} • <kbd>U</kbd> {t('game.kbUndo')} • <kbd>H</kbd> {t('game.kbHint')}
              </div>

              {/* DÜELLO girişi — modu kaldırmak istersen bu tuşu silmen yeterli. */}
              <button
                className="duel-entry desktop-modes"
                onClick={() => {
                  tactileFeedback(settings.vibrationEnabled, 'tap')
                  onNav('duel')
                }}
                title={t('game.duelTitle')}
              >
                <Swords size={17} /> {t('game.duelButton')}
              </button>

              {/* ORTAK ÇÖZÜM girişi — modu kaldırmak istersen bu tuşu silmen yeterli. */}
              <button
                className="duel-entry desktop-modes"
                onClick={() => {
                  tactileFeedback(settings.vibrationEnabled, 'tap')
                  onNav('coop')
                }}
                title={t('game.coopTitle')}
              >
                <Handshake size={17} /> {t('game.coopButton')}
              </button>
            </div>
          </div>

          {(state.gameWon || state.gameLost) && (
            <div className="overlay">
              <div className="dialog">
                <div className="result-fox">
                  <FoxLogo size={92} equipped={equipped} />
                </div>
                <h2>{state.gameWon ? t('game.wonTitle') : t('game.lostTitle')}</h2>
                <div style={{ color: 'var(--on-surface-variant)' }}>{t('game.timeLabel')}: {formatTime(state.timeElapsed)}</div>
                <div className="score">{t('game.scoreLabel')}: {state.score}</div>
                {state.badge && (
                  <div>
                    <span className={isFailedRating(state.badge) ? 'badge-pill bad' : 'badge-pill'}>
                      {isFailedRating(state.badge) ? <X size={15} /> : <Medal size={15} />} {ratingLabel(state.badge, t)}
                    </span>
                  </div>
                )}
                <button className="btn" onClick={() => { setNewBadges([]); game.startNewGame() }}>
                  {t('game.newGame')}
                </button>
                {state.gameWon && (
                  <button
                    className="btn ghost"
                    onClick={async () => {
                      const text =
                        t('game.shareText', {
                          size: state.gridSize,
                          difficulty: difficultyLabel(state.difficulty, t),
                          score: state.score,
                          time: formatTime(state.timeElapsed),
                          hints: 3 - state.hintsRemaining,
                        }) + (state.badge ? t('game.shareBadge', { badge: ratingLabel(state.badge, t) }) : '')
                      try {
                        if (navigator.share) {
                          await navigator.share({ title: t('game.shareTitle'), text })
                        } else {
                          await navigator.clipboard.writeText(text)
                          setCopied(true)
                          window.setTimeout(() => setCopied(false), 2000)
                        }
                      } catch {
                        /* iptal */
                      }
                    }}
                  >
                    {copied ? <Check size={16} /> : <Share2 size={16} />}
                    {copied ? t('game.copyDone') : t('game.shareScore')}
                  </button>
                )}
                <div className="btn-row">
                  <button className="btn ghost" onClick={() => onNav('stats')}>
                    <BarChart3 size={16} /> {t('game.stats')}
                  </button>
                  <button className="btn ghost" onClick={() => onNav('streak')}>
                    <Flame size={16} /> {t('game.streak')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {newBadges.length > 0 && (
            <div className="overlay">
              <div className="dialog">
                <h2>{t('game.newBadgeTitle')}</h2>
                <div className="unlock-list">
                  {newBadges.map((b) => {
                    const Icon = b.def.icon
                    return (
                      <div key={b.def.id} className="unlock-item">
                        <div className={`badge-ico cat-${b.def.category}`}>
                          <Icon size={24} />
                        </div>
                        <div>
                          <b>{t(`badges.defs.${b.def.id}.name`)}</b>
                          <span>{t(`badges.defs.${b.def.id}.desc`)}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
                <button className="btn" onClick={() => setNewBadges([])}>
                  {t('game.unlockSuccess')}
                </button>
                <button
                  className="btn ghost"
                  onClick={() => {
                    setNewBadges([])
                    onNav('badges')
                  }}
                >
                  <Trophy size={16} /> {t('game.allBadges')}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}