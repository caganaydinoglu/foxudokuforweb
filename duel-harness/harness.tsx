// Düello ekranı test koşum takımı (iki sanal cihaz: host + guest).
// Bu dosya testten sonra silinir; üretim derlemesine girmez.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import DuelScreen, { type DuelStatPayload } from '../src/duel/DuelScreen'
import { insertStat } from '../src/store/stats'
import * as mock from './mockRoom'

declare global {
  interface Window {
    /** Testlerin okuduğu düello sonuç kayıtları (pane başına). */
    __duelStats: Array<DuelStatPayload & { who: 'host' | 'guest' }>
  }
}
window.__duelStats = []

const HOST = { uid: 'host1', displayName: 'Ayşe', email: null, photoUrl: null }
const GUEST = { uid: 'guest1', displayName: 'Mehmet', email: null, photoUrl: null }
mock.__install(HOST, GUEST)
window.__mock = mock

/** Üretimde App.tsx'in yaptığı iş: geçmişe yaz (burada test için kaydediyoruz). */
function onDuelStat(who: 'host' | 'guest', p: DuelStatPayload) {
  window.__duelStats.push({ who, ...p })
  insertStat({
    gridSize: p.gridSize,
    difficulty: p.difficulty,
    timeTakenSeconds: p.timeTakenSeconds,
    hintsUsed: p.hintsUsed,
    score: p.score,
    badge: p.badge,
    mode: 'duel',
    opponent: p.opponent,
    duelResult: p.resultKind,
    duelRound: p.round,
  })
}

const params = new URLSearchParams(location.search)
document.documentElement.dataset.color = 'ORANGE'
document.documentElement.dataset.effective = params.get('theme') === 'dark' ? 'dark' : 'light'
if (params.get('single')) document.body.classList.add('single')

function Pane({ who }: { who: 'host' | 'guest' }) {
  return (
    <div className="pane" data-pane={who}>
      <DuelScreen
        user={who === 'host' ? HOST : GUEST}
        onSignIn={() => undefined}
        onNav={() => undefined}
        onDuelStat={(p) => onDuelStat(who, p)}
      />
    </div>
  )
}

// ?pre=KOD verilirse o kodla hazır bir oda kurulur (paylaşım linki senaryosu).
const pre = params.get('pre')
if (pre) void mock.__seedRoom(pre, HOST, { gridSize: 6, difficulty: 'KOLAY' })

createRoot(document.getElementById('root')!).render(
  <StrictMode>{params.get('single') ? <Pane who="host" /> : <><Pane who="host" /><Pane who="guest" /></>}</StrictMode>,
)
