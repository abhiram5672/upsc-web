import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateElapsedSeconds,
  calculateResumedStartTime,
  calculateEffectiveSessionBounds,
} from '../src/lib/focus/timer-logic'

describe('Focus Timer: Pause, Resume & Elapsed Calculation Suite', () => {
  const baseT0 = new Date('2026-11-12T10:00:00.000Z')

  it('1. running timer: elapsed time increments normally with wall clock', () => {
    // 0s after start
    assert.equal(
      calculateElapsedSeconds({
        start: baseT0,
        isPaused: false,
        now: baseT0,
      }),
      0
    )

    // 15s after start
    const now15s = new Date('2026-11-12T10:00:15.000Z')
    assert.equal(
      calculateElapsedSeconds({
        start: baseT0,
        isPaused: false,
        now: now15s,
      }),
      15
    )

    // 120s (2 minutes) after start
    const now120s = new Date('2026-11-12T10:02:00.000Z')
    assert.equal(
      calculateElapsedSeconds({
        start: baseT0,
        isPaused: false,
        now: now120s,
      }),
      120
    )
  })

  it('2. paused timer: counter freezes at pause time, wall clock advancement has 0 effect', () => {
    const pausedAt10s = new Date('2026-11-12T10:00:10.000Z')
    const wallClockLater20s = new Date('2026-11-12T10:00:20.000Z')
    const wallClockLater1Hour = new Date('2026-11-12T11:00:00.000Z')

    // At the moment of pause: exactly 10s
    assert.equal(
      calculateElapsedSeconds({
        start: baseT0,
        isPaused: true,
        pausedAt: pausedAt10s,
        now: pausedAt10s,
      }),
      10
    )

    // 10 seconds later while still paused: STILL exactly 10s (counter is frozen)
    assert.equal(
      calculateElapsedSeconds({
        start: baseT0,
        isPaused: true,
        pausedAt: pausedAt10s,
        now: wallClockLater20s,
      }),
      10
    )

    // 1 hour later while still paused: STILL exactly 10s
    assert.equal(
      calculateElapsedSeconds({
        start: baseT0,
        isPaused: true,
        pausedAt: pausedAt10s,
        now: wallClockLater1Hour,
      }),
      10
    )
  })

  it('3. resume: continues from the same time by shifting start time forward', () => {
    // Started at 10:00:00, paused at 10:00:10 (active ran: 10s)
    const pausedAt10s = new Date('2026-11-12T10:00:10.000Z')
    // Resumed at 10:00:25 (paused duration was 15s)
    const resumeTime = new Date('2026-11-12T10:00:25.000Z')

    const newStart = calculateResumedStartTime({
      start: baseT0,
      pausedAt: pausedAt10s,
      resumeTime,
    })

    // New start should be shifted forward by 15s: 10:00:15
    assert.equal(newStart.toISOString(), '2026-11-12T10:00:15.000Z')

    // Right at the instant of resume (10:00:25):
    // elapsed is 10:00:25 - 10:00:15 = 10s (exactly continuing where it paused!)
    const elapsedAtResume = calculateElapsedSeconds({
      start: newStart,
      isPaused: false,
      now: resumeTime,
    })
    assert.equal(elapsedAtResume, 10)

    // 5 seconds after resume (10:00:30):
    // elapsed is 10:00:30 - 10:00:15 = 15s (10s before pause + 5s after resume)
    const elapsedAfterResume = calculateElapsedSeconds({
      start: newStart,
      isPaused: false,
      now: new Date('2026-11-12T10:00:30.000Z'),
    })
    assert.equal(elapsedAfterResume, 15)
  })

  it('4. stop while paused: saves only the active time before pause, omitting paused time', () => {
    // Started at 10:00:00, paused at 10:00:10 (10 seconds active)
    const pausedAt10s = new Date('2026-11-12T10:00:10.000Z')
    // User clicks Stop 10 seconds later at 10:00:20 while still paused
    const stopTime = new Date('2026-11-12T10:00:20.000Z')

    const bounds = calculateEffectiveSessionBounds({
      start: baseT0,
      isPaused: true,
      pausedAt: pausedAt10s,
      stopTime,
    })

    // End time must be the pausedAt timestamp (10:00:10), not the stopTime (10:00:20)
    assert.equal(bounds.startTime.toISOString(), baseT0.toISOString())
    assert.equal(bounds.endTime.toISOString(), pausedAt10s.toISOString())
    assert.equal(bounds.durationSeconds, 10)
    assert.equal(bounds.durationMinutes, 0) // < 30s rounds to 0m
  })

  it('5. stop after resume: saves only active study time (pre-pause + post-resume)', () => {
    // 1. Started at 10:00:00
    // 2. Paused after 10s at 10:00:10
    const pausedAt10s = new Date('2026-11-12T10:00:10.000Z')
    // 3. Resumed after 10s pause at 10:00:20
    const resumeTime = new Date('2026-11-12T10:00:20.000Z')
    const newStart = calculateResumedStartTime({
      start: baseT0,
      pausedAt: pausedAt10s,
      resumeTime,
    })

    // 4. Ran for another 20s and stopped at 10:00:40
    const stopTime = new Date('2026-11-12T10:00:40.000Z')
    const bounds = calculateEffectiveSessionBounds({
      start: newStart,
      isPaused: false,
      stopTime,
    })

    // Total running time was 10s (pre-pause) + 20s (post-resume) = 30s
    // Total elapsed wall-clock time was 40s
    // Saved bounds duration must be exactly 30s!
    assert.equal(bounds.durationSeconds, 30)
    assert.equal(bounds.durationMinutes, 1) // 30s rounds to 1m
    assert.equal(bounds.endTime.toISOString(), stopTime.toISOString())
  })

  it('6. page refresh survival: paused timer state rehydrates with correct frozen time', () => {
    // Simulated DB active_timer row loaded after page refresh
    const dbRow = {
      user_id: 'user-abc',
      activity: 'ca',
      subject: 'Current Affairs',
      topic: 'The Hindu Editorial',
      start_time: '2026-11-12T10:00:00.000Z',
      paused_at: '2026-11-12T10:00:45.000Z',
    }

    const rehydratedStart = new Date(dbRow.start_time)
    const rehydratedPausedAt = new Date(dbRow.paused_at)
    const isPaused = Boolean(dbRow.paused_at)

    // User reloads page at 10:05:00 (over 4 minutes later)
    const reloadWallClock = new Date('2026-11-12T10:05:00.000Z')

    const elapsedOnReload = calculateElapsedSeconds({
      start: rehydratedStart,
      isPaused,
      pausedAt: rehydratedPausedAt,
      now: reloadWallClock,
    })

    // Must be frozen at exactly 45 seconds
    assert.equal(elapsedOnReload, 45)
  })
})
