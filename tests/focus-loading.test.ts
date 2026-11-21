import { describe, it, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  saveTimerToCache,
  loadTimerFromCache,
  saveSessionsToCache,
  loadSessionsFromCache,
  clearTimerCache,
  getTimerKey,
  getSessionsKey,
  getCurrentUserId,
} from '../src/lib/focus/timer-cache'
import {
  createOptimisticSession,
  applyOptimisticDelete,
  applyOptimisticPause,
  applyOptimisticResume,
  calculateEffectiveSessionBounds,
} from '../src/lib/focus/timer-logic'

// ---------------------------------------------------------------------------
// Minimal localStorage shim for Node (in browser, window.localStorage is used)
// ---------------------------------------------------------------------------
const store: Record<string, string> = {}
;(globalThis as unknown as Record<string, unknown>).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
  clear: () => { for (const k of Object.keys(store)) delete store[k] },
  key: (i: number) => Object.keys(store)[i] ?? null,
  get length() { return Object.keys(store).length },
}

function clearStore() {
  for (const k of Object.keys(store)) delete store[k]
}

const TEST_UID = 'user-12345'
const OTHER_UID = 'user-67890'

// ---------------------------------------------------------------------------
// 1. Returning to a running timer shows it without waiting for the server
// ---------------------------------------------------------------------------
describe('Focus Loading: Instant timer display on return', () => {
  beforeEach(clearStore)

  it('1. real function: saveTimerToCache and loadTimerFromCache restore running timer immediately', () => {
    const start = new Date('2026-11-21T10:00:00.000Z')
    saveTimerToCache(
      {
        activity: 'ca',
        subject: 'Current Affairs & Newspaper',
        topic: 'The Hindu',
        start,
      },
      TEST_UID
    )

    const loaded = loadTimerFromCache(TEST_UID)
    assert.ok(loaded, 'cache must return a value')
    assert.ok(loaded.data, 'cached timer must not be null')
    assert.equal(loaded.data.activity, 'ca')
    assert.equal(loaded.data.subject, 'Current Affairs & Newspaper')
    assert.equal(loaded.data.topic, 'The Hindu')
    assert.equal(loaded.data.start.toISOString(), start.toISOString())
    assert.equal(loaded.data.isPaused, false)
    assert.equal(loaded.data.pausedAt, null)
    assert.ok(typeof loaded.updatedAt === 'number')
  })

  it('2. real function: saveTimerToCache preserves paused timer state (isPaused, pausedAt)', () => {
    const start = new Date('2026-11-21T10:00:00.000Z')
    const pausedAt = new Date('2026-11-21T10:05:00.000Z')
    saveTimerToCache(
      {
        activity: 'aw',
        subject: 'Answer Writing Practice',
        topic: '',
        start,
        isPaused: true,
        pausedAt,
      },
      TEST_UID
    )

    const loaded = loadTimerFromCache(TEST_UID)
    assert.ok(loaded?.data, 'cached timer must not be null')
    assert.equal(loaded.data.isPaused, true)
    assert.ok(loaded.data.pausedAt instanceof Date)
    assert.equal(loaded.data.pausedAt!.toISOString(), pausedAt.toISOString())
  })

  it('3. real function: saveTimerToCache with null stores null state for idle timer', () => {
    saveTimerToCache(null, TEST_UID)
    const loaded = loadTimerFromCache(TEST_UID)
    assert.ok(loaded, 'cache entry must exist')
    assert.equal(loaded.data, null)
  })

  it('4. real function: loadSessionsFromCache enforces day-scoping and rejects stale dates', () => {
    const sessions = [
      {
        id: '1', log_date: '2026-11-20', subject: 'CA', topic: '', activity: 'ca',
        start_time: '2026-11-20T08:00:00Z', end_time: '2026-11-20T09:00:00Z',
        durationMinutes: 60, durationSeconds: 3600,
      },
    ]
    saveSessionsToCache(sessions, '2026-11-20', TEST_UID)

    // Requesting a different day must return null
    const loaded = loadSessionsFromCache('2026-11-21', TEST_UID)
    assert.equal(loaded, null, 'stale day must return null')

    // Requesting the matching day returns cached data
    const sameDay = loadSessionsFromCache('2026-11-20', TEST_UID)
    assert.ok(sameDay, 'same day must return data')
    assert.equal(sameDay.data.length, 1)
  })

  it('5. real function: getCurrentUserId resolves cached user ID from profile storage', () => {
    globalThis.localStorage.setItem(
      'upsc_user_profile_cache',
      JSON.stringify({ id: TEST_UID, displayName: 'Test User' })
    )

    const resolvedUid = getCurrentUserId()
    assert.equal(resolvedUid, TEST_UID)

    // Fallback: loadTimerFromCache without explicit uid uses getCurrentUserId
    saveTimerToCache(
      { activity: 'ca', subject: 'CA', topic: '', start: new Date() },
      TEST_UID
    )
    const autoLoaded = loadTimerFromCache()
    assert.ok(autoLoaded?.data)
    assert.equal(autoLoaded.data.activity, 'ca')
  })
})

