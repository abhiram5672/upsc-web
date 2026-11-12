/**
 * Pure calculation logic for study focus timer (running, paused, resumed, and session stop bounds).
 */

export interface ElapsedSecondsParams {
  start: string | Date
  isPaused?: boolean
  pausedAt?: string | Date | null
  now?: string | Date
}

export interface ResumedStartTimeParams {
  start: string | Date
  pausedAt: string | Date
  resumeTime?: string | Date
}

export interface EffectiveSessionBoundsParams {
  start: string | Date
  isPaused?: boolean
  pausedAt?: string | Date | null
  stopTime?: string | Date
}

export interface EffectiveSessionBounds {
  startTime: Date
  endTime: Date
  durationSeconds: number
  durationMinutes: number
}

/**
 * Calculates current elapsed seconds.
 * If paused, the elapsed duration is frozen at the moment of pause (pausedAt - start).
 * If running, the elapsed duration counts continuously from start to now.
 */
export function calculateElapsedSeconds({
  start,
  isPaused = false,
  pausedAt = null,
  now = new Date(),
}: ElapsedSecondsParams): number {
  const startTime = new Date(start).getTime()
  if (Number.isNaN(startTime)) return 0

  if (isPaused && pausedAt) {
    const pausedTime = new Date(pausedAt).getTime()
    if (!Number.isNaN(pausedTime) && pausedTime >= startTime) {
      return Math.max(0, Math.floor((pausedTime - startTime) / 1000))
    }
  }

  const currentTime = new Date(now).getTime()
  if (Number.isNaN(currentTime) || currentTime < startTime) return 0

  return Math.max(0, Math.floor((currentTime - startTime) / 1000))
}

/**
 * When resuming a paused timer, shifts the start time forward by the exact paused duration.
 * This guarantees: (resumeTime - newStart) === (pausedAt - originalStart),
 * allowing the counter to seamlessly continue from where it was paused.
 */
export function calculateResumedStartTime({
  start,
  pausedAt,
  resumeTime = new Date(),
}: ResumedStartTimeParams): Date {
  const originalStart = new Date(start).getTime()
  const pausedTime = new Date(pausedAt).getTime()
  const resume = new Date(resumeTime).getTime()

  if (
    Number.isNaN(originalStart) ||
    Number.isNaN(pausedTime) ||
    Number.isNaN(resume)
  ) {
    return new Date(start)
  }

  const pausedDurationMs = Math.max(0, resume - pausedTime)
  return new Date(originalStart + pausedDurationMs)
}

/**
 * Calculates the exact session bounds and active duration to record in time_log.
 * If the timer is stopped while currently paused, the end time is set to pausedAt,
 * completely excluding the time elapsed while paused.
 * If stopped while running, end time is set to stopTime (now).
 */
export function calculateEffectiveSessionBounds({
  start,
  isPaused = false,
  pausedAt = null,
  stopTime = new Date(),
}: EffectiveSessionBoundsParams): EffectiveSessionBounds {
  const startTime = new Date(start)
  let endTime: Date

  if (isPaused && pausedAt) {
    endTime = new Date(pausedAt)
  } else {
    endTime = new Date(stopTime)
  }

  const startMs = startTime.getTime()
  const endMs = endTime.getTime()
  const durationMs = Math.max(0, endMs - startMs)
  const durationSeconds = Math.max(0, Math.round(durationMs / 1000))
  const durationMinutes = Math.max(0, Math.round(durationMs / 60000))

  return {
    startTime,
    endTime,
    durationSeconds,
    durationMinutes,
  }
}
