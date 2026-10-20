// Android ana ekran widget'ı bağlantı kartı.
//
// Kullanıcı buradaki kodu FOXUDOKU Widget uygulamasına yapıştırır. Kod yalnızca
// cihazda saklanır; sunucuda e-posta/ad yoktur. Ayrıntılar: store/widgetSnapshot.ts.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy, RefreshCw, RotateCcw, Smartphone } from 'lucide-react'
import type { AuthUser } from '../store/firebase'
import type { GameStat } from '../store/stats'
import type { ThemeColor } from '../store/settings'
import {
  clearWidgetToken,
  deleteWidgetSnapshot,
  getOrCreateWidgetToken,
  publishWidgetSnapshot,
} from '../store/widgetSnapshot'

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    /* pano izni yoksa eski yöntem */
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

export function WidgetSection({
  user,
  stats,
  streak,
  freezes,
  themeColor,
}: {
  user: AuthUser | null
  stats: GameStat[]
  streak: number
  freezes: number
  themeColor: ThemeColor
}) {
  const { t, i18n } = useTranslation()
  const [token, setToken] = useState<string | null>(() => (user ? getOrCreateWidgetToken() : null))
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    setToken(user ? getOrCreateWidgetToken() : null)
    setCopied(false)
    setMessage(null)
  }, [user])

  const publish = async () => {
    if (!user) return false
    return publishWidgetSnapshot({
      user,
      stats,
      streak,
      freezes,
      language: i18n.language,
      themeColor,
    })
  }

  const refresh = async () => {
    if (busy || !user) return
    setBusy(true)
    setMessage(null)
    const ok = await publish()
    setMessage(ok ? t('settings.widgetUpdated') : t('settings.widgetUpdateFailed'))
    setBusy(false)
  }

  const regenerate = async () => {
    if (busy || !user) return
    if (!window.confirm(t('settings.widgetRegenerateConfirm'))) return
    setBusy(true)
    setMessage(null)
    await deleteWidgetSnapshot()
    clearWidgetToken()
    const next = getOrCreateWidgetToken()
    setToken(next)
    const ok = await publish()
    setMessage(ok ? t('settings.widgetRegenerated') : t('settings.widgetUpdateFailed'))
    setBusy(false)
  }

  const copy = async () => {
    if (!token) return
    if (await copyText(token)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    }
  }

  return (
    <div className="center">
      <h3>
        <Smartphone size={18} style={{ verticalAlign: -3 }} /> {t('settings.widgetTitle')}
      </h3>
      <div className="card" style={{ textAlign: 'left' }}>
        <p style={{ margin: '0 0 8px' }}>{t('settings.widgetDesc')}</p>
        {user ? (
          <>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', fontWeight: 700 }}>
              {t('settings.widgetCode')}
            </div>
            <div className="widget-code">
              <code>{token}</code>
              <button
                className="widget-copy"
                onClick={() => void copy()}
                aria-label={t('settings.widgetCopy')}
                title={t('settings.widgetCopy')}
              >
                {copied ? <Check size={18} /> : <Copy size={18} />}
              </button>
            </div>
            <div className="widget-actions">
              <button className="btn ghost" disabled={busy} onClick={() => void refresh()}>
                <RefreshCw size={15} className={busy ? 'spin' : undefined} /> {t('settings.widgetRefresh')}
              </button>
              <button className="btn ghost" disabled={busy} onClick={() => void regenerate()}>
                <RotateCcw size={15} /> {t('settings.widgetRegenerate')}
              </button>
            </div>
            {message && <div className="widget-msg">{message}</div>}
            <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--on-surface-variant)' }}>
              {t('settings.widgetHow')}
            </p>
          </>
        ) : (
          <p style={{ margin: 0, fontSize: 13 }}>{t('settings.widgetSignIn')}</p>
        )}
      </div>
    </div>
  )
}
