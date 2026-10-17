import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './index.css'
import { useSudokuGame, type SavedStat } from './game/useSudokuGame'
import { loadSettings, saveSettings, type AppSettings } from './store/settings'
import { loadStats } from './store/stats'
import {
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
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
import { Onboarding, markOnboarded, shouldShowOnboarding } from './components/Onboarding'
import { earnForGame, loadWallet, type Wallet } from './store/wallet'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop'

export default function App() {
  const [nav, setNav] = useState<Nav>('game')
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

  // Bitmiş oyunları giriş varsa buluta yükle + tilki parası kazandır
  const userRef = useRef(user)
  userRef.current = user
  const handleStatSaved = useCallback((s: SavedStat) => {
    const u = userRef.current
    if (u) void uploadStat(u, s)
    setWallet(earnForGame(s.score > 0 && s.badge !== 'Başarısız', s.score))
  }, [])

  const game = useSudokuGame(handleStatSaved)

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

  const doSync = useCallback(
    async (u: AuthUser) => {
      setIsSyncing(true)
      setSyncMessage('Bulut ile senkronize ediliyor…')
      try {
        const res = await syncWithCloud(u, game.stats)
        game.setStats(res.merged)
        setSyncMessage(`Senkronizasyon tamamlandı (${res.uploaded} yüklendi, ${res.downloaded} indirildi).`)
      } catch (e) {
        setSyncMessage(e instanceof Error ? e.message : 'Senkronizasyon hatası.')
      } finally {
        setIsSyncing(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game.stats],
  )

  const handleSignIn = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setSyncMessage('Firebase yapılandırılmadı. `.env` dosyasına web yapılandırmanı ekle (README’ye bak).')
      setNav('settings')
      return
    }
    setIsSyncing(true)
    setSyncMessage('Google ile giriş yapılıyor…')
    try {
      const u = await signInWithGoogle()
      setUser(u)
      setSyncMessage('Google ile giriş başarılı!')
      await doSync(u)
    } catch (e) {
      setSyncMessage(e instanceof Error ? e.message : 'Giriş başarısız oldu.')
    } finally {
      setIsSyncing(false)
    }
  }, [doSync])

  const handleSignOut = useCallback(async () => {
    await signOutUser()
    setUser(null)
    setSyncMessage('Oturum kapatıldı.')
  }, [])

  const handleSyncNow = useCallback(() => {
    if (user) void doSync(user)
  }, [user, doSync])

  return (
    <main className="app">
      {offline && (
        <div className="offline-bar">
          Çevrimdışısın — skorlar bu cihazda saklanır, internet gelince senkronlanır.
        </div>
      )}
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
          <GameScreen game={game} settings={settings} user={user} coins={wallet.coins} onSignIn={handleSignIn} onNav={setNav} />
        )}
        {nav === 'streak' && <StreakScreen streak={game.streak} freezes={game.freezes} coins={wallet.coins} onNav={setNav} />}
        {nav === 'stats' && <StatsScreen stats={game.stats} onNav={setNav} />}
      {nav === 'badges' && <BadgesScreen stats={game.stats} onNav={setNav} />}
      {nav === 'shop' && <ShopScreen wallet={wallet} onWallet={setWallet} onNav={setNav} />}
        {nav === 'settings' && (
          <SettingsScreen
            settings={settings}
            onChange={setSettings}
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
          />
        )}
      </div>
    </main>
  )
}
