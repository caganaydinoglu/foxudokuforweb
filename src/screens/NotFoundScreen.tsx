// ─────────────────────────────────────────────────────────────────────────────
// 404 — Sayfa bulunamadı. Bilinmeyen bir URL ile girildiğinde gösterilir.
// (SPA yönlendirmesi catch-all rewrite ile index.html döndürür; bu ekran
//  istemci tarafında pathname kontrolü ile devreye girer.)
// ─────────────────────────────────────────────────────────────────────────────
import { FoxLogo } from '../components/FoxLogo'

export function NotFoundScreen() {
  return (
    <div className="notfound-page">
      <div className="notfound-card">
        <FoxLogo size={72} />
        <div className="notfound-code">404</div>
        <h1 className="notfound-title">Sayfa bulunamadı</h1>
        <p className="notfound-desc">
          Aradığın sayfa taşınmış, silinmiş veya hiç var olmamış olabilir.
          Adresi kontrol et veya ana sayfaya dön.
        </p>
        <button className="btn" onClick={() => { window.location.replace('/') }}>
          Ana sayfaya dön
        </button>
      </div>
    </div>
  )
}
