/**
 * Client-side localStorage cache for focus timer state.
 * Enables instant display of the timer on page return without waiting for the server.
 *
 * Every cache key includes the user ID:
 *   focus:active-timer:<userId>
 *   focus:sessions:<userId>
 *
 * The cache is cleared on logout and is day-scoped for session logs.
 * The database remains the source of truth — on every successful server fetch,
 * the cache is refreshed in the background.
 */

export interface CachedTimerData {
  activity: string
  subject: string
  topic: string
  /** ISO 8601 */
  start: string
  isPaused?: boolean
  /** ISO 8601 | null */
  pausedAt?: string | null
}

interface CachedEntry<T> {
  data: T
  updatedAt: number
}

interface CachedSessionsEntry<T> extends CachedEntry<T> {
  todayStr: string
}

export function getTimerKey(userId: string): string {
  return `focus:active-timer:${userId}`
}

export function getSessionsKey(userId: string): string {
  return `focus:sessions:${userId}`
}

/**
 * Synchronously retrieves the current user's ID from client profile cache if present.
 */
export function getCurrentUserId(): string | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const profileRaw = localStorage.getItem('upsc_user_profile_cache')
    if (profileRaw) {
      const parsed = JSON.parse(profileRaw)
      if (parsed && typeof parsed.id === 'string' && parsed.id) {
        return parsed.id
      }
    }
  } catch {
    // Ignore storage parse errors
  }
  return null
}

// ---------------------------------------------------------------------------
// Active timer
// ---------------------------------------------------------------------------

export function saveTimerToCache(
  timer: {
    activity: string
    subject: string
    topic: string
    start: Date
    isPaused?: boolean
    pausedAt?: Date | null
  } | null,
  userId?: string | null
): void {
  try {
    if (typeof localStorage === 'undefined') return
    const uid = userId || getCurrentUserId()
    if (!uid) return

    const key = getTimerKey(uid)
    const entry: CachedEntry<CachedTimerData | null> = {
      data: timer
        ? {
            activity: timer.activity,
            subject: timer.subject,
            topic: timer.topic,
            start: timer.start.toISOString(),
            isPaused: timer.isPaused,
            pausedAt: timer.pausedAt?.toISOString() ?? null,
          }
        : null,
      updatedAt: Date.now(),
    }
    localStorage.setItem(key, JSON.stringify(entry))
  } catch {
    // localStorage unavailable or full — silently ignore
  }
}

export interface LoadedTimerCache {
  data: {
    activity: string
    subject: string
    topic: string
    start: Date
    isPaused?: boolean
    pausedAt?: Date | null
  } | null
  updatedAt: number
}

export function loadTimerFromCache(userId?: string | null): LoadedTimerCache | null {
  try {
    if (typeof localStorage === 'undefined') return null
    const uid = userId || getCurrentUserId()
    if (!uid) return null

    const key = getTimerKey(uid)
    const raw = localStorage.getItem(key)
    if (!raw) return null

    const entry: CachedEntry<CachedTimerData | null> = JSON.parse(raw)
    if (entry.data === null) return { data: null, updatedAt: entry.updatedAt }
    return {
      data: {
        activity: entry.data.activity,
        subject: entry.data.subject,
        topic: entry.data.topic,
        start: new Date(entry.data.start),
        isPaused: Boolean(entry.data.isPaused),
        pausedAt: entry.data.pausedAt ? new Date(entry.data.pausedAt) : null,
      },
      updatedAt: entry.updatedAt,
    }
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Today's sessions
// ---------------------------------------------------------------------------

export function saveSessionsToCache<T>(
  sessions: T[],
  todayStr: string,
  userId?: string | null
): void {
  try {
    if (typeof localStorage === 'undefined') return
    const uid = userId || getCurrentUserId()
    if (!uid) return

    const key = getSessionsKey(uid)
    const entry: CachedSessionsEntry<T[]> = { data: sessions, todayStr, updatedAt: Date.now() }
    localStorage.setItem(key, JSON.stringify(entry))
  } catch {
    // ignore
  }
}

export function loadSessionsFromCache<T>(
  todayStr: string,
  userId?: string | null
): { data: T[]; updatedAt: number } | null {
  try {
    if (typeof localStorage === 'undefined') return null
    const uid = userId || getCurrentUserId()
    if (!uid) return null

    const key = getSessionsKey(uid)
    const raw = localStorage.getItem(key)
    if (!raw) return null

    const entry: CachedSessionsEntry<T[]> = JSON.parse(raw)
    // Discard cache from a previous day
    if (entry.todayStr !== todayStr) return null
    return { data: entry.data ?? [], updatedAt: entry.updatedAt }
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Clear cache on logout
// ---------------------------------------------------------------------------

export function clearTimerCache(userId?: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return
    if (userId) {
      localStorage.removeItem(getTimerKey(userId))
      localStorage.removeItem(getSessionsKey(userId))
    } else {
      const keysToRemove: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && key.startsWith('focus:')) {
          keysToRemove.push(key)
        }
      }
      for (const k of keysToRemove) {
        localStorage.removeItem(k)
      }
    }
  } catch {
    // ignore
  }
}
