// Yönetici paneli — Firestore erişim yardımcıları.
// Gerçek güvenlik sunucu tarafında (firestore.rules -> isAdmin()); bu modül yalnızca
// yönetici e-postasıyla giriş yapmış kullanıcı için anlamlıdır.
import type { AuthUser } from './firebase'
import i18n from '../i18n'

export const ADMIN_EMAIL = 'aydinoglucagan@gmail.com'

export function isAdminUser(user: AuthUser | null): boolean {
  return !!user && user.email === ADMIN_EMAIL
}

// Firestore modülünü tembel yükler (duel/room.ts ile aynı desen).
async function fs() {
  const app = await import('firebase/app')
  const firestore = await import('firebase/firestore')
  // firebase/app initialize edilmiş olmalı; App.tsx bunu zaten yapıyor.
  const { getApps } = app
  const apps = getApps()
  if (!apps.length) throw new Error(i18n.t('errors.firebaseInit'))
  const db = firestore.getFirestore(apps[0])
  return { db, ...firestore }
}

export interface Announcement {
  text: string
  updatedAt: number
}

export async function getAnnouncement(): Promise<Announcement | null> {
  try {
    const { db, doc, getDoc } = await fs()
    const snap = await getDoc(doc(db, 'config', 'app'))
    if (!snap.exists()) return null
    const d = snap.data() as { announcement?: string; updatedAt?: number }
    if (!d.announcement) return null
    return { text: d.announcement, updatedAt: d.updatedAt ?? 0 }
  } catch {
    return null
  }
}

export async function setAnnouncement(text: string): Promise<void> {
  const { db, doc, setDoc, serverTimestamp } = await fs()
  await setDoc(doc(db, 'config', 'app'), { announcement: text, updatedAt: Date.now(), updatedAtServer: serverTimestamp() }, { merge: true })
}

export async function clearAnnouncement(): Promise<void> {
  const { db, doc, setDoc } = await fs()
  await setDoc(doc(db, 'config', 'app'), { announcement: '', updatedAt: Date.now() }, { merge: true })
}

export interface FeatureFlags {
  duelEnabled: boolean
  shopEnabled: boolean
  statsEnabled: boolean
  onboardingEnabled: boolean
  maintenanceMode: boolean
}

export const DEFAULT_FLAGS: FeatureFlags = {
  duelEnabled: true,
  shopEnabled: true,
  statsEnabled: true,
  onboardingEnabled: true,
  maintenanceMode: false,
}

export async function getFeatureFlags(): Promise<FeatureFlags> {
  try {
    const { db, doc, getDoc } = await fs()
    const snap = await getDoc(doc(db, 'config', 'features'))
    if (!snap.exists()) return { ...DEFAULT_FLAGS }
    const d = snap.data() as { flags?: Partial<FeatureFlags> }
    return { ...DEFAULT_FLAGS, ...(d.flags ?? {}) }
  } catch {
    return { ...DEFAULT_FLAGS }
  }
}

export async function setFeatureFlag(key: keyof FeatureFlags, value: boolean): Promise<void> {
  const { db, doc, setDoc } = await fs()
  // merge ile tek alanı güncelle
  await setDoc(doc(db, 'config', 'features'), { flags: { [key]: value } }, { merge: true })
}

export interface AdminUserSummary {
  uid: string
  email: string | null
  displayName: string | null
  gameCount: number
  totalScore: number
  lastActive: number
  banned: boolean
}

export async function listUsers(): Promise<AdminUserSummary[]> {
  const { db, collection, getDocs } = await fs()
  const out: AdminUserSummary[] = []
  try {
    const snap = await getDocs(collection(db, 'users'))
    for (const d of snap.docs) {
      const data = d.data() as { email?: string; displayName?: string; totalScore?: number; gameCount?: number; lastActive?: number; banned?: boolean }
      out.push({
        uid: d.id,
        email: data.email ?? null,
        displayName: data.displayName ?? null,
        gameCount: data.gameCount ?? 0,
        totalScore: data.totalScore ?? 0,
        lastActive: data.lastActive ?? 0,
        banned: data.banned === true,
      })
    }
  } catch (e) {
    console.warn('listUsers failed', e)
  }
  return out
}

export interface LiveRoom {
  code: string
  status: string
  round: number
  hostName: string
  guestName: string | null
  updatedAt: number
}

