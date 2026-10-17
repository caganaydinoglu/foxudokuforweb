// Yönetici paneli — yalnızca yönetici Google hesabıyla erişilebilir.
// Gerçek güvenlik sunucu tarafında (firestore.rules -> isAdmin()); bu ekran dekoratif
// bir şifre kapısı + "yöneticiye özel" uyarısı ile sarılmıştır.
import { useEffect, useState } from 'react'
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

const FEATURE_LABELS: Record<keyof FeatureFlags, string> = {
  duelEnabled: 'Düello modu',
  shopEnabled: 'Mağaza',
  statsEnabled: 'İstatistikler',
  onboardingEnabled: 'Karşılama (onboarding)',
  maintenanceMode: 'Bakım modu',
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
      setAnnSaved('Kaydedildi.')
      setTimeout(() => setAnnSaved(null), 2000)
    } catch (e) {
      setAnnSaved('Hata: ' + (e instanceof Error ? e.message : 'bilinmeyen'))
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
      setCleanupMsg(`${n} oda silindi (24 saatten eski veya bitmiş).`)
      await logAdminAction('rooms_cleanup', `${n} oda`)
      void loadRooms()
    } catch (e) {
      setCleanupMsg('Hata: ' + (e instanceof Error ? e.message : 'bilinmeyen'))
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
      alert('Dışa aktarma hatası: ' + (e instanceof Error ? e.message : 'bilinmeyen'))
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
      alert('Hata: ' + (e instanceof Error ? e.message : 'bilinmeyen'))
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
            <button className="icon-btn" onClick={() => onNav('settings')} title="Geri">
              <ArrowLeft size={20} />
            </button>
            <h1 className="page-title">YÖNETİM PANELİ</h1>
          </div>
        </header>
        <div className="page">
          <div className="duel-card center">
            <Shield size={42} color="var(--error)" />
            <h3>Erişim reddedildi</h3>
            <p className="duel-note">
              Bu panel yalnızca yönetici hesabıyla erişilebilir. Yönetici Google hesabıyla
              ({ADMIN_EMAIL}) giriş yapmış olmalısınız.
            </p>
            <button className="btn" onClick={() => onNav('settings')}>
              <ArrowLeft size={16} /> GERİ DÖN
            </button>
          </div>
        </div>
      </>
    )
  }

  const tabs: { id: typeof tab; label: string; icon: React.ReactNode }[] = [
    { id: 'genel', label: 'Genel', icon: <Activity size={14} /> },
    { id: 'duyuru', label: 'Duyuru', icon: <Megaphone size={14} /> },
    { id: 'oyuncu', label: 'Oyuncu', icon: <Users size={14} /> },
    { id: 'odalar', label: 'Odalar', icon: <Swords size={14} /> },
    { id: 'ozellik', label: 'Özellikler', icon: <Flag size={14} /> },
    { id: 'kendim', label: 'Kendim', icon: <Coins size={14} /> },
    { id: 'liderlik', label: 'Liderlik', icon: <Trophy size={14} /> },
    { id: 'log', label: 'Log', icon: <Database size={14} /> },
  ]

  return (
    <>
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="icon-btn" onClick={() => onNav('settings')} title="Geri">
            <ArrowLeft size={20} />
          </button>
          <h1 className="page-title">YÖNETİM PANELİ</h1>
        </div>
        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--primary)' }}>YÖNETİCİ</div>
      </header>

      <div className="page admin-page">
        <div className="admin-layout">
          <div className="admin-sidebar">
            {tabs.map((t) => (
              <button
                key={t.id}
                className={tab === t.id ? 'btn' : 'btn ghost'}
                onClick={() => setTab(t.id)}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
          <div className="admin-content">
        {tab === 'genel' && (
          <div className="duel-card" >
            <h3>
              <Activity size={18} /> Genel İstatistikler
            </h3>
            <button className="btn ghost" onClick={() => void refreshAgg()} disabled={aggLoading}>
              <RefreshCw size={14} /> {aggLoading ? 'Yükleniyor…' : 'Yenile'}
            </button>
            <button className="btn ghost" onClick={() => void exportCsv()} style={{ marginLeft: 6 }}>
              <Download size={14} /> CSV İndir
            </button>
            {agg ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 8 }}>
                <div className="duel-scorebox">
                  <div className="duel-label">OYUNCU</div>
                  <div className="duel-bigscore">
                    <b>{agg.users}</b>
                  </div>
                </div>
                <div className="duel-scorebox">
                  <div className="duel-label">ODA (toplam)</div>
                  <div className="duel-bigscore">
                    <b>{agg.rooms}</b>
                  </div>
                </div>
                <div className="duel-scorebox">
                  <div className="duel-label">AKTİF ODA</div>
                  <div className="duel-bigscore">
                    <b>{agg.activeRooms}</b>
                  </div>
                </div>
              </div>
            ) : (
              <p className="duel-note">Yükleniyor…</p>
            )}
            <p className="duel-note" style={{ marginTop: 8 }}>
              Not: Oyuncu sayısı Firestore'daki <code>users</code> koleksiyonundan okunur. Oyuncuların
              meta belgesi yazması için giriş yapmış olmaları gerekir.
            </p>
          </div>
        )}

        {tab === 'duyuru' && (
          <div className="duel-card" >
            <h3>
              <Megaphone size={18} /> Duyuru Yayınla
            </h3>
            <p className="duel-note">Boş bırakıp kaydedersen duyuru kaldırılır. Tüm oyunculara gösterilir.</p>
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
              placeholder="Duyuru metni…"
            />
            <div className="btn-row" style={{ width: '100%', marginTop: 8 }}>
              <button className="btn" onClick={() => void saveAnn()} disabled={annLoading}>
                <Megaphone size={16} /> {annLoading ? 'Kaydediliyor…' : 'YAYINLA'}
              </button>
              <button className="btn ghost" onClick={() => setAnnouncementText('')}>
                TEMİZLE
              </button>
            </div>
            {annSaved && <p className="duel-note" style={{ color: 'var(--primary)', marginTop: 8 }}>{annSaved}</p>}
          </div>
        )}

        {tab === 'oyuncu' && (
          <div className="duel-card" >
            <h3>
              <Users size={18} /> Oyuncu Arama
            </h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="duel-input"
                style={{ fontSize: 14, letterSpacing: 0, textAlign: 'left', padding: '10px 12px' }}
                placeholder="E-posta, isim veya UID ara…"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
              />
              <button className="btn ghost" onClick={() => void loadUsers()} disabled={usersLoading}>
                <RefreshCw size={14} /> {usersLoading ? '…' : 'Yükle'}
              </button>
            </div>
            <div style={{ marginTop: 10, maxHeight: 360, overflow: 'auto' }}>
              {filteredUsers.length === 0 ? (
                <p className="duel-note">Kayıt yok veya arama sonucu boş.</p>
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
                    <div style={{ fontWeight: 800 }}>{u.displayName ?? '(isimsiz)'}</div>
                    <div style={{ color: 'var(--on-surface-variant)' }}>{u.email ?? u.uid}</div>
                    <div style={{ color: 'var(--on-surface-variant)', marginTop: 2 }}>
                      Oyun: {u.gameCount} • Skor: {u.totalScore} • UID: {u.uid.slice(0, 8)}…
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                      <button
                        className="btn ghost"
                        style={{ fontSize: 11, padding: '4px 8px' }}
                        onClick={() => void openDetail(u)}
                      >
                        Detay
                      </button>
                      <button
                        className={u.banned ? 'btn' : 'btn ghost'}
                        style={{ fontSize: 11, padding: '4px 8px', background: u.banned ? 'var(--error)' : undefined }}
                        onClick={() => void toggleBan(u)}
                      >
                        {u.banned ? 'Engeli Kaldır' : 'Engelle'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <p className="duel-note" style={{ marginTop: 8 }}>
              Oyuncu listesi Firestore <code>users</code> koleksiyonundan okunur (yalnızca yönetici).
            </p>
          </div>
        )}

        {tab === 'odalar' && (
          <div className="duel-card" >
            <h3>
              <Swords size={18} /> Canlı Düello Odaları
            </h3>
            <button className="btn ghost" onClick={() => void loadRooms()} disabled={roomsLoading}>
              <RefreshCw size={14} /> {roomsLoading ? 'Yükleniyor…' : 'Yenile'}
            </button>
            <button
              className="btn ghost"
              onClick={() => void doCleanup()}
              disabled={cleanupLoading}
              style={{ marginLeft: 6 }}
            >
              <Trash2 size={14} /> {cleanupLoading ? 'Temizleniyor…' : '24s+ / bitmiş odaları sil'}
            </button>
            {cleanupMsg && <p className="duel-note" style={{ marginTop: 6 }}>{cleanupMsg}</p>}
            <div style={{ marginTop: 10, maxHeight: 360, overflow: 'auto' }}>
              {rooms.length === 0 ? (
                <p className="duel-note">Oda yok.</p>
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
                        {r.code} • {r.status.toUpperCase()} • TUR {r.round}
                      </div>
                      <div style={{ color: 'var(--on-surface-variant)' }}>
                        {r.hostName} vs {r.guestName ?? '—'}
                      </div>
                    </div>
                    <div style={{ color: 'var(--on-surface-variant)', fontSize: 11 }}>
                      {r.updatedAt ? new Date(r.updatedAt).toLocaleTimeString('tr-TR') : ''}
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
              <Flag size={18} /> Özellik Anahtarları
            </h3>
            <p className="duel-note">Değişiklikler anında kaydedilir. İstemci tarafında okunup uygulanır.</p>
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
                  <span style={{ fontWeight: 700 }}>{FEATURE_LABELS[k]}</span>
                  <button
                    className={flags[k] ? 'btn' : 'btn ghost'}
                    style={{ fontSize: 12, padding: '6px 12px' }}
                    onClick={() => void toggleFlag(k)}
                    disabled={flagsLoading}
                  >
                    {flags[k] ? 'AÇIK' : 'KAPALI'}
                  </button>
                </div>
              ))
            ) : (
              <p className="duel-note">Yükleniyor…</p>
            )}
          </div>
        )}

        {tab === 'liderlik' && (
          <div className="duel-card">
            <h3>
              <Trophy size={18} /> Liderlik Tablosu
            </h3>
            <button className="btn ghost" onClick={() => void loadLb()} disabled={lbLoading}>
              <RefreshCw size={14} /> {lbLoading ? 'Yükleniyor…' : 'Yenile'}
            </button>
            <div style={{ marginTop: 10, maxHeight: 420, overflow: 'auto' }}>
              {leaderboard.length === 0 ? (
                <p className="duel-note">Kayıt yok.</p>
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
                      <span style={{ fontWeight: 700 }}>{e.displayName ?? '(isimsiz)'}</span>
                      <div style={{ color: 'var(--on-surface-variant)', fontSize: 11 }}>{e.email ?? e.uid.slice(0, 8)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 900, color: 'var(--primary)' }}>{e.totalScore}</div>
                      <div style={{ color: 'var(--on-surface-variant)', fontSize: 11 }}>{e.gameCount} oyun</div>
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
              <Database size={18} /> Admin Log
            </h3>
            <button className="btn ghost" onClick={() => void loadLog()} disabled={logLoading}>
              <RefreshCw size={14} /> {logLoading ? 'Yükleniyor…' : 'Yenile'}
            </button>
            <div style={{ marginTop: 10, maxHeight: 420, overflow: 'auto' }}>
              {adminLog.length === 0 ? (
                <p className="duel-note">Kayıt yok.</p>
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
                      {new Date(l.at).toLocaleString('tr-TR')}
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
              <Coins size={18} /> Kendime Sınırsız Para / İpucu
            </h3>
            <p className="duel-note">
              Cüzdanınızı maksimum seviyeye çıkarır (999999 tilki parası, 99 ipucu, 99 bedava ipucu,
              tüm güçlendirmeler, temalar açık). Buluta da senkronlanır.
            </p>
            <div className="btn-row" style={{ width: '100%', marginTop: 8 }}>
              <button className="btn" onClick={grantSelf}>
                <Coins size={16} /> SINIRSIZ YAP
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
              Mevcut: {wallet.coins} tilki parası • {wallet.hints} ipucu • {wallet.freeHints} bedava ipucu
            </div>
          </div>
        )}
        {detailUser && (
          <div className="overlay">
            <div className="dialog">
              <h2>{detailUser.displayName ?? '(isimsiz)'}</h2>
              <p style={{ color: 'var(--on-surface-variant)', fontSize: 13 }}>{detailUser.email ?? detailUser.uid}</p>
              <div style={{ marginTop: 10, fontSize: 13 }}>
                <div>Oyun sayısı: {detailGameCount === null ? '…' : detailGameCount} (kayıtlı tur)</div>
                <div>Toplam skor: {detailUser.totalScore}</div>
                <div>Kayıtlı oyun (meta): {detailUser.gameCount}</div>
                <div>Durum: {detailUser.banned ? 'ENGELLİ' : 'Aktif'}</div>
              </div>
              {detailLoading && <p className="duel-note">Yükleniyor…</p>}
              <div className="btn-row" style={{ width: '100%', marginTop: 12 }}>
                <button className="btn ghost" onClick={() => setDetailUser(null)}>
                  KAPAT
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
