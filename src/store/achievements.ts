import {
  Award,
  BadgeCheck,
  Boxes,
  Brain,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Check,
  CircleDollarSign,
  Coffee,
  Coins,
  Crosshair,
  Crown,
  Flame,
  Focus,
  Footprints,
  Gauge,
  Gem,
  GraduationCap,
  HeartCrack,
  Hourglass,
  Landmark,
  Layers,
  LayoutGrid,
  Leaf,
  LifeBuoy,
  Lightbulb,
  Medal,
  Moon,
  Mountain,
  Package,
  PartyPopper,
  Ribbon,
  Rocket,
  RotateCcw,
  Shapes,
  Shield,
  ShieldAlert,
  Sparkles,
  Sprout,
  Star,
  Sunrise,
  Swords,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  Wallet,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { calcMaxStreak, type GameStat } from './stats'

export type CategoryKey =
  | 'oyun'
  | 'seri'
  | 'skor'
  | 'hiz'
  | 'ustalik'
  | 'zorluk'
  | 'tahta'
  | 'rozet'
  | 'ozel'

export const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'oyun', label: 'Oynanış' },
  { key: 'seri', label: 'Seri' },
  { key: 'skor', label: 'Skor' },
  { key: 'hiz', label: 'Hız' },
  { key: 'ustalik', label: 'Ustalık' },
  { key: 'zorluk', label: 'Zorluk' },
  { key: 'tahta', label: 'Tahta' },
  { key: 'rozet', label: 'Rozetler' },
  { key: 'ozel', label: 'Özel' },
]

export interface AchievementDef {
  id: string
  name: string
  desc: string
  icon: LucideIcon
  category: CategoryKey
  target: number
  progress: (wins: GameStat[], all: GameStat[]) => number
}

const isWin = (s: GameStat) => s.badge !== 'Başarısız' && s.score > 0
const winsOf = (wins: GameStat[], pred: (s: GameStat) => boolean) => wins.filter(pred).length