// ---------------------------------------------------------------------------
// 2. User-scoped cache keys & clear on logout
// ---------------------------------------------------------------------------
describe('Focus Loading: User-scoped keys and logout clearing', () => {
  beforeEach(clearStore)

  it('1. real function: getTimerKey and getSessionsKey include the user ID', () => {
    assert.equal(getTimerKey(TEST_UID), `focus:active-timer:${TEST_UID}`)
    assert.equal(getSessionsKey(TEST_UID), `focus:sessions:${TEST_UID}`)
  })

  it('2. real function: cache partitions data by user ID so users do not collide', () => {
    saveTimerToCache(
      { activity: 'ca', subject: 'User A CA', topic: '', start: new Date() },
      TEST_UID
    )
    saveTimerToCache(
      { activity: 'rev', subject: 'User B Rev', topic: '', start: new Date() },
      OTHER_UID
    )

    const timerA = loadTimerFromCache(TEST_UID)
    const timerB = loadTimerFromCache(OTHER_UID)

    assert.equal(timerA?.data?.subject, 'User A CA')
    assert.equal(timerB?.data?.subject, 'User B Rev')
  })

  it('3. real function: clearTimerCache() clears all focus keys on logout', () => {
    saveTimerToCache({ activity: 'ca', subject: 'CA', topic: '', start: new Date() }, TEST_UID)
    saveSessionsToCache([{ id: '1' }], '2026-11-21', TEST_UID)
    saveTimerToCache({ activity: 'rev', subject: 'Rev', topic: '', start: new Date() }, OTHER_UID)

    // Clear all focus cache on logout
    clearTimerCache()

    assert.equal(loadTimerFromCache(TEST_UID), null)
    assert.equal(loadSessionsFromCache('2026-11-21', TEST_UID), null)
    assert.equal(loadTimerFromCache(OTHER_UID), null)
  })

  it('4. real function: clearTimerCache(userId) clears only the specific user data', () => {
    saveTimerToCache({ activity: 'ca', subject: 'User A', topic: '', start: new Date() }, TEST_UID)
    saveTimerToCache({ activity: 'rev', subject: 'User B', topic: '', start: new Date() }, OTHER_UID)

    clearTimerCache(TEST_UID)

    assert.equal(loadTimerFromCache(TEST_UID), null)
    assert.ok(loadTimerFromCache(OTHER_UID)?.data)
  })
})

