import confetti from 'canvas-confetti'

/** Kutlama konfetisi — düello ve ortak çözüm sonuç ekranları paylaşır. */
export function celebrate() {
  try {
    const primary = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#ff8c00'
    const colors = [primary, '#ffffff']
    void confetti({ particleCount: 140, spread: 85, origin: { y: 0.55 }, colors })
    window.setTimeout(() => void confetti({ particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors }), 220)
    window.setTimeout(() => void confetti({ particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors }), 380)
  } catch {
    /* yoksay */
  }
}
