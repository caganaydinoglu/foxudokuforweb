import { Eraser, Undo2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function NumberPad({ size, onNumber }: { size: number; onNumber: (n: number) => void }) {
  if (size === 9) {
    return (
      <div className="pad2">
        <div className="pad-row">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className="num-btn" onClick={() => onNumber(n)}>
              {n}
            </button>
          ))}
        </div>
        <div className="pad-row">
          {[6, 7, 8, 9].map((n) => (
            <button key={n} className="num-btn" onClick={() => onNumber(n)}>
              {n}
            </button>
          ))}
          <div className="pad-spacer" />
        </div>
      </div>
    )
  }
  return (
    <div className="pad2">
      <div className="pad-row">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <button key={n} className="num-btn" onClick={() => onNumber(n)}>
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

export function ActionBar({
  canUndo,
  canErase,
  hints,
  hintsTotal,
  onUndo,
  onErase,
  onHint,
}: {
  canUndo: boolean
  canErase: boolean
  hints: number
  hintsTotal: number
  onUndo: () => void
  onErase: () => void
  onHint: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className="action-row">
      <button className="action-btn" disabled={!canUndo} onClick={onUndo}>
        <Undo2 size={22} />
        {t('controls.undo')}
      </button>
      <button className="action-btn" disabled={!canErase} onClick={onErase}>
        <Eraser size={22} />
        {t('controls.erase')}
      </button>
      <button className="action-btn primary" disabled={hints <= 0} onClick={onHint}>
        <span className="dots">
          {Array.from({ length: hintsTotal }, (_, i) => (
            <span key={i} className={i < hints ? 'dot on' : 'dot'} />
          ))}
        </span>
        {t('controls.hint')}
      </button>
    </div>
  )
}
