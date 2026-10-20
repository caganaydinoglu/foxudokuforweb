import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './index.css'
import { useTranslation } from 'react-i18next'
import i18n, { getStoredLang, loadLanguage } from './i18n'
import { useSudokuGame, type SavedStat } from './game/useSudokuGame'
import { loadSettings, saveSettings, updateSettings, type AppSettings } from './store/settings'
import { insertStat, loadStats, type GameStat } from './store/stats'
import {
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  syncMeta,
  syncWithCloud,
  uploadStat,
  type AuthUser,
} from './store/firebase'
import { GameScreen } from './screens/GameScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { StatsScreen } from './screens/StatsScreen'
import { StreakScreen } from './screens/StreakScreen'
import { BadgesScreen } from './screens/BadgesScreen'
import { ShopScreen } from './screens/ShopScreen'
import { AdminScreen } from './screens/AdminScreen'
import { Onboarding, markOnboarded, shouldShowOnboarding } from './components/Onboarding'
import { UpdateBar } from './components/UpdateBar'
import { earnForGame, loadWallet, saveWallet, type Wallet } from './store/wallet'
import { buildSyncMessage } from './domain/syncMessage'
import { hasSuccessToday, localDayKey } from './domain/streakReminder'
import { isPushSupported, markPushDisabled, syncPushSubscription } from './store/push'
import { publishWidgetSnapshot, deleteWidgetSnapshot, clearWidgetToken } from './store/widgetSnapshot'
// Düellonun veri tipi (sadece tip: tembel paketi yüklemez).
import type { DuelStatPayload } from './duel/DuelScreen'
// Ortak çözümün veri tipi (sadece tip: tembel paketi yüklemez).
import type { CoopStatPayload } from './coop/CoopScreen'

// DÜELLO: ayrı paket olarak (anasayfayı yavaşlatmasın, kaldırması kolay olsun).
// Modu kaldırmak için bu satırı + aşağıdaki 'duel' rotasını sil.
const DuelScreen = lazy(() => import('./duel/DuelScreen'))
// ORTAK ÇÖZÜM: ayrı paket (kaldırmak için bu satırı + aşağıdaki 'coop' rotasını sil).
const CoopScreen = lazy(() => import('./coop/CoopScreen'))
const LegalScreen = lazy(() => import('./screens/LegalScreen').then((m) => ({ default: m.LegalScreen })))
const NotFoundScreen = lazy(() => import('./screens/NotFoundScreen').then((m) => ({ default: m.NotFoundScreen })))

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop' | 'duel' | 'coop' | 'admin' | 'legal'

