import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RefreshCw } from 'lucide-react'
import { applyUpdate, isUpdateReady, subscribeUpdate } from '../store/pwaUpdate'

/**
 * Yeni sürüm indirilip bekletildiğinde üstte çıkan ince şerit (offline-bar ile aynı desen).
 * Kullanıcı "Yenile"ye basana kadar sayfa yenilenmez — oyun yarıda kesilmez.
 */
export function UpdateBar() {
  const { t } = useTranslation()
  const [ready, setReady] = useState(() => isUpdateReady())

  useEffect(() => subscribeUpdate(() => setReady(true)), [])

  if (!ready) return null

  return (
    <div className="update-bar">
      <span>{t('app.updateReady')}</span>
      <button type="button" className="update-bar-btn" onClick={applyUpdate}>
        <RefreshCw size={13} />
        {t('app.updateReload')}
      </button>
    </div>
  )
}
