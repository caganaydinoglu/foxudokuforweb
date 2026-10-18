// ─────────────────────────────────────────────────────────────────────────────
// 404 — Sayfa bulunamadı. Yolunu kaybetmiş tilki temalı, markaya özgü tasarım.
// ─────────────────────────────────────────────────────────────────────────────
import { FoxLogo } from '../components/FoxLogo'

// Kayıp tilki illüstrasyonu (inline SVG, tema rengini kullanır)
function LostFox() {
  return (
    <svg
      viewBox="0 0 220 200"
      width="220"
      height="200"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ filter: 'drop-shadow(0 12px 28px color-mix(in srgb, var(--primary) 30%, transparent))' }}
    >
      {/* kulaklar */}
      <path d="M55 70 L70 20 L95 60 Z" fill="var(--primary)" />
      <path d="M165 70 L150 20 L125 60 Z" fill="var(--primary)" />
      <path d="M62 62 L72 30 L88 58 Z" fill="var(--primary-container)" />
      <path d="M158 62 L148 30 L132 58 Z" fill="var(--primary-container)" />
      {/* kafa */}
      <ellipse cx="110" cy="105" rx="62" ry="52" fill="var(--primary)" />
      {/* yüz maskesi (beyaz) */}
      <path d="M110 120 Q95 140 80 128 Q70 115 82 100 Q95 90 110 95 Q125 90 138 100 Q150 115 140 128 Q125 140 110 120 Z" fill="var(--surface)" />
      {/* gözler */}
      <circle cx="88" cy="95" r="9" fill="var(--on-bg)" />
      <circle cx="132" cy="95" r="9" fill="var(--on-bg)" />
      <circle cx="90" cy="93" r="3.5" fill="var(--surface)" />
      <circle cx="134" cy="93" r="3.5" fill="var(--surface)" />
      {/* kaşlar - şaşkın */}
      <path d="M78 82 Q88 78 98 84" stroke="var(--on-bg)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M142 82 Q132 76 122 84" stroke="var(--on-bg)" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* burun */}
      <ellipse cx="110" cy="118" rx="6" ry="4" fill="var(--on-bg)" />
      {/* ağız - şaşkın O */}
      <circle cx="110" cy="132" r="5" fill="none" stroke="var(--on-bg)" strokeWidth="2.5" />
      {/* soru işareti (kayıp) */}
      <text x="178" y="46" fontSize="46" fontWeight="900" fill="var(--primary)" style={{ fontFamily: 'inherit' }}>?</text>
      {/* ayaklar */}
      <ellipse cx="88" cy="162" rx="14" ry="8" fill="var(--primary-container)" />
      <ellipse cx="132" cy="162" rx="14" ry="8" fill="var(--primary-container)" />
    </svg>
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
