// Tilki aksesuarlarının SVG katmanları (100x100 viewBox, FoxLogo ile aynı uzay).
//
// ÖNEMLİ: Buradaki çizimler FoxLogo'nun mevcut tilkisinin ÜZERİNE eklenir;
// tilkinin kendi yolları hiç değiştirilmez. Koordinatlar tilkinin mevcut
// yüz hatlarına göre hizalanmıştır:
//   gözler ~ (37,54) ve (63,54) • burun (50,79) • alın çentiği (50,40)
export function AccessoryArt({ id }: { id: string }) {
  switch (id) {
    // ── Şapkalar (kafanın üstü) ────────────────────────────────────────────
    case 'hatParty':
      return (
        <g>
          <path d="M 50,5 L 34,44 L 66,44 Z" fill="#8E44AD" />
          <path d="M 50,5 L 42,44 L 50,44 Z" fill="#A569D6" />
          <rect x="33" y="38" width="34" height="7" rx="3.5" fill="#F4C542" />
          <circle cx="50" cy="5" r="4.5" fill="#F4C542" />
        </g>
      )
    case 'hatCrown':
      return (
        <g>
          <path
            d="M 32,41 L 32,22 L 41,33 L 50,17 L 59,33 L 68,22 L 68,41 Z"
            fill="#F4C542"
            stroke="#D9A32B"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="24" r="2.6" fill="#E74C3C" />
          <circle cx="37" cy="29" r="2" fill="#3498DB" />
          <circle cx="63" cy="29" r="2" fill="#3498DB" />
        </g>
      )

    // ── Gözlükler (gözlerin üstü) ──────────────────────────────────────────
    case 'glassesSun':
      return (
        <g>
          <path d="M 47,53 Q 50,50 53,53" fill="none" stroke="#141414" strokeWidth="2.5" />
          <rect x="27" y="47" width="20" height="14" rx="5" fill="#141414" />
          <rect x="53" y="47" width="20" height="14" rx="5" fill="#141414" />
          <path d="M 30,50.5 L 35,50.5" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.5" strokeLinecap="round" />
          <path d="M 56,50.5 L 61,50.5" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.5" strokeLinecap="round" />
        </g>
      )
    case 'glassesRound':
      return (
        <g fill="none" stroke="#3B2A1A" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="37" cy="54" r="8.5" />
          <circle cx="63" cy="54" r="8.5" />
          <path d="M 45.5,54 L 54.5,54" />
          <path d="M 28.5,52 L 23,49" />
          <path d="M 71.5,52 L 77,49" />
        </g>
      )

    // ── Atkılar (boyun / çene altı) ────────────────────────────────────────
    case 'scarfRed':
      return (
        <g>
          <path d="M 31,90 L 22,100 L 37,98 Z" fill="#C0392B" />
          <path d="M 39,82 L 61,82 L 73,94 Q 50,99.5 27,94 Z" fill="#E74C3C" />
          <path d="M 39,82 L 61,82 L 64.5,88 Q 50,91.5 35.5,88 Z" fill="#C0392B" />
        </g>
      )
    case 'scarfTeal':
      return (
        <g>
          <path d="M 31,90 L 22,100 L 37,98 Z" fill="#12866E" />
          <path d="M 39,82 L 61,82 L 73,94 Q 50,99.5 27,94 Z" fill="#1ABC9C" />
          <path d="M 39,82 L 61,82 L 64.5,88 Q 50,91.5 35.5,88 Z" fill="#12866E" />
        </g>
      )

    default:
      return null
  }
}
