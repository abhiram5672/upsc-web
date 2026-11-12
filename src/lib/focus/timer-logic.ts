/**
 * Core stopwatch calculations for pause, resume, elapsed time, and session bounding.
 * Pure functions: safe for both client and unit test environments.
 */

export interface ElapsedSecondsParams {
  start: Date
  isPaused?: boolean
  pausedAt?: Date | null
  now?: Date
}

export interface ResumedStartTimeParams {
  start: Date
  pausedAt: Date
  resumeTime?: Date
}

export interface EffectiveSessionBoundsParams {
  start: Date
  isPaused?: boolean
  pausedAt?: Date | null
  stopTime?: Date
}

export interface EffectiveSessionBounds {
  startTime: Date
  endTime: Date
  durationSeconds: number
  durationMinutes: number
}

/**
 * Calculates the current active elapsed seconds for a timer.
 * If paused, the counter is frozen at (pausedAt - start).
 * If running, the counter is (now - start).
 */
export function calculateElapsedSeconds({
  start,
  isPaused = false,
  pausedAt = null,
  now = new Date(),
}: ElapsedSecondsParams): number {
  if (!start) return 0

  if (isPaused && pausedAt) {
    const elapsedMs = Math.max(0, pausedAt.getTime() - start.getTime())
    return Math.floor(elapsedMs / 1000)
  }

  const elapsedMs = Math.max(0, now.getTime() - start.getTime())
  return Math.floor(elapsedMs / 1000)
}

/**
 * Calculates the new start_time for an active timer upon resume.
 * Shifts start_time forward by the duration the timer was paused.
 * Formula: new_start = start + (resumeTime - pausedAt).
 */
export function calculateResumedStartTime({
  start,
  pausedAt,
  resumeTime = new Date(),
}: ResumedStartTimeParams): Date {
  const pausedDurationMs = Math.max(0, resumeTime.getTime() - pausedAt.getTime())
  return new Date(start.getTime() + pausedDurationMs)
}

/**
 * Calculates the final session bounds when stopping a timer.
 * If stopped while paused, the session ends at pausedAt, not stopTime.
 * If stopped while running, the session ends at stopTime.
 */
export function calculateEffectiveSessionBounds({
  start,
  isPaused = false,
  pausedAt = null,
  stopTime = new Date(),
}: EffectiveSessionBoundsParams): EffectiveSessionBounds {
  const endTime = isPaused && pausedAt ? pausedAt : stopTime
  const durationMs = Math.max(0, endTime.getTime() - start.getTime())
  const durationSeconds = Math.round(durationMs / 1000)
  const durationMinutes = Math.round(durationMs / 60000)

  return {
    startTime: start,
    endTime,
    durationSeconds,
    durationMinutes,
  }
}