export async function listLiveRooms(): Promise<LiveRoom[]> {
  const { db, collection, getDocs, query, where } = await fs()
  const out: LiveRoom[] = []
  try {
    const q = query(collection(db, 'rooms'))
    const snap = await getDocs(q)
    for (const d of snap.docs) {
      const data = d.data() as {
        code?: string
        status?: string
        round?: number
        host?: { name?: string }
        guest?: { name?: string } | null
        updatedAt?: number
      }
      out.push({
        code: data.code ?? d.id,
        status: data.status ?? '?',
        round: data.round ?? 1,
        hostName: data.host?.name ?? '?',
        guestName: data.guest?.name ?? null,
        updatedAt: data.updatedAt ?? 0,
      })
    }
  } catch (e) {
    console.warn('listLiveRooms failed', e)
  }
  // en son güncellenen önce
  out.sort((a, b) => b.updatedAt - a.updatedAt)
  return out
}

export async function getAggregateStats(): Promise<{ users: number; rooms: number; activeRooms: number }> {
  const [users, rooms] = await Promise.all([listUsers(), listLiveRooms()])
  return {
    users: users.length,
    rooms: rooms.length,
    activeRooms: rooms.filter((r) => r.status === 'playing' || r.status === 'waiting').length,
  }
}

export async function setUserBanned(uid: string, banned: boolean): Promise<void> {
  const { db, doc, setDoc } = await fs()
  await setDoc(doc(db, 'users', uid), { banned, bannedAt: banned ? Date.now() : null }, { merge: true })
}

export async function deleteOldRooms(olderThanMs: number): Promise<number> {
  const { db, collection, getDocs, deleteDoc, doc } = await fs()
  let deleted = 0
  try {
    const snap = await getDocs(collection(db, 'rooms'))
    const cutoff = Date.now() - olderThanMs
    for (const d of snap.docs) {
      const data = d.data() as { updatedAt?: number; status?: string }
      const updatedAt = data.updatedAt ?? 0
      if (updatedAt < cutoff || data.status === 'finished') {
        try {
          await deleteDoc(doc(db, 'rooms', d.id))
          deleted++
        } catch {
          /* yoksay */
        }
      }
    }
  } catch (e) {
    console.warn('deleteOldRooms failed', e)
  }
  return deleted
}

export interface LeaderboardEntry {
  uid: string
  displayName: string | null
  email: string | null
  totalScore: number
  gameCount: number
}

export async function getLeaderboard(limit = 20): Promise<LeaderboardEntry[]> {
  const users = await listUsers()
  return users
    .filter((u) => u.totalScore > 0)
    .sort((a, b) => b.totalScore - a.totalScore)
    .slice(0, limit)
    .map((u) => ({ uid: u.uid, displayName: u.displayName, email: u.email, totalScore: u.totalScore, gameCount: u.gameCount }))
}

export interface AdminLogEntry {
  at: number
  action: string
  detail?: string
}

export async function logAdminAction(action: string, detail?: string): Promise<void> {
  try {
    const { db, collection, addDoc } = await fs()
    await addDoc(collection(db, 'admin_log'), { at: Date.now(), action, detail: detail ?? null })
  } catch {
    /* yoksay */
  }
}

export async function getAdminLog(limit = 30): Promise<AdminLogEntry[]> {
  const { db, collection, getDocs, query, orderBy, limit: lim } = await fs()
  const out: AdminLogEntry[] = []
  try {
    const q = query(collection(db, 'admin_log'), orderBy('at', 'desc'), lim(limit))
    const snap = await getDocs(q)
    for (const d of snap.docs) {
      const data = d.data() as { at?: number; action?: string; detail?: string }
      out.push({ at: data.at ?? 0, action: data.action ?? '', detail: data.detail })
    }
  } catch (e) {
    console.warn('getAdminLog failed', e)
  }
  return out
}

export async function exportUsersCsv(): Promise<string> {
  const users = await listUsers()
  const header = 'uid,email,displayName,gameCount,totalScore,lastActive,banned'
  const rows = users.map((u) =>
    [u.uid, u.email ?? '', (u.displayName ?? '').replace(/,/g, ' '), u.gameCount, u.totalScore, u.lastActive, u.banned].join(','),
  )
  return [header, ...rows].join('\n')
}