export default function App() {
  const { t } = useTranslation()
  // ?oda=KOD bağlantısıyla gelindiyse düelloya, ?ortak=KOD ile ortak çözüme gir.
  const [nav, setNav] = useState<Nav>(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.has('ortak')) return 'coop'
    if (params.has('oda')) return 'duel'
    return 'game'
  })
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [sysDark, setSysDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [wallet, setWallet] = useState<Wallet>(() => loadWallet())
  const [showOnboard, setShowOnboard] = useState(() => shouldShowOnboarding())
  const [offline, setOffline] = useState(() => !navigator.onLine)

  useEffect(() => {
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  // Açılışta kullanıcının daha önce seçtiği dili yükle (kalıcı dil seçimi).
  useEffect(() => {
    const stored = getStoredLang()
    void loadLanguage(stored).then(() => {
      if (stored !== i18n.language) void i18n.changeLanguage(stored)
    })
  }, [])

  // Dil değişince <html lang> ve yön (RTL/LTR) güncellenir.
  useEffect(() => {
    const apply = (lng: string) => {
      const base = (lng || 'tr').split('-')[0]
      const rtl = ['ar', 'he', 'fa', 'ur'].includes(base)
      document.documentElement.lang = lng
      document.documentElement.dir = rtl ? 'rtl' : 'ltr'
    }
    apply(i18n.language)
    i18n.on('languageChanged', apply)
    return () => {
      i18n.off('languageChanged', apply)
    }
  }, [])

  // Bitmiş oyunları giriş varsa buluta yükle + tilki parası kazandır
  const userRef = useRef(user)
  userRef.current = user
  // Senkronun her zaman en güncel cüzdan/ayarı görmesi için ref'lerde tutuyoruz.
  const walletRef = useRef(wallet)
  walletRef.current = wallet
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const handleStatSaved = useCallback((s: SavedStat) => {
    const u = userRef.current
    if (u) void uploadStat(u, s)
    setWallet(earnForGame(s.score > 0 && s.badge !== 'Başarısız', s.score))
  }, [])

  const game = useSudokuGame(handleStatSaved)

  // Düello turu bitince: oyun geçmişine yaz, giriş varsa buluta yükle,
  // yalnızca bulmacayı gerçekten çözdüyse tilki parası ver.
  const gameSetStats = game.setStats
  const handleDuelStat = useCallback(
    (p: DuelStatPayload) => {
      const timestamp = Date.now()
      const payload: Omit<GameStat, 'id' | 'timestamp'> = {
        gridSize: p.gridSize,
        difficulty: p.difficulty,
        timeTakenSeconds: p.timeTakenSeconds,
        hintsUsed: p.hintsUsed,
        score: p.score,
        badge: p.badge,
        mode: 'duel',
        opponent: p.opponent,
        duelResult: p.resultKind,
        duelRound: p.round,
      }
      const updated = insertStat({ ...payload, timestamp })
      gameSetStats(updated)
      const u = userRef.current
      if (u) void uploadStat(u, { ...payload, timestamp })
      if (p.solved) setWallet(earnForGame(true, p.score))
    },
    [gameSetStats],
  )

  // Ortak çözüm bitince: aynı kayıt akışı, ama "coop" etiketiyle ve arkadaş adıyla.
  // Skor iki oyuncuda da aynıdır (ortak bulmaca) — çözüldüyse iki taraf da kazanır.
  const handleCoopStat = useCallback(
    (p: CoopStatPayload) => {
      const timestamp = Date.now()
      const payload: Omit<GameStat, 'id' | 'timestamp'> = {
        gridSize: p.gridSize,
        difficulty: p.difficulty,
        timeTakenSeconds: p.timeTakenSeconds,
        hintsUsed: p.hintsUsed,
        score: p.score,
        badge: p.badge,
        mode: 'coop',
        partner: p.partner,
      }
      const updated = insertStat({ ...payload, timestamp })
      gameSetStats(updated)
      const u = userRef.current
      if (u) void uploadStat(u, { ...payload, timestamp })
      if (p.solved) setWallet(earnForGame(true, p.score))
    },
    [gameSetStats],
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const h = (e: MediaQueryListEvent) => setSysDark(e.matches)
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [])

  useEffect(() => subscribeAuth(setUser), [])

  const effective = useMemo(() => {
    if (settings.themeMode === 'DARK') return 'dark'
    if (settings.themeMode === 'LIGHT') return 'light'
    return sysDark ? 'dark' : 'light'
  }, [settings.themeMode, sysDark])

  useEffect(() => {
    document.documentElement.dataset.color = settings.themeColor
    document.documentElement.dataset.effective = effective
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', effective === 'dark' ? '#000000' : '#f5f5f5')
    saveSettings(settings)
  }, [settings, effective])

  // ── Akşam seri hatırlatıcısı ─────────────────────────────────────────────
  // Firestore'daki abonelik belgesini güncel tut: seri, dondurma sayısı, dil ve
  // "bugün başarılı oyun var mı". Gönderici bu bilgiyle gereksiz bildirim atmaz.
  const lastSuccessDay = useMemo(
    () => (hasSuccessToday(game.stats) ? localDayKey() : null),
    [game.stats],
  )

  useEffect(() => {
    if (!settings.streakReminderEnabled) return
    // Oyun sırasında her tuşta yazmamak için kısa bir gecikme.
    const timer = window.setTimeout(() => {
      if (!isPushSupported()) return
      if (Notification.permission === 'granted') {
        void syncPushSubscription({
          reminderTime: settings.streakReminderTime,
          language: i18n.language,
          streak: game.streak,
          freezes: game.freezes,
          lastSuccessDay,
        })
      } else {
        // İzin geri alınmış: göndericiyi durdur.
        void markPushDisabled()
      }
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [
    settings.streakReminderEnabled,
    settings.streakReminderTime,
    game.streak,
    game.freezes,
    lastSuccessDay,
    i18n.language,
  ])

  // ── Android ana ekran widget'ı ──────────────────────────────────────────
  // Giriş varsa seri/hafta anlık görüntüsünü herkese açık okunabilen belgeye
  // yaz. Widget uygulaması Google girişi yapmadan bu belgeyi okur.
  useEffect(() => {
    if (!user) return
    const timer = window.setTimeout(() => {
      void publishWidgetSnapshot({
        user,
        stats: game.stats,
        streak: game.streak,
        freezes: game.freezes,
        language: i18n.language,
        themeColor: settings.themeColor,
      })
    }, 1800)
    return () => window.clearTimeout(timer)
  }, [user, game.stats, game.streak, game.freezes, settings.themeColor, i18n.language])

  const doSync = useCallback(
    async (u: AuthUser) => {
      setIsSyncing(true)
      // Sync veri bilgisini kaydet (language değişince mesajı yenilebilmek için)
      setSyncWalletAdopted(meta => meta ?? false) // placeholder, aslında setSyncMessage içinde güncellenecek
      try {
        const res = await syncWithCloud(u, game.stats)
        game.setStats(res.merged)

        // Cüzdan + ayarlar: skorlardan ayrı belgelerde tutulur.
        const meta = await syncMeta(u, { wallet: walletRef.current, settings: settingsRef.current })
        saveWallet(meta.wallet)
        setWallet(meta.wallet)
        const walletAdopted = meta.settingsAdopted

        // Kısa, dürüst mesaj: sayaç gürültüsü ve jargon yok (bkz. domain/syncMessage.ts).
        setSyncMessage(
          buildSyncMessage(
            (key, options) => i18n.t(key, options),
            {
              uploaded: res.uploaded,
              downloaded: res.downloaded,
              walletChanged: meta.walletChanged,
              settingsAdopted: meta.settingsAdopted,
              walletAdopted: walletAdopted,
            },
          ),
        )
        // Language değişince bu verilerle mesajı yenilemek için kaydet
        setSyncWalletAdopted(walletAdopted)
        setSyncUploaded(res.uploaded)
        setSyncDownloaded(res.downloaded)
        setSyncWalletChanged(meta.walletChanged)
        setSyncSettingsAdopted(meta.settingsAdopted)
      } catch (e) {
        setSyncMessage(e instanceof Error ? e.message : i18n.t('sync.error'))
      } finally {
        setIsSyncing(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game.stats],
  )

  const handleSignIn = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setSyncMessage(i18n.t('sync.notConfigured'))
      setNav('settings')
      return
    }
    setIsSyncing(true)
    setSyncMessage(i18n.t('sync.signingIn'))
    try {
      const u = await signInWithGoogle()
      setUser(u)
      setSyncMessage(i18n.t('sync.signInSuccess'))
      await doSync(u)
    } catch (e) {
      setSyncMessage(e instanceof Error ? e.message : i18n.t('sync.signInFailed'))
    } finally {
      setIsSyncing(false)
    }
  }, [doSync])

  const handleSignOut = useCallback(async () => {
    // Eski hesabın herkese açık widget anlık görüntüsü ve token'ı temizlenir.
    // Böylece aynı cihazda başka hesaba geçildiğinde çakışma olmaz.
    await deleteWidgetSnapshot()
    clearWidgetToken()
    await signOutUser()
    setUser(null)
    setSyncMessage(i18n.t('sync.signedOut'))
  }, [])

  const handleSyncNow = useCallback(() => {
    if (user) void doSync(user)
  }, [user, doSync])

  // Oturum zaten açıksa (yeniden ziyarette) verileri kendiliğinden çek.
  const autoSyncedRef = useRef(false)
  useEffect(() => {
    if (!user || autoSyncedRef.current) return
    autoSyncedRef.current = true
    void doSync(user)
  }, [user, doSync])

  // Senkron mesajını language değiştiğinde yenile
  const [syncWalletAdopted, setSyncWalletAdopted] = useState(false)
  const [syncUploaded, setSyncUploaded] = useState(0)
  const [syncDownloaded, setSyncDownloaded] = useState(0)
  const [syncWalletChanged, setSyncWalletChanged] = useState(false)
  const [syncSettingsAdopted, setSyncSettingsAdopted] = useState(false)
  useEffect(() => {
    if (!i18n.language) return
    // Sync verileri yukarıdaki doSync içinden alınır; language değişince mesajı yenile.
    const msg = buildSyncMessage(
      (key, options) => i18n.t(key, options),
      {
        uploaded: syncUploaded,
        downloaded: syncDownloaded,
        walletChanged: syncWalletChanged,
        settingsAdopted: syncSettingsAdopted,
        walletAdopted: syncWalletAdopted,
      },
    )
    setSyncMessage(msg)
  }, [i18n.language, syncUploaded, syncDownloaded, syncWalletChanged, syncSettingsAdopted, syncWalletAdopted])

  // Kullanıcı ayarı değiştirdiğinde damgayı ilerlet (buluta yazılacak sürüm bu olur).
  const handleSettingsChange = useCallback((s: AppSettings) => {
    updateSettings(s)
    setSettings(s)
  }, [])

  // Bilinmeyen bir yol (örn. /foo) ile girildiyse özel 404 sayfası göster.
  const notFound = window.location.pathname !== '/'
  if (notFound) {
    return (
      <Suspense fallback={<div className="loading"><div className="spinner" /></div>}>
        <NotFoundScreen />
      </Suspense>
    )
  }

  return (
    <main className="app">
      {offline && (
        <div className="offline-bar">
          {t('app.offline')}
        </div>
      )}
      <UpdateBar />
      {showOnboard && (
        <Onboarding
          onDone={() => {
            markOnboarded()
            setShowOnboard(false)
          }}
        />
      )}
      <div key={nav} className="page-enter">
        {nav === 'game' && (
          <GameScreen game={game} settings={settings} user={user} coins={wallet.coins} equipped={wallet.equipped} unlockedThemes={{ GOLD: wallet.goldUnlocked, ROSE: wallet.roseUnlocked }} onSettingsChange={handleSettingsChange} onSignIn={handleSignIn} onNav={setNav} />
        )}
        {nav === 'streak' && <StreakScreen streak={game.streak} freezes={game.freezes} coins={wallet.coins} onNav={setNav} />}
        {/* DÜELLO (izole modül) — kaldırmak için bu bloğu ve yukarıdaki lazy import'u sil. */}
        {nav === 'duel' && (
          <Suspense
            fallback={
              <div className="loading">
                <div className="spinner" />
              </div>
            }
          >
            <DuelScreen user={user} onSignIn={handleSignIn} onNav={setNav} onDuelStat={handleDuelStat} />
          </Suspense>
        )}
        {nav === 'stats' && <StatsScreen stats={game.stats} streak={game.streak} onNav={setNav} />}
        {/* ORTAK ÇÖZÜM (izole modül) — kaldırmak için bu bloğu ve yukarıdaki lazy import'u sil. */}
        {nav === 'coop' && (
          <Suspense
            fallback={
              <div className="loading">
                <div className="spinner" />
              </div>
            }
          >
            <CoopScreen user={user} onSignIn={handleSignIn} onNav={setNav} onCoopStat={handleCoopStat} />
          </Suspense>
        )}
      {nav === 'badges' && <BadgesScreen stats={game.stats} onNav={setNav} />}
      {nav === 'shop' && <ShopScreen wallet={wallet} onWallet={setWallet} onNav={setNav} />}
        {nav === 'admin' && (
          <AdminScreen user={user} wallet={wallet} onWallet={setWallet} onNav={setNav} />
        )}
        {nav === 'legal' && (
          <Suspense fallback={<div className="loading"><div className="spinner" /></div>}>
            <LegalScreen onNav={setNav} />
          </Suspense>
        )}
        {nav === 'settings' && (
          <SettingsScreen
            settings={settings}
            onChange={handleSettingsChange}
            user={user}
            isSyncing={isSyncing}
            syncMessage={syncMessage}
            unlockedThemes={{ GOLD: wallet.goldUnlocked, ROSE: wallet.roseUnlocked }}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncNow={handleSyncNow}
            onNav={setNav}
            onCleared={() => {
              game.refreshStats()
              game.setStats(loadStats())
            }}
            streak={game.streak}
            freezes={game.freezes}
            stats={game.stats}
            lastSuccessDay={lastSuccessDay}
          />
        )}
      </div>
    </main>
  )
}