export const ACHIEVEMENTS: AchievementDef[] = [
  // ——— Oynanış ———
  { id: 'first-win', name: 'Isınma Turu', desc: 'İlk bulmacanı tamamla', icon: Footprints, category: 'oyun', target: 1, progress: (w) => w.length },
  { id: 'wins-5', name: 'Düzenli Oyuncu', desc: '5 bulmaca tamamla', icon: CalendarCheck, category: 'oyun', target: 5, progress: (w) => w.length },
  { id: 'wins-10', name: 'Kararlı', desc: '10 bulmaca tamamla', icon: Target, category: 'oyun', target: 10, progress: (w) => w.length },
  { id: 'wins-25', name: 'Maratoncu', desc: '25 bulmaca tamamla', icon: TrendingUp, category: 'oyun', target: 25, progress: (w) => w.length },
  { id: 'wins-50', name: 'Yarışçı', desc: '50 bulmaca tamamla', icon: Rocket, category: 'oyun', target: 50, progress: (w) => w.length },
  { id: 'wins-100', name: 'Sudoku Efsanesi', desc: '100 bulmaca tamamla', icon: Crown, category: 'oyun', target: 100, progress: (w) => w.length },
  // ——— Seri ———
  { id: 'streak-2', name: 'Kıvılcım', desc: '2 günlük seri yap', icon: Sprout, category: 'seri', target: 2, progress: (w, a) => Math.min(calcMaxStreak(a), 2) },
  { id: 'streak-3', name: 'Alevleniyor', desc: '3 günlük seri yap', icon: Flame, category: 'seri', target: 3, progress: (w, a) => Math.min(calcMaxStreak(a), 3) },
  { id: 'streak-7', name: 'Bir Hafta', desc: '7 günlük seri yap', icon: CalendarDays, category: 'seri', target: 7, progress: (w, a) => Math.min(calcMaxStreak(a), 7) },
  { id: 'streak-14', name: 'İki Hafta', desc: '14 günlük seri yap', icon: CalendarClock, category: 'seri', target: 14, progress: (w, a) => Math.min(calcMaxStreak(a), 14) },
  { id: 'streak-30', name: 'Bir Ay', desc: '30 günlük seri yap', icon: Gem, category: 'seri', target: 30, progress: (w, a) => Math.min(calcMaxStreak(a), 30) },
  { id: 'streak-100', name: 'Yüz Gün', desc: '100 günlük seri yap', icon: Trophy, category: 'seri', target: 100, progress: (w, a) => Math.min(calcMaxStreak(a), 100) },
  // ——— Skor ———
  { id: 'total-1k', name: 'Binlik', desc: 'Toplam 1.000 puan topla', icon: Coins, category: 'skor', target: 1000, progress: (w, a) => Math.min(a.reduce((t, s) => t + s.score, 0), 1000) },
  { id: 'total-10k', name: 'On Binlik', desc: 'Toplam 10.000 puan topla', icon: Wallet, category: 'skor', target: 10000, progress: (w, a) => Math.min(a.reduce((t, s) => t + s.score, 0), 10000) },
  { id: 'total-50k', name: 'Elli Binlik', desc: 'Toplam 50.000 puan topla', icon: Landmark, category: 'skor', target: 50000, progress: (w, a) => Math.min(a.reduce((t, s) => t + s.score, 0), 50000) },
  { id: 'total-100k', name: 'Yüz Binlik', desc: 'Toplam 100.000 puan topla', icon: CircleDollarSign, category: 'skor', target: 100000, progress: (w, a) => Math.min(a.reduce((t, s) => t + s.score, 0), 100000) },
  { id: 'single-2500', name: 'Yüksek Uçuş', desc: 'Tek oyunda 2.500+ puan al', icon: Crosshair, category: 'skor', target: 1, progress: (w) => (w.some((s) => s.score >= 2500) ? 1 : 0) },
  { id: 'single-2900', name: 'Neredeyse Mükemmel', desc: 'Tek oyunda 2.900+ puan al', icon: Focus, category: 'skor', target: 1, progress: (w) => (w.some((s) => s.score >= 2900) ? 1 : 0) },
  // ——— Hız ———
  { id: 'fast-5', name: 'Aceleci', desc: '5 dakikanın altında bitir', icon: Zap, category: 'hiz', target: 1, progress: (w) => (w.some((s) => s.timeTakenSeconds < 300) ? 1 : 0) },
  { id: 'fast-3', name: 'Rüzgar', desc: '3 dakikanın altında bitir', icon: Wind, category: 'hiz', target: 1, progress: (w) => (w.some((s) => s.timeTakenSeconds < 180) ? 1 : 0) },
  { id: 'fast-2', name: 'Şimşek', desc: '2 dakikanın altında bitir', icon: Gauge, category: 'hiz', target: 1, progress: (w) => (w.some((s) => s.timeTakenSeconds < 120) ? 1 : 0) },
  { id: 'mini-90', name: 'Minik Roket', desc: '6x6’yı 90 saniyenin altında bitir', icon: Timer, category: 'hiz', target: 1, progress: (w) => (w.some((s) => s.gridSize === 6 && s.timeTakenSeconds < 90) ? 1 : 0) },
  // ——— Ustalık (ipucusuz) ———
  { id: 'nohint-1', name: 'Kendi Başına', desc: 'İpucusuz bir bulmaca bitir', icon: Brain, category: 'ustalik', target: 1, progress: (w) => winsOf(w, (s) => s.hintsUsed === 0) },
  { id: 'nohint-10', name: 'Bağımsız', desc: '10 bulmacayı ipucusuz bitir', icon: GraduationCap, category: 'ustalik', target: 10, progress: (w) => Math.min(winsOf(w, (s) => s.hintsUsed === 0), 10) },
  { id: 'nohint-25', name: 'Saf Zekâ', desc: '25 bulmacayı ipucusuz bitir', icon: Award, category: 'ustalik', target: 25, progress: (w) => Math.min(winsOf(w, (s) => s.hintsUsed === 0), 25) },
  { id: 'all-hints', name: 'Her Yolu Dene', desc: '3 ipucunun üçünü de kullanıp kazan', icon: LifeBuoy, category: 'ustalik', target: 1, progress: (w) => (w.some((s) => s.hintsUsed >= 3) ? 1 : 0) },
  // ——— Zorluk ———
  { id: 'easy-first', name: 'Kolay Avcısı', desc: 'KOLAY seviyede kazan', icon: Leaf, category: 'zorluk', target: 1, progress: (w) => (w.some((s) => s.difficulty === 'KOLAY') ? 1 : 0) },
  { id: 'medium-first', name: 'Orta Direk', desc: 'ORTA seviyede kazan', icon: Mountain, category: 'zorluk', target: 1, progress: (w) => (w.some((s) => s.difficulty === 'ORTA') ? 1 : 0) },
  { id: 'hard-first', name: 'Zoru Seven', desc: 'ZOR seviyede kazan', icon: Swords, category: 'zorluk', target: 1, progress: (w) => (w.some((s) => s.difficulty === 'ZOR') ? 1 : 0) },
  { id: 'medium-10', name: 'Orta Usta', desc: '10 ORTA zafer kazan', icon: Medal, category: 'zorluk', target: 10, progress: (w) => Math.min(winsOf(w, (s) => s.difficulty === 'ORTA'), 10) },
  { id: 'hard-10', name: 'Zorlu Usta', desc: '10 ZOR zafer kazan', icon: Star, category: 'zorluk', target: 10, progress: (w) => Math.min(winsOf(w, (s) => s.difficulty === 'ZOR'), 10) },
  { id: 'hard-25', name: 'Usta', desc: '25 ZOR zafer kazan', icon: Shield, category: 'zorluk', target: 25, progress: (w) => Math.min(winsOf(w, (s) => s.difficulty === 'ZOR'), 25) },
  { id: 'all-diff', name: 'Koleksiyoncu', desc: 'Üç zorlukta da kazan', icon: Shapes, category: 'zorluk', target: 3, progress: (w) => new Set(w.map((s) => s.difficulty)).size },
  // ——— Tahta ———
  { id: 'board6', name: 'Altılık', desc: '6x6 tahtada kazan', icon: LayoutGrid, category: 'tahta', target: 1, progress: (w) => (w.some((s) => s.gridSize === 6) ? 1 : 0) },
  { id: 'board9', name: 'Dokuzluk', desc: '9x9 tahtada kazan', icon: Layers, category: 'tahta', target: 1, progress: (w) => (w.some((s) => s.gridSize === 9) ? 1 : 0) },
  { id: 'board6-25', name: 'Mini Uzman', desc: '25 kez 6x6 kazan', icon: Boxes, category: 'tahta', target: 25, progress: (w) => Math.min(winsOf(w, (s) => s.gridSize === 6), 25) },
  { id: 'board9-25', name: 'Klasik Uzman', desc: '25 kez 9x9 kazan', icon: Package, category: 'tahta', target: 25, progress: (w) => Math.min(winsOf(w, (s) => s.gridSize === 9), 25) },
  // ——— Oyun rozetleri ———
  { id: 'b-hizli', name: 'Hız Rozeti', desc: '“Hızlı Zekâ” rozetini kazan', icon: Hourglass, category: 'rozet', target: 1, progress: (w) => (w.some((s) => s.badge === 'Hızlı Zekâ') ? 1 : 0) },
  { id: 'b-kusursuz', name: 'Kusursuz Rozet', desc: '“Kusursuz Seçim” rozetini kazan', icon: BadgeCheck, category: 'rozet', target: 1, progress: (w) => (w.some((s) => s.badge === 'Kusursuz Seçim') ? 1 : 0) },
  { id: 'b-usta', name: 'Usta Rozeti', desc: '“Sudoku Ustası” rozetini kazan', icon: Ribbon, category: 'rozet', target: 1, progress: (w) => (w.some((s) => s.badge === 'Sudoku Ustası') ? 1 : 0) },
  { id: 'b-tamam', name: 'Bitirici', desc: '“Tamamlandı” rozetini kazan', icon: Check, category: 'rozet', target: 1, progress: (w) => (w.some((s) => s.badge === 'Tamamlandı') ? 1 : 0) },
  { id: 'b-3', name: 'Seri Rozeti: İrade', desc: '3 günlük seri rozetini kazan', icon: Flame, category: 'rozet', target: 1, progress: (w) => (w.some((s) => s.badge === '3 Günlük Seri İradeli') ? 1 : 0) },
  { id: 'b-7', name: 'Seri Rozeti: Azim', desc: '7 günlük seri rozetini kazan', icon: PartyPopper, category: 'rozet', target: 1, progress: (w) => (w.some((s) => s.badge === '7 Günlük Seri Azimli') ? 1 : 0) },
  { id: 'b-30', name: 'Seri Rozeti: Efsane', desc: '30 günlük seri rozetini kazan', icon: Sparkles, category: 'rozet', target: 1, progress: (w) => (w.some((s) => s.badge === '30 Günlük Seri Sudoku Efsanesi') ? 1 : 0) },
  { id: 'b-seven', name: 'Yedili Koleksiyon', desc: '7 farklı oyun rozeti topla', icon: Trophy, category: 'rozet', target: 7, progress: (w) => Math.min(new Set(w.map((s) => s.badge)).size, 7) },
  // ——— Özel ———
  { id: 'first-loss', name: 'Ders Bir', desc: 'İlk oyununu kaybet (herkes kaybeder!)', icon: HeartCrack, category: 'ozel', target: 1, progress: (w, a) => (a.some((s) => !isWin(s)) ? 1 : 0) },
  { id: 'loss-10', name: 'Yılmaz', desc: '10 kez kaybedip yılma', icon: ShieldAlert, category: 'ozel', target: 10, progress: (w, a) => Math.min(a.filter((s) => !isWin(s)).length, 10) },
  { id: 'comeback', name: 'Geri Dönüş', desc: 'Kaybettiğin oyunun hemen sonrasını kazan', icon: RotateCcw, category: 'ozel', target: 1, progress: (w, a) => {
    const asc = [...a].sort((x, y) => x.timestamp - y.timestamp)
    return asc.some((s, i) => i + 1 < asc.length && !isWin(s) && isWin(asc[i + 1])) ? 1 : 0
  } },
  { id: 'exact-100', name: 'Tam Sınırda', desc: 'Tam 100 puanla kazan', icon: Crosshair, category: 'ozel', target: 1, progress: (w) => (w.some((s) => s.score === 100) ? 1 : 0) },
  { id: 'night', name: 'Gece Kuşu', desc: '00.00–05.00 arasında kazan', icon: Moon, category: 'ozel', target: 1, progress: (w) => (w.some((s) => { const h = new Date(s.timestamp).getHours(); return h >= 0 && h < 5 }) ? 1 : 0) },
  { id: 'early', name: 'Erken Kuş', desc: '05.00–08.00 arasında kazan', icon: Sunrise, category: 'ozel', target: 1, progress: (w) => (w.some((s) => { const h = new Date(s.timestamp).getHours(); return h >= 5 && h < 8 }) ? 1 : 0) },
  { id: 'weekend-5', name: 'Hafta Sonu Savaşçısı', desc: 'Hafta sonu 5 zafer kazan', icon: Coffee, category: 'ozel', target: 5, progress: (w) => Math.min(winsOf(w, (s) => { const d = new Date(s.timestamp).getDay(); return d === 0 || d === 6 }), 5) },
  { id: 'monday', name: 'Pazartesi Motivasyonu', desc: 'Pazartesi günü kazan', icon: Briefcase, category: 'ozel', target: 1, progress: (w) => (w.some((s) => new Date(s.timestamp).getDay() === 1) ? 1 : 0) },
  { id: 'hints-100', name: 'Rehberli Tur', desc: 'Toplam 100 ipucu kullan', icon: Lightbulb, category: 'ozel', target: 100, progress: (w, a) => Math.min(a.reduce((t, s) => t + s.hintsUsed, 0), 100) },
]

export interface EvaluatedAchievement {
  def: AchievementDef
  progress: number
  unlocked: boolean
}

export function evaluateAchievements(stats: GameStat[]): EvaluatedAchievement[] {
  const wins = stats.filter(isWin)
  return ACHIEVEMENTS.map((def) => {
    let p = 0
    try {
      p = def.progress(wins, stats)
    } catch {
      p = 0
    }
    return { def, progress: Math.max(0, Math.min(p, def.target)), unlocked: p >= def.target }
  })
}

const SEEN_KEY = 'foxudoku-seen-badges-v1'

export function loadSeenBadges(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_KEY)
    if (!raw) return new Set()
    const arr = JSON.parse(raw) as string[]
    return new Set(Array.isArray(arr) ? arr : [])
  } catch {
    return new Set()
  }
}

export function saveSeenBadges(ids: Set<string>) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...ids]))
  } catch {
    /* yoksay */
  }
}
