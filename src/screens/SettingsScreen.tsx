import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, BarChart3, BellRing, Cloud, Download, Lock, LogOut, RefreshCw, Scale, Shield } from 'lucide-react'
import { SUPPORTED_LANGUAGES, getStoredLang, setStoredLang, loadLanguage, type LangCode } from '../i18n'
import i18n from '../i18n'
import type { AppSettings, ThemeColor, ThemeMode } from '../store/settings'
import { GOLD_PRICE, ROSE_PRICE } from '../store/wallet'
import { isFirebaseConfigured, type AuthUser } from '../store/firebase'
import { GoogleLogo } from '../components/GoogleLogo'
import { TestLoginDialog } from '../components/TestLoginDialog'
import { WidgetSection } from '../components/WidgetSection'
import { clearStats, type GameStat } from '../store/stats'
import { snapReminderTime } from '../domain/streakReminder'
import {
  disablePush,
  isIos,
  isIosStandalone,
  isPushSupported,
  showTestNotification,
  subscribeToPush,
} from '../store/push'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop' | 'admin' | 'legal'

const COLORS: { id: ThemeColor; hex: string; price?: number; key?: 'GOLD' | 'ROSE' }[] = [
  { id: 'ORANGE', hex: '#FF8C00' },
  { id: 'CYAN', hex: '#00B8D4' },
  { id: 'EMERALD', hex: '#00E676' },
  { id: 'PURPLE', hex: '#A55EEA' },
  { id: 'GOLD', hex: '#FFD60A', price: GOLD_PRICE, key: 'GOLD' },
  { id: 'ROSE', hex: '#FF5FA2', price: ROSE_PRICE, key: 'ROSE' },
]

