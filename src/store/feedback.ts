// Dokunsal geri bildirim: mobilde titreşim, masaüstünde (MacBook) hafif tıklama sesi.
// Tarayıcılar trackpad haptic'i vermediği için Mac'te ses + görsel animasyon kullanılır.
export type FeedbackKind = 'tap' | 'select' | 'error' | 'win'

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    if (!ctx) ctx = new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function blip(freq: number, dur = 0.04, vol = 0.05, type: OscillatorType = 'triangle') {
  const ac = audio()
  if (!ac) return
  try {
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(vol, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur)
    o.connect(g)
    g.connect(ac.destination)
    o.start()
    o.stop(ac.currentTime + dur)
  } catch {
    /* yoksay */
  }
}

export function tactileFeedback(enabled: boolean, kind: FeedbackKind = 'tap') {
  if (!enabled) return
  const canVibrate = 'vibrate' in navigator
  if (canVibrate) {
    try {
      navigator.vibrate(kind === 'error' ? [25, 40, 25] : 12)
    } catch {
      /* yoksay */
    }
  }
  // MacBook: trackpad titreşimi web'e kapalı, yerine ince tıklama sesi
  if (!canVibrate) {
    if (kind === 'error') {
      blip(180, 0.07, 0.08)
      window.setTimeout(() => blip(140, 0.09, 0.08), 70)
    } else if (kind === 'win') {
      blip(660, 0.08, 0.05, 'sine')
      window.setTimeout(() => blip(880, 0.1, 0.05, 'sine'), 90)
    } else if (kind === 'select') {
      blip(1200, 0.025, 0.03)
    } else {
      blip(900, 0.03, 0.04)
    }
  }
}
