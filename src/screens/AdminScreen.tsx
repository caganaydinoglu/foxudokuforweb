// Yönetici paneli — yalnızca yönetici Google hesabıyla erişilebilir.
// Gerçek güvenlik sunucu tarafında (firestore.rules -> isAdmin()); bu ekran dekoratif
// bir şifre kapısı + "yöneticiye özel" uyarısı ile sarılmıştır.
import { useEffect, useState } from 'react'
import {
  Activity,
  ArrowLeft,
  Coins,
  Database,
  Flag,
  Lightbulb,
  Megaphone,
  RefreshCw,
  Search,
  Shield,
  Swords,
  Trash2,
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
  type FeatureFlags,
  type LiveRoom,
  type AdminUserSummary,
} from '../store/admin'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop' | 'admin'

const FEATURE_LABELS: Record<keyof FeatureFlags, string> = {
  duelEnabled: 'Düello modu',
  shopEnabled: 'Mağaza',
  statsEnabled: 'İstatistikler',
  onboardingEnabled: 'Karşılama (onboarding)',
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
  const [tab, setTab] = useState<'genel' | 'duyuru' | 'oyuncu' | 'odalar' | 'ozellik' | 'kendim'>('genel')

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

  // Kendime sınırsız para/ipucu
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

      <div className="page">
        <div className="duel-card" style={{ maxWidth: 900 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {tabs.map((t) => (
              <button
                key={t.id}
                className={tab === t.id ? 'btn' : 'btn ghost'}
                style={{ fontSize: 12, padding: '6px 10px' }}
                onClick={() => setTab(t.id)}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'genel' && (
          <div className="duel-card" style={{ maxWidth: 900 }}>
            <h3>
              <Activity size={18} /> Genel İstatistikler
            </h3>
            <button className="btn ghost" onClick={() => void refreshAgg()} disabled={aggLoading}>
              <RefreshCw size={14} /> {aggLoading ? 'Yükleniyor…' : 'Yenile'}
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
          <div className="duel-card" style={{ maxWidth: 900 }}>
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
          <div className="duel-card" style={{ maxWidth: 900 }}>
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
          <div className="duel-card" style={{ maxWidth: 900 }}>
            <h3>
              <Swords size={18} /> Canlı Düello Odaları
            </h3>
            <button className="btn ghost" onClick={() => void loadRooms()} disabled={roomsLoading}>
              <RefreshCw size={14} /> {roomsLoading ? 'Yükleniyor…' : 'Yenile'}
            </button>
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
          <div className="duel-card" style={{ maxWidth: 900 }}>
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

        {tab === 'kendim' && (
          <div className="duel-card" style={{ maxWidth: 900 }}>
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
      </div>
    </>
  )
}
