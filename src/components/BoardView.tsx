import { boxDims, type SudokuCell } from '../domain/sudoku'
import { useTranslation } from 'react-i18next'

interface Props {
  board: SudokuCell[][]
  selectedRow: number
  selectedCol: number
  errorRow: number
  errorCol: number
  hideError: boolean
  won: boolean
  onCell: (r: number, c: number) => void
}

export function BoardView({ board, selectedRow, selectedCol, errorRow, errorCol, hideError, won, onCell }: Props) {
  const { t } = useTranslation()
  const size = board.length
  const { boxWidth, boxHeight } = boxDims(size)
  const showError = !hideError && errorRow >= 0

  return (
    <div className={won ? 'board won' : 'board'}>
      <div className="board-inner">
        {board.map((row, r) => (
          <div key={r} className="b-row-wrap">
            <div className="b-row">
              {row.map((cell, c) => {
                const boxR = Math.floor(r / boxHeight)
                const boxC = Math.floor(c / boxWidth)
                const alt = (boxR + boxC) % 2 !== 0
                const isSel = r === selectedRow && c === selectedCol
                const isErr = showError && r === errorRow && c === errorCol
                const corner =
                  r === 0 && c === 0
                    ? ' corner-tl'
                    : r === 0 && c === size - 1
                      ? ' corner-tr'
                      : r === size - 1 && c === 0
                        ? ' corner-bl'
                        : r === size - 1 && c === size - 1
                          ? ' corner-br'
                          : ''
                const lastInBoxH = c % boxWidth === boxWidth - 1 && c !== size - 1
                const lastCol = c === size - 1
                return (
                  <div key={c} style={{ display: 'contents' }}>
                    <button
                      className={`cell deal${corner}${alt ? ' alt' : ''}${isSel ? ' selected' : ''}${isErr ? ' error-cell' : ''}`}
                      style={{ animationDelay: `${(r * size + c) * 10}ms` }}
                      onClick={() => onCell(r, c)}
                      aria-label={t('game.cellAria', { row: r + 1, col: c + 1 })}
                    >
                      {cell.value !== 0 && (
                        <span className={cell.isFixed ? 'v-fixed' : 'v-user'}>{cell.value}</span>
                      )}
                    </button>
                    {!lastCol && <div className={lastInBoxH ? 'vline box' : 'vline soft'} />}
                  </div>
                )
              })}
            </div>
            {r !== size - 1 && (
              <div className={r % boxHeight === boxHeight - 1 ? 'hline box' : 'hline soft'} />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