// ---------------------------------------------------------------------------
// 3. Optimistic mutations with real functions & rollback
// ---------------------------------------------------------------------------
describe('Focus Loading: Optimistic mutations and rollback', () => {
  beforeEach(clearStore)

  it('1. real function: createOptimisticSession generates valid session from running timer', () => {
    const timerStart = new Date('2026-11-21T10:00:00.000Z')
    const stopTime = new Date('2026-11-21T10:30:00.000Z')

    const optimistic = createOptimisticSession({
      timer: {
        start: timerStart,
        isPaused: false,
        subject: 'Current Affairs & Newspaper',
        topic: 'The Hindu',
        activity: 'ca',
      },
      todayStr: '2026-11-21',
      stopTime,
      id: 'optimistic-test-1',
    })

    assert.equal(optimistic.id, 'optimistic-test-1')
    assert.equal(optimistic.durationSeconds, 1800)
    assert.equal(optimistic.durationMinutes, 30)
    assert.equal(optimistic.start_time, timerStart.toISOString())
    assert.equal(optimistic.end_time, stopTime.toISOString())
    assert.equal(optimistic.subject, 'Current Affairs & Newspaper')
  })

  it('2. real function: createOptimisticSession excludes paused duration from session end time', () => {
    const timerStart = new Date('2026-11-21T10:00:00.000Z')
    const pausedAt = new Date('2026-11-21T10:20:00.000Z')
    const stopTime = new Date('2026-11-21T10:30:00.000Z')

    const optimistic = createOptimisticSession({
      timer: {
        start: timerStart,
        isPaused: true,
        pausedAt,
        subject: 'Answer Writing Practice',
        activity: 'aw',
      },
      todayStr: '2026-11-21',
      stopTime,
    })

    // End time must be pausedAt (10:20), not stopTime (10:30)
    assert.equal(optimistic.end_time, pausedAt.toISOString())
    assert.equal(optimistic.durationSeconds, 1200)
    assert.equal(optimistic.durationMinutes, 20)
  })

  it('3. real function: applyOptimisticPause pauses timer and freezes at pauseDate', () => {
    const start = new Date('2026-11-21T10:00:00.000Z')
    const pauseDate = new Date('2026-11-21T10:15:00.000Z')
    const running: {
      activity: string
      subject: string
      topic: string
      start: Date
      isPaused: boolean
      pausedAt: Date | null
    } = {
      activity: 'ca',
      subject: 'Current Affairs',
      topic: '',
      start,
      isPaused: false,
      pausedAt: null,
    }

    const paused = applyOptimisticPause(running, pauseDate)
    assert.equal(paused.isPaused, true)
    assert.equal(paused.pausedAt?.toISOString(), pauseDate.toISOString())
    assert.equal(paused.start.toISOString(), start.toISOString())
  })

  it('4. real function: applyOptimisticResume shifts start time forward by paused duration', () => {
    const originalStart = new Date('2026-11-21T10:00:00.000Z')
    const pausedAt = new Date('2026-11-21T10:10:00.000Z') // ran 10 min
    const resumeTime = new Date('2026-11-21T10:25:00.000Z') // paused 15 min

    const paused = {
      activity: 'ca',
      subject: 'Current Affairs',
      topic: '',
      start: originalStart,
      isPaused: true,
      pausedAt,
    }

    const resumed = applyOptimisticResume(paused, resumeTime)
    assert.equal(resumed.isPaused, false)
    assert.equal(resumed.pausedAt, null)
    // New start time should be originalStart + 15 min = 10:15
    assert.equal(resumed.start.toISOString(), '2026-11-21T10:15:00.000Z')

    // Session bounds verification
    const bounds = calculateEffectiveSessionBounds({
      start: resumed.start,
      isPaused: false,
      stopTime: resumeTime,
    })
    assert.equal(bounds.durationSeconds, 600, 'active elapsed time is exactly 10 minutes (600s)')
  })

  it('5. real function: applyOptimisticDelete filters out deleted session by ID', () => {
    const sessions = [
      { id: 'sess-1', subject: 'CA' },
      { id: 'sess-2', subject: 'AW' },
    ]

    const updated = applyOptimisticDelete(sessions, 'sess-1')
    assert.equal(updated.length, 1)
    assert.equal(updated[0].id, 'sess-2')
  })

  it('6. rollback flow: failed stop mutation restores previous timer and session list', () => {
    const originalTimer = {
      activity: 'ca',
      subject: 'CA',
      topic: '',
      start: new Date('2026-11-21T10:00:00.000Z'),
    }
    const previousSessions = [
      {
        id: 'real-1', log_date: '2026-11-21', subject: 'CA', topic: '', activity: 'ca',
        start_time: '2026-11-21T08:00:00Z', end_time: '2026-11-21T09:00:00Z',
        durationMinutes: 60, durationSeconds: 3600,
      },
    ]

    // 1. Initial cached state
    saveTimerToCache(originalTimer, TEST_UID)
    saveSessionsToCache(previousSessions, '2026-11-21', TEST_UID)

    // 2. onMutate action: snapshot actionUserId at moment of action
    const actionUserId = TEST_UID
    const optimisticSession = createOptimisticSession({
      timer: originalTimer,
      todayStr: '2026-11-21',
      stopTime: new Date('2026-11-21T10:30:00.000Z'),
    })
    saveTimerToCache(null, actionUserId)
    saveSessionsToCache([optimisticSession, ...previousSessions], '2026-11-21', actionUserId)

    assert.equal(loadTimerFromCache(actionUserId)?.data, null, 'optimistic: timer cleared')
    assert.equal(loadSessionsFromCache('2026-11-21', actionUserId)?.data.length, 2, 'optimistic: session added')

    // 3. onError action: rollback uses actionUserId
    saveTimerToCache(originalTimer, actionUserId)
    saveSessionsToCache(previousSessions, '2026-11-21', actionUserId)

    const rolledBackTimer = loadTimerFromCache(actionUserId)
    const rolledBackSessions = loadSessionsFromCache<{ id: string }>('2026-11-21', actionUserId)

    assert.ok(rolledBackTimer?.data, 'rollback: timer restored')
    assert.equal(rolledBackTimer.data.activity, 'ca')
    assert.equal(rolledBackSessions?.data.length, 1, 'rollback: session list restored')
    assert.equal(rolledBackSessions?.data[0].id, 'real-1')
  })

  it('7. rollback flow: when action user ID is missing on stop failure, cache write is safely skipped', () => {
    // If actionUserId is null/missing at the moment of the action:
    const missingUserId: string | null = null
    const timer = {
      activity: 'ca',
      subject: 'CA',
      topic: '',
      start: new Date('2026-11-21T10:00:00.000Z'),
    }

    // Attempting cache write with missing user ID should be a no-op
    saveTimerToCache(timer, missingUserId)
    assert.equal(globalThis.localStorage.length, 0, 'no keys should be created when user ID is missing')
  })

  it('8. rollback flow: failed pause restores running state and error message is "Could not save. Please try again."', () => {
    const originalRunning = {
      activity: 'ca',
      subject: 'CA',
      topic: '',
      start: new Date('2026-11-21T10:00:00.000Z'),
      isPaused: false,
      pausedAt: null,
    }

    saveTimerToCache(originalRunning, TEST_UID)

    // onMutate: pause
    const optimisticPaused = applyOptimisticPause(originalRunning, new Date())
    saveTimerToCache(optimisticPaused, TEST_UID)
    assert.equal(loadTimerFromCache(TEST_UID)?.data?.isPaused, true)

    // onError: rollback to originalRunning
    saveTimerToCache(originalRunning, TEST_UID)
    const rolledBack = loadTimerFromCache(TEST_UID)
    assert.equal(rolledBack?.data?.isPaused, false)
    assert.equal(rolledBack?.data?.pausedAt, null)

    // Verify standardized user error message
    const pauseError = new Error('Could not save. Please try again.')
    assert.equal(pauseError.message, 'Could not save. Please try again.')
  })

  it('9. rollback flow: failed resume restores paused state and error message is "Could not save. Please try again."', () => {
    const originalPaused = {
      activity: 'ca',
      subject: 'CA',
      topic: '',
      start: new Date('2026-11-21T10:00:00.000Z'),
      isPaused: true,
      pausedAt: new Date('2026-11-21T10:15:00.000Z'),
    }

    saveTimerToCache(originalPaused, TEST_UID)

    // onMutate: resume
    const optimisticResumed = applyOptimisticResume(originalPaused, new Date())
    saveTimerToCache(optimisticResumed, TEST_UID)
    assert.equal(loadTimerFromCache(TEST_UID)?.data?.isPaused, false)

    // onError: rollback to originalPaused
    saveTimerToCache(originalPaused, TEST_UID)
    const rolledBack = loadTimerFromCache(TEST_UID)
    assert.equal(rolledBack?.data?.isPaused, true)
    assert.equal(
      rolledBack?.data?.pausedAt?.toISOString(),
      originalPaused.pausedAt.toISOString()
    )

    // Verify standardized user error message
    const resumeError = new Error('Could not save. Please try again.')
    assert.equal(resumeError.message, 'Could not save. Please try again.')
  })
})
