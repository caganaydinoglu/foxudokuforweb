import { AccessoryArt } from './AccessoryArt'
import type { AccessorySlot } from '../domain/accessories'

/**
 * FOXUDOKU maskotu — tilki kafası.
 *
 * Orijinal tilki çizimi (aşağıdaki yollar) KORUNMUŞTUR; yalnızca isimli
 * katmanlara ayrıldı ve üstüne aksesuar slotları eklendi:
 *   gövde/kafa -> kulak içi -> beyaz burun-boyun -> burun -> gözler -> aksesuarlar
 */
export function FoxLogo({
  size = 32,
  equipped,
}: {
  size?: number
  /** Takılı aksesuarlar (slot -> aksesuar id). Verilmezse sade tilki çizilir. */
  equipped?: Partial<Record<AccessorySlot, string | null>>
}) {
  const hat = equipped?.hat ?? null
  const glasses = equipped?.glasses ?? null
  const scarf = equipped?.scarf ?? null

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Fox logo">
      {/* Gövde + kafa */}
      <g className="fox-body">
        <path fill="#CC7000" d="M 50,88 L 15,50 L 5,15 L 38,32 L 50,40 L 62,32 L 95,15 L 85,50 Z" />
        <path fill="#FF8C00" d="M 50,88 L 22,50 L 10,18 L 40,35 L 50,44 L 60,35 L 90,18 L 78,50 Z" />
        <path fill="#FFD3A3" d="M 22,50 L 16,28 L 35,38 Z M 78,50 L 84,28 L 65,38 Z" />
        <path fill="#FFFFFF" d="M 50,88 L 25,60 L 40,60 L 50,75 L 60,60 L 75,60 Z" />
      </g>
      {/* Yüz: burun + gözler */}
      <g className="fox-face">
        <ellipse fill="#1A1A1A" cx="50" cy="79" rx="5" ry="3.5" />
        <g className="fox-eyes">
          <path fill="#1A1A1A" d="M 32,54 Q 38,50 42,55 Q 38,54 32,54 Z M 68,54 Q 62,50 58,55 Q 62,54 68,54 Z" />
        </g>
      </g>
      {/* Aksesuar katmanları (boyun -> kafa -> gözler sırasıyla üstte) */}
      {scarf && (
        <g className="fox-slot fox-slot-neck">
          <AccessoryArt id={scarf} />
        </g>
      )}
      {hat && (
        <g className="fox-slot fox-slot-head">
          <AccessoryArt id={hat} />
        </g>
      )}
      {glasses && (
        <g className="fox-slot fox-slot-eyes">
          <AccessoryArt id={glasses} />
        </g>
      )}
    </svg>
  )
}
