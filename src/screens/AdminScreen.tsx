// Yönetici paneli — yalnızca yönetici Google hesabıyla erişilebilir.
// Gerçek güvenlik sunucu tarafında (firestore.rules -> isAdmin()); bu ekran dekoratif
// bir şifre kapısı + "yöneticiye özel" uyarısı ile sarılmıştır.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Activity,
  ArrowLeft,
  Coins,
  Database,
  Download,
  Flag,
  Lightbulb,
  Megaphone,
  RefreshCw,
  Search,
  Shield,
  Swords,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react'
import i18n from '../i18n'
import type { AuthUser } from '../store/firebase'
import type { Wallet } from '../store/wallet'
import {
  ADMIN_EMAIL,
  clearAnnouncement,
  getAggregateStats,
  getFeatureFlags,
  getAnnouncement,
  isAdminUser,
  listLiveRooms,
  listUsers,
  setAnnouncement,
  setFeatureFlag,
  getLeaderboard,
  getAdminLog,
  logAdminAction,
  exportUsersCsv,
  deleteOldRooms,
  setUserBanned,
  type FeatureFlags,
  type LiveRoom,
  type AdminUserSummary,
  type LeaderboardEntry,
  type AdminLogEntry,
} from '../store/admin'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop' | 'admin'

const FEATURE_LABEL_KEYS: Record<keyof FeatureFlags, string> = {
  duelEnabled: 'admin.features.labels.duel',
  shopEnabled: 'admin.features.labels.shop',
  statsEnabled: 'admin.features.labels.stats',
  onboardingEnabled: 'admin.features.labels.onboarding',
  maintenanceMode: 'admin.features.labels.maintenance',
}

