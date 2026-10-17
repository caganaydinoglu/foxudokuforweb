import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, BarChart3, Cloud, Download, Lock, LogOut, RefreshCw, Shield } from 'lucide-react'
import { SUPPORTED_LANGUAGES, getStoredLang, setStoredLang, loadLanguage, type LangCode } from '../i18n'
import i18n from '../i18n'
import type { AppSettings, ThemeColor, ThemeMode } from '../store/settings'
import { GOLD_PRICE, ROSE_PRICE } from '../store/wallet'
import { isFirebaseConfigured, type AuthUser } from '../store/firebase'
import { clearStats } from '../store/stats'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop' | 'admin'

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
}) {
  const [showDelete, setShowDelete] = useState(false)
  const [lang, setLang] = useState<LangCode>(() => getStoredLang())
  const [showAdminGate, setShowAdminGate] = useState(false)
  const [adminPw, setAdminPw] = useState('')
  const [adminErr, setAdminErr] = useState<string | null>(null)
  const ADMIN_PW = 'foxu' // dekoratif kapı; asıl güvenlik sunucu tarafında (isAdmin e-posta kontrolü)

  const { t } = useTranslation()

  const isAdminAccount = !!user && user.email === 'aydinoglucagan@gmail.com'

  const tryAdmin = () => {
    if (!isAdminAccount) {
      setAdminErr('Yönetici Google hesabıyla giriş yapmalısınız.')
      return
    }
    if (adminPw !== ADMIN_PW) {
      setAdminErr('Şifre hatalı.')
      return
    }
    setShowAdminGate(false)
    setAdminPw('')
    setAdminErr(null)
    onNav('admin')
  }
  const set = <K extends keyof AppSettings>(k: K, v: AppSettings[K]) => onChange({ ...settings, [k]: v })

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
          <h3 style={{ margin: '8px 0' }}>DİL</h3>
          <div className="card" style={{ textAlign: 'left' }}>
            <div className="hl">Arayüz dili</div>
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
              Seçiminiz bu cihazda saklanır. Varsayılan dil Türkçe'dir.
            </p>
          </div>
        </div>
        <div className="center">
          <h3 style={{ margin: '8px 0' }}>BULUT &amp; GOOGLE HESABI</h3>
          <div className="card" style={{ textAlign: 'left' }}>
            {!isFirebaseConfigured ? (
              <>
                <div className="hl">Bulut yedekleme kapalı</div>
                <p style={{ margin: '8px 0' }}>
                  Google ile giriş için Firebase yapılandırması gerekli. Proje köküne <kbd>.env</kbd> dosyası
                  oluşturup <kbd>VITE_FIREBASE_*</kbd> değerlerini yaz (ayrıntı README’de).
                </p>
                <p style={{ margin: 0, fontSize: 13 }}>
                  Yapılandırma olmadan da oynayabilirsin — ilerleme bu cihazda saklanır.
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
                    <b style={{ color: 'var(--on-bg)', display: 'block' }}>{user.displayName ?? 'Google Kullanıcısı'}</b>
                    {user.email && (
                      <span style={{ fontSize: 12, wordBreak: 'break-all' }}>{user.email}</span>
                    )}
                  </div>
                </div>
                <div className="cloud-ok">
                  <Cloud size={15} style={{ verticalAlign: -2 }} /> Firebase Bulut Senkronizasyonu Aktif
                </div>
                <p style={{ margin: '8px 0 0', fontSize: 13 }}>
                  Skorlar, seri, <b>tilki parası</b>, mağazadan aldıkların (dondurma, güçlendirmeler, temalar) ve
                  ayarların hesabına bağlı. Başka bir cihazda Google ile girince hepsi geri gelir.
                </p>
                {syncMessage && <div className="sync-msg">{syncMessage}</div>}
                <div className="btn-row">
                  <button className="btn" style={{ marginTop: 12 }} disabled={isSyncing} onClick={onSyncNow}>
                    <RefreshCw size={16} className={isSyncing ? 'spin' : undefined} />
                    {isSyncing ? 'Senkronize ediliyor…' : 'Senkronize Et'}
                  </button>
                  <button className="btn ghost" style={{ marginTop: 12 }} onClick={onSignOut}>
                    <LogOut size={16} /> Çıkış
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="hl">İlerlemeni Buluta Yedekle</div>
                <p style={{ margin: '8px 0' }}>
                  Google hesabınla oturum açarak geçmiş oyunlarını, skorlarını, serilerini, rozetlerini,{' '}
                  <b>tilki paranı</b>, mağazadan aldıklarını ve ayarlarını Firebase bulutunda saklayabilirsin. Cihaz
                  değiştirsen bile hiçbir verin kaybolmaz.
                </p>
                {syncMessage && <div className="sync-msg">{syncMessage}</div>}
                <button className="btn" disabled={isSyncing} onClick={onSignIn}>
                  {isSyncing ? 'Giriş yapılıyor…' : 'Google ile Oturum Aç'}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="center">
          <h3>GÖRÜNÜM</h3>
          <div className="seg">
            {(['SYSTEM', 'LIGHT', 'DARK'] as ThemeMode[]).map((m) => (
              <button
                key={m}
                className={settings.themeMode === m ? 'sel' : ''}
                onClick={() => set('themeMode', m)}
              >
                {m === 'SYSTEM' ? 'Sistem' : m === 'LIGHT' ? 'Açık' : 'Karanlık'}
              </button>
            ))}
          </div>
        </div>

        <div className="center">
          <h3>TEMA RENGİ</h3>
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
                  title={locked ? `Mağazada açılır (${c.price} para)` : c.id}
                  aria-label={c.id}
                >
                  {locked && <Lock size={18} color="var(--on-surface-variant)" />}
                </button>
              )
            })}
          </div>
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 8 }}>
            Altın ve Gül temaları mağazada açılır.
          </div>
        </div>

        <Toggle
          title="Rahatlama Modu"
          sub="Süreyi gizle, arka planda saymaya devam eder."
          checked={settings.relaxationMode}
          onChange={(v) => set('relaxationMode', v)}
        />
        <Toggle
          title="Dokunsal Geri Bildirim"
          sub="Mobilde titreşim, Mac'te hafif tıklama sesi verir."
          checked={settings.vibrationEnabled}
          onChange={(v) => set('vibrationEnabled', v)}
        />
        <Toggle
          title="Hardcore Mod"
          sub="Hata sayısını ve hatalı hücre rengini gizler. 3 hata kuralı geçerlidir."
          checked={settings.hardcoreMode}
          onChange={(v) => set('hardcoreMode', v)}
        />
        <Toggle
          title="Bildirimler"
          sub="Web sürümünde günlük hatırlatıcı yakında. Tercih saklanır."
          checked={settings.notificationsEnabled}
          onChange={(v) => set('notificationsEnabled', v)}
        />

        <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => onNav('stats')}>
          <BarChart3 size={18} /> İSTATİSTİKLERİ GÖRÜNTÜLE
        </button>
        <button
          className="btn"
          style={{ background: 'color-mix(in srgb, var(--error) 18%, transparent)', color: 'var(--error)' }}
          onClick={() => setShowDelete(true)}
        >
          İLERLEMEYİ SİL
        </button>
          </div>
          <div className="set-col">
        <InstallSection />

        <div className="center">
          <h3>TELEFONUNDAN TARAT!</h3>
          <div className="card qr-card">
            <img src="/qr-site.png" alt="FOXUDOKU QR kodu" width={180} height={180} className="qr-img" />
            <div style={{ textAlign: 'left' }}>
              <div className="hl">“Aa ne oynuyorsun?” anı için.</div>
              <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                Yanındaki merak ederse kamerayı açtır, tilki 2 saniyede onun telefonunda.
              </p>
            </div>
          </div>
        </div>

        <div className="center">
          <h3 style={{ margin: '8px 0' }}>NASIL OYNANIR?</h3>
          <div className="card" style={{ textAlign: 'left' }}>
            <div>• Her satır, sütun ve 3x3 veya 2x3 kutularda rakamlar tekrarlanmamalıdır.</div>
            <div>• Oyun esnasında maksimum 3 hata yapabilirsiniz, 3. hatada oyunu kaybedersiniz.</div>
            <div>• Takıldığınız yerde ipucu kullanabilirsiniz. Bir oyunda 3 ipucu hakkınız vardır.</div>
            <div>• Serinizi kaybetmemek için her gün bir bulmaca tamamlayın!</div>
          </div>

          <h3 style={{ margin: '18px 0 8px' }}>PUANLAMA SİSTEMİ</h3>
          <div className="card" style={{ textAlign: 'left' }}>
            <div className="hl">Kazanma Puanı (Formül: Taban - Zaman - İpucu)</div>
            <div>• Taban Puan: 6x6: Kolay (500), Orta (1000), Zor (1500)</div>
            <div>• 9x9: Kolay (1000), Orta (2000), Zor (3000)</div>
            <div>• Zaman Kesintisi: Her 1 saniye için -2 puan</div>
            <div>• İpucu Kesintisi: Her ipucu için -15 puan, en düşük 100</div>
            <div style={{ marginTop: 6 }} className="bad-t">
              Kaybetme Cezası
            </div>
            <div>• 6x6: Kolay (-300), Orta (-150), Zor (-50)</div>
            <div>• 9x9: Kolay (-200), Orta (-100), Zor (-25)</div>
          </div>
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
            title="Yönetim paneli"
          >
            {t('settings.credits')}
          </b>
          <div>cagandev@icloud.com</div>
          <div style={{ color: 'var(--on-surface-variant)', marginTop: 8 }}>© 2026 FOXUDOKU • Tüm hakları saklıdır</div>
          <div style={{ color: 'var(--on-surface-variant)', fontSize: 12 }}>
            {user ? `${user.email ?? ''} • bulut senkronu açık` : 'Web sürümü • giriş yapılmadıysa veriler bu tarayıcıda saklanır'}
          </div>
        </div>
      </div>

      {showDelete && (
        <div className="overlay">
          <div className="dialog">
            <h2>Emin misiniz?</h2>
            <p style={{ color: 'var(--on-surface-variant)' }}>
              Bu cihazdaki tüm istatistikleriniz (oyunlar, skorlar, seriler, rozetler) kalıcı olarak silinecek.
              {user && ' Buluttaki kopya etkilenmez.'}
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
              SİL
            </button>
            <button className="btn ghost" onClick={() => setShowDelete(false)}>
              İPTAL
            </button>
          </div>
        </div>
      )}
      {showAdminGate && (
        <div className="overlay">
          <div className="dialog">
            <h2>
              <Shield size={20} color="var(--primary)" /> Yönetici Kapısı
            </h2>
            <p style={{ color: 'var(--on-surface-variant)', fontSize: 13 }}>
              Bu alan yalnızca yöneticiye aittir. Devam etmek için yönetici şifresini girin.
            </p>
            <input
              type="password"
              className="duel-input"
              style={{ fontSize: 16, letterSpacing: 2, padding: '10px 12px' }}
              placeholder="Şifre"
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
                İPTAL
              </button>
              <button className="btn" onClick={tryAdmin}>
                GİR
              </button>
            </div>
            <p style={{ color: 'var(--on-surface-variant)', fontSize: 11, marginTop: 10 }}>
              Varsayılan şifre: <code>foxu</code> (kodda değiştirilebilir).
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
      <h3>UYGULAMA OLARAK YÜKLE</h3>
      <div className="card" style={{ textAlign: 'left' }}>
        {installed ? (
          <div className="hl">FOXUDOKU yüklü. İyi oyunlar!</div>
        ) : promptEvt ? (
          <>
            <p style={{ margin: '0 0 12px' }}>
              FOXUDOKU'yu ana ekranına ekle: çevrimdışı oyna, tek dokunuşla aç.
            </p>
            <button className="btn" style={{ marginTop: 0 }} onClick={install}>
              <Download size={18} /> YÜKLE
            </button>
          </>
        ) : (
          <p style={{ margin: 0, fontSize: 13 }}>
            iPhone / iPad (Safari): Paylaş → <b>Ana Ekrana Ekle</b>.<br />
            Android (Chrome): menü → <b>Uygulamayı yükle</b>.<br />
            Mac (Chrome/Edge): adres çubuğundaki yükleme simgesi.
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