export function SettingsScreen({
  settings,
  onChange,
  user,
  isSyncing,
  syncMessage,
  unlockedThemes,
  onSignIn,
  onSignOut,
  onSyncNow,
  onNav,
  onCleared,
  streak,
  freezes,
  stats,
  lastSuccessDay,
}: {
  settings: AppSettings
  onChange: (s: AppSettings) => void
  user: AuthUser | null
  isSyncing: boolean
  syncMessage: string | null
  unlockedThemes: { GOLD: boolean; ROSE: boolean }
  onSignIn: () => void
  onSignOut: () => void
  onSyncNow: () => void
  onNav: (n: Nav) => void
  onCleared: () => void
  /** Akşam hatırlatıcısı kaydına yazılacak güncel seri bilgisi. */
  streak: number
  freezes: number
  /** Android widget anlık görüntüsü için son oyunlar. */
  stats: GameStat[]
  lastSuccessDay: string | null
}) {
  const [showDelete, setShowDelete] = useState(false)
  const [lang, setLang] = useState<LangCode>(() => getStoredLang())
  const [showAdminGate, setShowAdminGate] = useState(false)
  const [adminPw, setAdminPw] = useState('')
  const [adminErr, setAdminErr] = useState<string | null>(null)
  const [showTestLogin, setShowTestLogin] = useState(false)
  const [pushMsg, setPushMsg] = useState<string | null>(null)
  const [pushBusy, setPushBusy] = useState(false)
  // Gizli test girişi: "© 2026 FOXUDOKU" satırına 2 saniye içinde 5 kez
  // dokunulunca açılır. Ekranda hiçbir ipucu yoktur (kullanıcıya görünmez).
  const testTaps = useRef({ n: 0, t: 0 })
  const onCopyrightTap = () => {
    const now = Date.now()
    if (now - testTaps.current.t > 2000) testTaps.current.n = 0
    testTaps.current.n += 1
    testTaps.current.t = now
    if (testTaps.current.n >= 5) {
      testTaps.current.n = 0
      setShowTestLogin(true)
    }
  }
  const ADMIN_PW = 'foxu' // dekoratif kapı; asıl güvenlik sunucu tarafında (isAdmin e-posta kontrolü)

  const { t } = useTranslation()

  const isAdminAccount = !!user && user.email === 'aydinoglucagan@gmail.com'

  const tryAdmin = () => {
    if (!isAdminAccount) {
      setAdminErr(t('settings.adminErrAccount'))
      return
    }
    if (adminPw !== ADMIN_PW) {
      setAdminErr(t('settings.adminErrPw'))
      return
    }
    setShowAdminGate(false)
    setAdminPw('')
    setAdminErr(null)
    onNav('admin')
  }
  const set = <K extends keyof AppSettings>(k: K, v: AppSettings[K]) => onChange({ ...settings, [k]: v })

  // Akşam hatırlatıcısı: izin + push aboneliği yalnızca kullanıcı hareketiyle
  // (toggle tıklaması) kurulur. Tarayıcı bunu zorunlu kılar.
  const pushPrefs = () => ({
    reminderTime: settings.streakReminderTime,
    language: i18n.language,
    streak,
    freezes,
    lastSuccessDay,
  })

  const toggleReminder = async (next: boolean) => {
    if (pushBusy) return
    setPushMsg(null)
    if (!next) {
      set('streakReminderEnabled', false)
      setPushBusy(true)
      await disablePush()
      setPushBusy(false)
      return
    }
    setPushBusy(true)
    const result = await subscribeToPush(pushPrefs())
    setPushBusy(false)
    if (result === 'granted') {
      set('streakReminderEnabled', true)
      setPushMsg(t('settings.streakReminderEnabledMsg'))
      return
    }
    set('streakReminderEnabled', false)
    if (result === 'denied') setPushMsg(t('settings.streakReminderDenied'))
    else if (result === 'unsupported') setPushMsg(t('settings.streakReminderUnsupported'))
    else setPushMsg(t('settings.streakReminderError'))
  }

  // Ayar açık ama tarayıcı izni sonradan geri alınmışsa kullanıcıyı uyar.
  useEffect(() => {
    if (!settings.streakReminderEnabled) return
    if (!isPushSupported()) {
      setPushMsg(t('settings.streakReminderUnsupported'))
      return
    }
    if (Notification.permission !== 'granted') {
      setPushMsg(t('settings.streakReminderDenied'))
    } else if (isIos() && !isIosStandalone()) {
      setPushMsg(t('settings.streakReminderIosHint'))
    }
  }, [settings.streakReminderEnabled, t])

  const themeModeLabel = (m: ThemeMode) =>
    m === 'SYSTEM' ? t('settings.themeSystem') : m === 'LIGHT' ? t('settings.themeLight') : t('settings.themeDark')

  return (
    <>
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="icon-btn" onClick={() => onNav('game')} title={t('common.back')}>            <ArrowLeft size={20} />
          </button>
          <h1 className="page-title">{t('settings.title')}</h1>
        </div>
      </header>

      <div className="page settings">
        <div className="set-grid">
          <div className="set-col">
        <div className="center">
          <h3 style={{ margin: '8px 0' }}>{t('settings.languageTitle')}</h3>
          <div className="card" style={{ textAlign: 'left' }}>
            <div className="hl">{t('settings.interfaceLanguage')}</div>
            <select
              value={lang}
              onChange={(e) => {
                const code = e.target.value as LangCode
                setLang(code)
                void loadLanguage(code).then(() => {
                  i18n.changeLanguage(code)
                  setStoredLang(code)
                })
              }}
              style={{
                width: '100%',
                marginTop: 8,
                padding: '10px 12px',
                borderRadius: 12,
                background: 'var(--bg)',
                color: 'var(--on-bg)',
                border: '1px solid var(--border-soft)',
                fontFamily: 'inherit',
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native}
                </option>
              ))}
            </select>
            <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--on-surface-variant)' }}>
              {t('settings.languageNote')}
            </p>
          </div>
        </div>
        <div className="center">
          <h3 style={{ margin: '8px 0' }}>{t('settings.signInTitle')}</h3>
          <div className="card" style={{ textAlign: 'left' }}>
            {!isFirebaseConfigured ? (
              <>
                <div className="hl">{t('settings.cloudOff')}</div>
                <p style={{ margin: '8px 0' }}>
                  {t('settings.cloudOffDesc')}
                </p>
                <p style={{ margin: 0, fontSize: 13 }}>
                  {t('settings.cloudOffHint')}
                </p>
              </>
            ) : user ? (
              <>
                <div className="acct-row">
                  <div className="avatar-lg">
                    {user.photoUrl ? (
                      <img src={user.photoUrl} alt="" width={52} height={52} style={{ display: 'block', borderRadius: '50%' }} />
                    ) : (
                      (user.displayName?.slice(0, 1) ?? 'U').toUpperCase()
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b style={{ color: 'var(--on-bg)', display: 'block' }}>{user.displayName ?? t('auth.googleUser')}</b>
                    {user.email && (
                      <span style={{ fontSize: 12, wordBreak: 'break-all' }}>{user.email}</span>
                    )}
                  </div>
                </div>
                <div className="cloud-ok">
                  <Cloud size={15} style={{ verticalAlign: -2 }} /> {t('settings.cloudActive')}
                </div>
                <p style={{ margin: '8px 0 0', fontSize: 13 }}>
                  {t('settings.cloudDesc')}
                </p>
                {syncMessage && <div className="sync-msg">{syncMessage}</div>}
                <div className="btn-row">
                  <button className="btn" style={{ marginTop: 12 }} disabled={isSyncing} onClick={onSyncNow}>
                    <RefreshCw size={16} className={isSyncing ? 'spin' : undefined} />
                    {isSyncing ? t('settings.syncing') : t('settings.syncBtn')}
                  </button>
                  <button className="btn ghost" style={{ marginTop: 12 }} onClick={onSignOut}>
                    <LogOut size={16} /> {t('settings.signOut')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="hl">{t('settings.backupTitle')}</div>
                <p style={{ margin: '8px 0' }}>
                  {t('settings.backupDesc')}
                </p>
                {syncMessage && <div className="sync-msg">{syncMessage}</div>}
                <button className="btn" disabled={isSyncing} onClick={onSignIn}>
                  {!isSyncing && <GoogleLogo size={17} />} {isSyncing ? t('settings.signingIn') : t('settings.signInBtn')}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="center">
          <h3>{t('settings.appearance')}</h3>
          <div className="seg">
            {(['SYSTEM', 'LIGHT', 'DARK'] as ThemeMode[]).map((m) => (
              <button
                key={m}
                className={settings.themeMode === m ? 'sel' : ''}
                onClick={() => set('themeMode', m)}
              >
                {themeModeLabel(m)}
              </button>
            ))}
          </div>
        </div>

        <div className="center">
          <h3>{t('settings.themeColorTitle')}</h3>
          <div className="color-row">
            {COLORS.map((c) => {
              const locked = c.key ? !unlockedThemes[c.key] : false
              return (
                <button
                  key={c.id}
                  className={settings.themeColor === c.id && !locked ? 'color-dot sel' : 'color-dot'}
                  style={{ background: locked ? 'var(--secondary-btn)' : c.hex }}
                  onClick={() => {
                    if (locked) onNav('shop')
                    else set('themeColor', c.id)
                  }}
                  title={locked ? t('settings.themeLocked', { price: c.price }) : c.id}
                  aria-label={c.id}
                >
                  {locked && <Lock size={18} color="var(--on-surface-variant)" />}
                </button>
              )
            })}
          </div>
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 8 }}>
            {t('settings.themeLockedNote')}
          </div>
        </div>

        <Toggle
          title={t('settings.relaxationTitle')}
          sub={t('settings.relaxationSub')}
          checked={settings.relaxationMode}
          onChange={(v) => set('relaxationMode', v)}
        />
        <Toggle
          title={t('settings.ambientTitle')}
          sub={t('settings.ambientSub')}
          checked={settings.ambientEnabled}
          onChange={(v) => set('ambientEnabled', v)}
        />
        {settings.ambientEnabled && (
          <div style={{ padding: '4px 0 8px 28px' }}>
            <label style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>{t('settings.ambientVolume', { percent: Math.round(settings.ambientVolume * 100) })}</label>
            <input type="range" min={0.02} max={0.35} step={0.01} value={settings.ambientVolume}
              onChange={(e) => set('ambientVolume', parseFloat(e.target.value))}
              style={{ width: '100%', marginTop: 4 }} />
          </div>
        )}
        <Toggle
          title={t('settings.hapticTitle')}
          sub={t('settings.hapticSub')}
          checked={settings.vibrationEnabled}
          onChange={(v) => set('vibrationEnabled', v)}
        />
        <Toggle
          title={t('settings.hardcoreTitle')}
          sub={t('settings.hardcoreSub')}
          checked={settings.hardcoreMode}
          onChange={(v) => set('hardcoreMode', v)}
        />
        <Toggle
          title={t('settings.streakReminderTitle')}
          sub={t('settings.streakReminderSub')}
          checked={settings.streakReminderEnabled}
          onChange={(v) => void toggleReminder(v)}
        />
        {settings.streakReminderEnabled && (
          <div style={{ padding: '4px 0 8px 28px' }}>
            <label
              htmlFor="streak-reminder-time"
              style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}
            >
              {t('settings.streakReminderTime')}
            </label>
            <input
              id="streak-reminder-time"
              className="duel-input"
              type="time"
              step={1800}
              value={settings.streakReminderTime}
              onChange={(e) => set('streakReminderTime', snapReminderTime(e.target.value))}
              style={{ display: 'block', marginTop: 4, width: 160, fontSize: 16 }}
            />
            <button
              className="btn ghost"
              style={{ marginTop: 8 }}
              onClick={async () => {
                const ok = await showTestNotification(
                  t('reminder.pushTitle'),
                  t('settings.streakReminderTestBody'),
                )
                setPushMsg(
                  ok ? t('settings.streakReminderTestSent') : t('settings.streakReminderError'),
                )
              }}
            >
              <BellRing size={16} /> {t('settings.streakReminderTest')}
            </button>
          </div>
        )}
        {pushBusy && (
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', padding: '0 0 8px 4px' }}>
            {t('settings.streakReminderSettingUp')}
          </div>
        )}
        {pushMsg && (
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', padding: '0 0 8px 4px' }}>
            {pushMsg}
          </div>
        )}
        <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => onNav('stats')}>
          <BarChart3 size={18} /> {t('settings.viewStats')}
        </button>
        <button
          className="btn"
          style={{ background: 'color-mix(in srgb, var(--error) 18%, transparent)', color: 'var(--error)' }}
          onClick={() => setShowDelete(true)}
        >
          {t('settings.deleteProgress')}
        </button>
          </div>
          <div className="set-col">
        <InstallSection />

        <WidgetSection
          user={user}
          stats={stats}
          streak={streak}
          freezes={freezes}
          themeColor={settings.themeColor}
        />

        <div className="center">
          <h3>{t('settings.scanFromPhone')}</h3>
          <div className="card qr-card">
            <img src="/qr-site.png" alt={t('settings.qrAlt')} width={180} height={180} className="qr-img" />
            <div style={{ textAlign: 'left' }}>
              <div className="hl">{t('settings.qrHeading')}</div>
              <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                {t('settings.qrDesc')}
              </p>
            </div>
          </div>
        </div>

        <div className="center">
          <h3 style={{ margin: '8px 0' }}>{t('settings.howToPlay')}</h3>
          <div className="card" style={{ textAlign: 'left' }}>
            <div>• {t('settings.htp1')}</div>
            <div>• {t('settings.htp2')}</div>
            <div>• {t('settings.htp3')}</div>
            <div>• {t('settings.htp4')}</div>
          </div>

          <h3 style={{ margin: '18px 0 8px' }}>{t('settings.scoring')}</h3>
          <div className="card" style={{ textAlign: 'left' }}>
            <div className="hl">{t('settings.scoringWin')}</div>
            <div>• {t('settings.scoringBase1')}</div>
            <div>• {t('settings.scoringBase2')}</div>
            <div>• {t('settings.scoringTime')}</div>
            <div>• {t('settings.scoringHint')}</div>
            <div style={{ marginTop: 6 }} className="bad-t">
              {t('settings.scoringLose')}
            </div>
            <div>• {t('settings.scoringLose1')}</div>
            <div>• {t('settings.scoringLose2')}</div>
          </div>

          <button
            className="btn ghost"
            style={{ width: '100%', marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            onClick={() => onNav('legal')}
          >
            <Scale size={16} /> {t('legal.button')} {t('legal.buttonSub')}
          </button>
        </div>
          </div>
        </div>

        <div className="credits">
          <b
            style={{ cursor: 'pointer', userSelect: 'none' }}
            onClick={() => {
              setAdminErr(null)
              setAdminPw('')
              setShowAdminGate(true)
            }}
            title={t('settings.adminPanel')}
          >
            {t('settings.credits')}
          </b>
          <div>cagandev@icloud.com</div>
          <div onClick={onCopyrightTap} style={{ color: 'var(--on-surface-variant)', marginTop: 8, userSelect: 'none' }}>
            {t('settings.copyright')}
          </div>
          <div style={{ color: 'var(--on-surface-variant)', fontSize: 12 }}>
            {user ? `${user.email ?? ''} • ${t('settings.footerCloud')}` : t('settings.footerLocal')}
          </div>
          <div style={{ color: 'var(--on-surface-variant)', fontSize: 11, marginTop: 4 }}>
            {t('settings.version', { version: __BUILD_ID__ })}
          </div>
        </div>
      </div>

      {showDelete && (
        <div className="overlay">
          <div className="dialog">
            <h2>{t('settings.deleteTitle')}</h2>
            <p style={{ color: 'var(--on-surface-variant)' }}>
              {t('settings.deleteBody')}
              {user && ` ${t('settings.deleteBodyCloud')}`}
            </p>
            <button
              className="btn"
              style={{ background: 'var(--error)', color: '#fff' }}
              onClick={() => {
                clearStats()
                onCleared()
                setShowDelete(false)
              }}
            >
              {t('settings.deleteBtn')}
            </button>
            <button className="btn ghost" onClick={() => setShowDelete(false)}>
              {t('settings.cancelBtn')}
            </button>
          </div>
        </div>
      )}
      {showTestLogin && <TestLoginDialog onClose={() => setShowTestLogin(false)} />}
      {showAdminGate && (
        <div className="overlay">
          <div className="dialog">
            <h2>
              <Shield size={20} color="var(--primary)" /> {t('settings.adminGateTitle')}
            </h2>
            <p style={{ color: 'var(--on-surface-variant)', fontSize: 13 }}>
              {t('settings.adminGateDesc')}
            </p>
            <input
              type="password"
              className="duel-input"
              style={{ fontSize: 16, letterSpacing: 2, padding: '10px 12px' }}
              placeholder={t('settings.adminPwPlaceholder')}
              value={adminPw}
              autoFocus
              onChange={(e) => setAdminPw(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') tryAdmin()
              }}
            />
            {adminErr && (
              <p style={{ color: 'var(--error)', fontSize: 12, marginTop: 8, fontWeight: 700 }}>{adminErr}</p>
            )}
            <div className="btn-row" style={{ width: '100%', marginTop: 12 }}>
              <button className="btn ghost" onClick={() => setShowAdminGate(false)}>
                {t('settings.cancelBtn')}
              </button>
              <button className="btn" onClick={tryAdmin}>
                {t('settings.adminEnter')}
              </button>
            </div>
            <p style={{ color: 'var(--on-surface-variant)', fontSize: 11, marginTop: 10 }}>
              {t('settings.adminDefault')}
            </p>
          </div>
        </div>
      )}
    </>
  )
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function InstallSection() {
  const { t } = useTranslation()
  const [promptEvt, setPromptEvt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true,
  )

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault()
      setPromptEvt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', h)
    return () => window.removeEventListener('beforeinstallprompt', h)
  }, [])

  const install = async () => {
    if (!promptEvt) return
    await promptEvt.prompt()
    const choice = await promptEvt.userChoice
    if (choice.outcome === 'accepted') {
      setInstalled(true)
      setPromptEvt(null)
    }
  }

  return (
    <div className="center">
      <h3>{t('settings.installTitle')}</h3>
      <div className="card" style={{ textAlign: 'left' }}>
        {installed ? (
          <div className="hl">{t('settings.installed')}</div>
        ) : promptEvt ? (
          <>
            <p style={{ margin: '0 0 12px' }}>
              {t('settings.installDesc')}
            </p>
            <button className="btn" style={{ marginTop: 0 }} onClick={install}>
              <Download size={18} /> {t('settings.installBtn')}
            </button>
          </>
        ) : (
          <p style={{ margin: 0, fontSize: 13 }}>
            {t('settings.installIos')}<br />
            {t('settings.installAndroid')}<br />
            {t('settings.installMac')}
          </p>
        )}
      </div>
    </div>
  )
}

function Toggle({
  title,
  sub,
  checked,
  onChange,
}: {
  title: string
  sub: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="toggle-row">
      <div className="tx">
        <b>{title}</b>
        <span>{sub}</span>
      </div>
      <button className={checked ? 'switch on' : 'switch'} onClick={() => onChange(!checked)} aria-pressed={checked} />
    </div>
  )
}