export function AdminScreen({
  user,
  wallet,
  onWallet,
  onNav,
}: {
  user: AuthUser | null
  wallet: Wallet
  onWallet: (w: Wallet) => void
  onNav: (n: Nav) => void
}) {
  const { t } = useTranslation()
  const isAdmin = isAdminUser(user)

  // Sekmeler
  const [tab, setTab] = useState<'genel' | 'duyuru' | 'oyuncu' | 'odalar' | 'ozellik' | 'kendim' | 'liderlik' | 'log'>('genel')

  // Genel istatistikler
  const [agg, setAgg] = useState<{ users: number; rooms: number; activeRooms: number } | null>(null)
  const [aggLoading, setAggLoading] = useState(false)
  const refreshAgg = async () => {
    setAggLoading(true)
    try {
      setAgg(await getAggregateStats())
    } finally {
      setAggLoading(false)
    }
  }
  useEffect(() => {
    if (isAdmin) void refreshAgg()
  }, [isAdmin])

  // Duyuru
  const [announcement, setAnnouncementText] = useState('')
  const [annSaved, setAnnSaved] = useState<string | null>(null)
  const [annLoading, setAnnLoading] = useState(false)
  useEffect(() => {
    if (!isAdmin) return
    void getAnnouncement().then((a) => {
      if (a) setAnnouncementText(a.text)
    })
  }, [isAdmin])
  const saveAnn = async () => {
    setAnnLoading(true)
    try {
      if (announcement.trim()) await setAnnouncement(announcement.trim())
      else await clearAnnouncement()
      setAnnSaved(t('admin.announcement.saved'))
      setTimeout(() => setAnnSaved(null), 2000)
    } catch (e) {
      setAnnSaved(t('admin.error', { message: e instanceof Error ? e.message : t('admin.unknownError') }))
    } finally {
      setAnnLoading(false)
    }
  }

  // Oyuncu arama
  const [users, setUsers] = useState<AdminUserSummary[]>([])
  const [userQuery, setUserQuery] = useState('')
  const [usersLoading, setUsersLoading] = useState(false)
  const loadUsers = async () => {
    setUsersLoading(true)
    try {
      setUsers(await listUsers())
    } finally {
      setUsersLoading(false)
    }
  }
  useEffect(() => {
    if (isAdmin && tab === 'oyuncu' && users.length === 0) void loadUsers()
  }, [isAdmin, tab])
  const filteredUsers = users.filter((u) => {
    const q = userQuery.trim().toLowerCase()
    if (!q) return true
    return (u.email ?? '').toLowerCase().includes(q) || (u.displayName ?? '').toLowerCase().includes(q) || u.uid.toLowerCase().includes(q)
  })

  // Canlı odalar
  const [rooms, setRooms] = useState<LiveRoom[]>([])
  const [roomsLoading, setRoomsLoading] = useState(false)
  const loadRooms = async () => {
    setRoomsLoading(true)
    try {
      setRooms(await listLiveRooms())
    } finally {
      setRoomsLoading(false)
    }
  }
  useEffect(() => {
    if (isAdmin && tab === 'odalar') void loadRooms()
  }, [isAdmin, tab])

  // Özellik anahtarları
  const [flags, setFlags] = useState<FeatureFlags | null>(null)
  const [flagsLoading, setFlagsLoading] = useState(false)
  useEffect(() => {
    if (!isAdmin) return
    void getFeatureFlags().then(setFlags)
  }, [isAdmin])
  const toggleFlag = async (key: keyof FeatureFlags) => {
    if (!flags) return
    const next = !flags[key]
    setFlags({ ...flags, [key]: next })
    setFlagsLoading(true)
    try {
      await setFeatureFlag(key, next)
    } finally {
      setFlagsLoading(false)
    }
  }

  // Oyuncu detay modalı
  const [detailUser, setDetailUser] = useState<AdminUserSummary | null>(null)
  const [detailGameCount, setDetailGameCount] = useState<number | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const openDetail = async (u: AdminUserSummary) => {
    setDetailUser(u)
    setDetailGameCount(null)
    setDetailLoading(true)
    try {
      const m = await import('firebase/firestore')
      const app = await import('firebase/app')
      const apps = app.getApps()
      if (!apps.length) throw new Error('no app')
      const db = m.getFirestore(apps[0])
      const snap = await m.getDocs(m.collection(db, 'users', u.uid, 'game_stats'))
      setDetailGameCount(snap.size)
    } catch {
      setDetailGameCount(0)
    } finally {
      setDetailLoading(false)
    }
  }
  // Liderlik tablosu
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [lbLoading, setLbLoading] = useState(false)
  const loadLb = async () => {
    setLbLoading(true)
    try {
      setLeaderboard(await getLeaderboard(20))
    } finally {
      setLbLoading(false)
    }
  }
  useEffect(() => {
    if (isAdmin && tab === 'liderlik') void loadLb()
  }, [isAdmin, tab])

  // Admin log
  const [adminLog, setAdminLog] = useState<AdminLogEntry[]>([])
  const [logLoading, setLogLoading] = useState(false)
  const loadLog = async () => {
    setLogLoading(true)
    try {
      setAdminLog(await getAdminLog(40))
    } finally {
      setLogLoading(false)
    }
  }
  useEffect(() => {
    if (isAdmin && tab === 'log') void loadLog()
  }, [isAdmin, tab])

  // Oda temizliği
  const [cleanupMsg, setCleanupMsg] = useState<string | null>(null)
  const [cleanupLoading, setCleanupLoading] = useState(false)
  const doCleanup = async () => {
    setCleanupLoading(true)
    setCleanupMsg(null)
    try {
      const n = await deleteOldRooms(24 * 60 * 60 * 1000)
      setCleanupMsg(t('admin.rooms.cleanupDone', { total: n }))
      await logAdminAction('rooms_cleanup', t('admin.rooms.cleanupLog', { total: n }))
      void loadRooms()
    } catch (e) {
      setCleanupMsg(t('admin.error', { message: e instanceof Error ? e.message : t('admin.unknownError') }))
    } finally {
      setCleanupLoading(false)
    }
  }

  // Veri dışa aktarma
  const exportCsv = async () => {
    try {
      const csv = await exportUsersCsv()
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `foxudoku-users-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      await logAdminAction('export_csv')
    } catch (e) {
      alert(t('admin.exportError', { message: e instanceof Error ? e.message : t('admin.unknownError') }))
    }
  }

  // Ban toggle
  const toggleBan = async (u: AdminUserSummary) => {
    const next = !u.banned
    try {
      await setUserBanned(u.uid, next)
      setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, banned: next } : x)))
      await logAdminAction(next ? 'user_ban' : 'user_unban', u.email ?? u.uid)
    } catch (e) {
      alert(t('admin.error', { message: e instanceof Error ? e.message : t('admin.unknownError') }))
    }
  }

  const grantSelf = () => {
    const next: Wallet = {
      ...wallet,
      coins: 999999,
      hints: 99,
      freeHints: 99,
      freezes: 2,
      shields: 99,
      mults: 99,
      openers: 99,
      goldUnlocked: true,
      roseUnlocked: true,
    }
    onWallet(next)
  }

  if (!isAdmin) {
    return (
      <>
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="icon-btn" onClick={() => onNav('settings')} title={t('common.back')}>
              <ArrowLeft size={20} />
            </button>
            <h1 className="page-title">{t('admin.title')}</h1>
          </div>
        </header>
        <div className="page">
          <div className="duel-card center">
            <Shield size={42} color="var(--error)" />
            <h3>{t('admin.accessDenied')}</h3>
            <p className="duel-note">
              {t('admin.accessDeniedNote', { email: ADMIN_EMAIL })}
            </p>
            <button className="btn" onClick={() => onNav('settings')}>
              <ArrowLeft size={16} /> {t('admin.back')}
            </button>
          </div>
        </div>
      </>
    )
  }

  const tabs: { id: typeof tab; label: string; icon: React.ReactNode }[] = [
    { id: 'genel', label: t('admin.tab.general'), icon: <Activity size={14} /> },
    { id: 'duyuru', label: t('admin.tab.announcement'), icon: <Megaphone size={14} /> },
    { id: 'oyuncu', label: t('admin.tab.player'), icon: <Users size={14} /> },
    { id: 'odalar', label: t('admin.tab.rooms'), icon: <Swords size={14} /> },
    { id: 'ozellik', label: t('admin.tab.features'), icon: <Flag size={14} /> },
    { id: 'kendim', label: t('admin.tab.self'), icon: <Coins size={14} /> },
    { id: 'liderlik', label: t('admin.tab.leaderboard'), icon: <Trophy size={14} /> },
    { id: 'log', label: t('admin.tab.log'), icon: <Database size={14} /> },
  ]

  return (
    <>
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="icon-btn" onClick={() => onNav('settings')} title={t('common.back')}>
            <ArrowLeft size={20} />
          </button>
          <h1 className="page-title">{t('admin.title')}</h1>
        </div>
        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--primary)' }}>{t('admin.role')}</div>
      </header>

      <div className="page admin-page">
        <div className="admin-layout">
          <div className="admin-sidebar">
            {tabs.map((tb) => (
              <button
                key={tb.id}
                className={tab === tb.id ? 'btn' : 'btn ghost'}
                onClick={() => setTab(tb.id)}
              >
                {tb.icon} {tb.label}
              </button>
            ))}
          </div>
          <div className="admin-content">
        {tab === 'genel' && (
          <div className="duel-card" >
            <h3>
              <Activity size={18} /> {t('admin.stats.title')}
            </h3>
            <button className="btn ghost" onClick={() => void refreshAgg()} disabled={aggLoading}>
              <RefreshCw size={14} /> {aggLoading ? t('common.loading') : t('admin.refresh')}
            </button>
            <button className="btn ghost" onClick={() => void exportCsv()} style={{ marginLeft: 6 }}>
              <Download size={14} /> {t('admin.exportCsv')}
            </button>
            {agg ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 8 }}>
                <div className="duel-scorebox">
                  <div className="duel-label">{t('admin.stats.players')}</div>
                  <div className="duel-bigscore">
                    <b>{agg.users}</b>
                  </div>
                </div>
                <div className="duel-scorebox">
                  <div className="duel-label">{t('admin.stats.rooms')}</div>
                  <div className="duel-bigscore">
                    <b>{agg.rooms}</b>
                  </div>
                </div>
                <div className="duel-scorebox">
                  <div className="duel-label">{t('admin.stats.activeRooms')}</div>
                  <div className="duel-bigscore">
                    <b>{agg.activeRooms}</b>
                  </div>
                </div>
              </div>
            ) : (
              <p className="duel-note">{t('common.loading')}</p>
            )}
            <p className="duel-note" style={{ marginTop: 8 }}>
              {t('admin.stats.notePrefix')} <code>users</code>{t('admin.stats.noteSuffix')}
            </p>
          </div>
        )}

        {tab === 'duyuru' && (
          <div className="duel-card" >
            <h3>
              <Megaphone size={18} /> {t('admin.announcement.title')}
            </h3>
            <p className="duel-note">{t('admin.announcement.note')}</p>
            <textarea
              value={announcement}
              onChange={(e) => setAnnouncementText(e.target.value)}
              rows={4}
              style={{
                width: '100%',
                background: 'var(--bg)',
                color: 'var(--on-bg)',
                border: '1px solid var(--border-soft)',
                borderRadius: 12,
                padding: 12,
                fontFamily: 'inherit',
                fontSize: 14,
                resize: 'vertical',
              }}
              placeholder={t('admin.announcement.placeholder')}
            />
            <div className="btn-row" style={{ width: '100%', marginTop: 8 }}>
              <button className="btn" onClick={() => void saveAnn()} disabled={annLoading}>
                <Megaphone size={16} /> {annLoading ? t('admin.announcement.publishing') : t('admin.announcement.publish')}
              </button>
              <button className="btn ghost" onClick={() => setAnnouncementText('')}>
                {t('admin.announcement.clear')}
              </button>
            </div>
            {annSaved && <p className="duel-note" style={{ color: 'var(--primary)', marginTop: 8 }}>{annSaved}</p>}
          </div>
        )}

        {tab === 'oyuncu' && (
          <div className="duel-card" >
            <h3>
              <Users size={18} /> {t('admin.player.title')}
            </h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="duel-input"
                style={{ fontSize: 14, letterSpacing: 0, textAlign: 'left', padding: '10px 12px' }}
                placeholder={t('admin.player.searchPlaceholder')}
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
              />
              <button className="btn ghost" onClick={() => void loadUsers()} disabled={usersLoading}>
                <RefreshCw size={14} /> {usersLoading ? '…' : t('admin.load')}
              </button>
            </div>
            <div style={{ marginTop: 10, maxHeight: 360, overflow: 'auto' }}>
              {filteredUsers.length === 0 ? (
                <p className="duel-note">{t('admin.player.empty')}</p>
              ) : (
                filteredUsers.map((u) => (
                  <div
                    key={u.uid}
                    style={{
                      background: 'var(--bg)',
                      borderRadius: 10,
                      padding: '8px 10px',
                      marginBottom: 6,
                      fontSize: 12,
                    }}
                  >
                    <div style={{ fontWeight: 800 }}>{u.displayName ?? t('admin.unnamed')}</div>
                    <div style={{ color: 'var(--on-surface-variant)' }}>{u.email ?? u.uid}</div>
                    <div style={{ color: 'var(--on-surface-variant)', marginTop: 2 }}>
                      {t('admin.player.meta', { games: u.gameCount, score: u.totalScore, uid: u.uid.slice(0, 8) })}
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                      <button
                        className="btn ghost"
                        style={{ fontSize: 11, padding: '4px 8px' }}
                        onClick={() => void openDetail(u)}
                      >
                        {t('admin.player.detail')}
                      </button>
                      <button
                        className={u.banned ? 'btn' : 'btn ghost'}
                        style={{ fontSize: 11, padding: '4px 8px', background: u.banned ? 'var(--error)' : undefined }}
                        onClick={() => void toggleBan(u)}
                      >
                        {u.banned ? t('admin.player.unban') : t('admin.player.ban')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <p className="duel-note" style={{ marginTop: 8 }}>
              {t('admin.player.notePrefix')} <code>users</code>{t('admin.player.noteSuffix')}
            </p>
          </div>
        )}

        {tab === 'odalar' && (
          <div className="duel-card" >
            <h3>
              <Swords size={18} /> {t('admin.rooms.title')}
            </h3>
            <button className="btn ghost" onClick={() => void loadRooms()} disabled={roomsLoading}>
              <RefreshCw size={14} /> {roomsLoading ? t('common.loading') : t('admin.refresh')}
            </button>
            <button
              className="btn ghost"
              onClick={() => void doCleanup()}
              disabled={cleanupLoading}
              style={{ marginLeft: 6 }}
            >
              <Trash2 size={14} /> {cleanupLoading ? t('admin.rooms.cleaning') : t('admin.rooms.cleanup')}
            </button>
            {cleanupMsg && <p className="duel-note" style={{ marginTop: 6 }}>{cleanupMsg}</p>}
            <div style={{ marginTop: 10, maxHeight: 360, overflow: 'auto' }}>
              {rooms.length === 0 ? (
                <p className="duel-note">{t('admin.rooms.empty')}</p>
              ) : (
                rooms.map((r) => (
                  <div
                    key={r.code}
                    style={{
                      background: 'var(--bg)',
                      borderRadius: 10,
                      padding: '8px 10px',
                      marginBottom: 6,
                      fontSize: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800 }}>
                        {r.code} • {r.status.toUpperCase()} • {t('admin.rooms.round', { round: r.round })}
                      </div>
                      <div style={{ color: 'var(--on-surface-variant)' }}>
                        {r.hostName} vs {r.guestName ?? '—'}
                      </div>
                    </div>
                    <div style={{ color: 'var(--on-surface-variant)', fontSize: 11 }}>
                      {r.updatedAt ? new Date(r.updatedAt).toLocaleTimeString(i18n.resolvedLanguage || 'tr') : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'ozellik' && (
          <div className="duel-card" >
            <h3>
              <Flag size={18} /> {t('admin.features.title')}
            </h3>
            <p className="duel-note">{t('admin.features.note')}</p>
            {flags ? (
              (Object.keys(flags) as (keyof FeatureFlags)[]).map((k) => (
                <div
                  key={k}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 0',
                    borderBottom: '1px solid var(--border-soft)',
                  }}
                >
                  <span style={{ fontWeight: 700 }}>{t(FEATURE_LABEL_KEYS[k])}</span>
                  <button
                    className={flags[k] ? 'btn' : 'btn ghost'}
                    style={{ fontSize: 12, padding: '6px 12px' }}
                    onClick={() => void toggleFlag(k)}
                    disabled={flagsLoading}
                  >
                    {flags[k] ? t('admin.features.on') : t('admin.features.off')}
                  </button>
                </div>
              ))
            ) : (
              <p className="duel-note">{t('common.loading')}</p>
            )}
          </div>
        )}

        {tab === 'liderlik' && (
          <div className="duel-card">
            <h3>
              <Trophy size={18} /> {t('admin.leaderboard.title')}
            </h3>
            <button className="btn ghost" onClick={() => void loadLb()} disabled={lbLoading}>
              <RefreshCw size={14} /> {lbLoading ? t('common.loading') : t('admin.refresh')}
            </button>
            <div style={{ marginTop: 10, maxHeight: 420, overflow: 'auto' }}>
              {leaderboard.length === 0 ? (
                <p className="duel-note">{t('admin.noRecords')}</p>
              ) : (
                leaderboard.map((e, i) => (
                  <div
                    key={e.uid}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 10px',
                      marginBottom: 4,
                      background: 'var(--bg)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  >
                    <div>
                      <span style={{ fontWeight: 900, marginRight: 8 }}>#{i + 1}</span>
                      <span style={{ fontWeight: 700 }}>{e.displayName ?? t('admin.unnamed')}</span>
                      <div style={{ color: 'var(--on-surface-variant)', fontSize: 11 }}>{e.email ?? e.uid.slice(0, 8)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 900, color: 'var(--primary)' }}>{e.totalScore}</div>
                      <div style={{ color: 'var(--on-surface-variant)', fontSize: 11 }}>{t('admin.leaderboard.games', { total: e.gameCount })}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'log' && (
          <div className="duel-card">
            <h3>
              <Database size={18} /> {t('admin.log.title')}
            </h3>
            <button className="btn ghost" onClick={() => void loadLog()} disabled={logLoading}>
              <RefreshCw size={14} /> {logLoading ? t('common.loading') : t('admin.refresh')}
            </button>
            <div style={{ marginTop: 10, maxHeight: 420, overflow: 'auto' }}>
              {adminLog.length === 0 ? (
                <p className="duel-note">{t('admin.noRecords')}</p>
              ) : (
                adminLog.map((l, i) => (
                  <div
                    key={i}
                    style={{
                      padding: '6px 10px',
                      marginBottom: 4,
                      background: 'var(--bg)',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{l.action}</div>
                    {l.detail && <div style={{ color: 'var(--on-surface-variant)' }}>{l.detail}</div>}
                    <div style={{ color: 'var(--on-surface-variant)', fontSize: 10, marginTop: 2 }}>
                      {new Date(l.at).toLocaleString(i18n.resolvedLanguage || 'tr')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'kendim' && (
          <div className="duel-card">
            <h3>
              <Coins size={18} /> {t('admin.self.title')}
            </h3>
            <p className="duel-note">
              {t('admin.self.note')}
            </p>
            <div className="btn-row" style={{ width: '100%', marginTop: 8 }}>
              <button className="btn" onClick={grantSelf}>
                <Coins size={16} /> {t('admin.self.grant')}
              </button>
              <button
                className="btn ghost"
                onClick={() => {
                  onWallet({ ...wallet, coins: wallet.coins + 1000 })
                }}
              >
                <Coins size={16} /> +1000
              </button>
            </div>
            <div style={{ marginTop: 12, fontSize: 12, color: 'var(--on-surface-variant)' }}>
              {t('admin.self.current', { coins: wallet.coins, hints: wallet.hints, freeHints: wallet.freeHints })}
            </div>
          </div>
        )}
        {detailUser && (
          <div className="overlay">
            <div className="dialog">
              <h2>{detailUser.displayName ?? t('admin.unnamed')}</h2>
              <p style={{ color: 'var(--on-surface-variant)', fontSize: 13 }}>{detailUser.email ?? detailUser.uid}</p>
              <div style={{ marginTop: 10, fontSize: 13 }}>
                <div>{t('admin.detail.games', { total: detailGameCount === null ? '…' : detailGameCount })}</div>
                <div>{t('admin.detail.totalScore', { score: detailUser.totalScore })}</div>
                <div>{t('admin.detail.metaGames', { games: detailUser.gameCount })}</div>
                <div>{t('admin.detail.status', { status: detailUser.banned ? t('admin.detail.banned') : t('admin.detail.active') })}</div>
              </div>
              {detailLoading && <p className="duel-note">{t('common.loading')}</p>}
              <div className="btn-row" style={{ width: '100%', marginTop: 12 }}>
                <button className="btn ghost" onClick={() => setDetailUser(null)}>
                  {t('admin.detail.close')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  </div>
    </>
  )
}
