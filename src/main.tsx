import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './i18n'
import { initPwaUpdate } from './store/pwaUpdate'

// Yeni sürüm bekletildiğinde App'in "Yenile" şeridini gösterebilmesi için
// service worker kaydını React'ten önce başlat.
initPwaUpdate()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
