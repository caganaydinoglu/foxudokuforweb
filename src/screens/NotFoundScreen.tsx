// ─────────────────────────────────────────────────────────────────────────────
// 404 — Sayfa bulunamadı. Yolunu kaybetmiş tilki temalı, markaya özgü tasarım.
// ─────────────────────────────────────────────────────────────────────────────
import { FoxLogo } from '../components/FoxLogo'

// Kayıp tilki — gerçek maskot (FoxLogo) + soru işareti.
function LostFox() {
  return (
    <div className="notfound-fox">
      <FoxLogo size={120} />
      <span className="notfound-qmark">?</span>
    </div>
  )
}

export function NotFoundScreen() {
  return (
    <div className="notfound-page">
      <div className="notfound-card">
        <LostFox />
        <div className="notfound-code">404</div>
        <h1 className="notfound-title">Yolunu kaybetmiş gibi görünüyor...</h1>
        <p className="notfound-desc">
          Aradığın sayfa taşınmış, silinmiş veya hiç var olmamış olabilir.
          Tilki de biraz şaşırdı. Ana sayfaya dönüp oyuna devam et.
        </p>
        <button className="btn" onClick={() => { window.location.replace('/') }}>
          Ana sayfaya dön
        </button>
      </div>
    </div>
  )
}
