/**
 * Validation and duration recalculation logic for editing saved focus sessions.
 */

export interface SessionTimeBounds {
  id?: string
  startTime: string | Date
  endTime: string | Date
}

export interface ExistingSessionItem {
  id: string
  start_time: string | Date
  end_time: string | Date
}

/**
 * Recalculate duration in minutes and seconds from start and end times.
 */
export function recalculateDuration(
  startTime: string | Date,
  endTime: string | Date
): { durationMinutes: number; durationSeconds: number } {
  const start = new Date(startTime).getTime()
  const end = new Date(endTime).getTime()

  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return { durationMinutes: 0, durationSeconds: 0 }
  }

  const diffMs = end - start
  const durationSeconds = Math.max(0, Math.round(diffMs / 1000))
  const durationMinutes = Math.max(0, Math.round(diffMs / 60000))
  return { durationMinutes, durationSeconds }
}

/**
 * Given a start time and duration in minutes, compute the resulting end time.
 */
export function calculateEndTimeFromDuration(
  startTime: string | Date,
  durationMinutes: number
): Date {
  const start = new Date(startTime).getTime()
  const safeMinutes = Math.max(0, Math.round(durationMinutes))
  return new Date(start + safeMinutes * 60000)
}

/**
 * Check whether end time is strictly after start time.
 */
export function isEndAfterStart(
  startTime: string | Date,
  endTime: string | Date
): boolean {
  const start = new Date(startTime).getTime()
  const end = new Date(endTime).getTime()
  return !Number.isNaN(start) && !Number.isNaN(end) && end > start
}

/**
 * Check whether a session interval [start, end] overlaps with any other saved session on the same day.
 * Two intervals [S1, E1] and [S2, E2] overlap iff S1 < E2 and E1 > S2.
 * Adjacent intervals where E1 == S2 do not overlap.
 */
export function checkSessionOverlap(
  session: SessionTimeBounds,
  otherSessions: ExistingSessionItem[]
): boolean {
  const sStart = new Date(session.startTime).getTime()
  const sEnd = new Date(session.endTime).getTime()

  if (Number.isNaN(sStart) || Number.isNaN(sEnd) || sEnd <= sStart) {
    return false
  }

  return otherSessions.some((other) => {
    if (session.id && other.id === session.id) return false

    const oStart = new Date(other.start_time).getTime()
    const oEnd = new Date(other.end_time).getTime()

    if (Number.isNaN(oStart) || Number.isNaN(oEnd) || oEnd <= oStart) {
      return false
    }

    return sStart < oEnd && sEnd > oStart
  })
}

/**
 * Validate session time bounds:
 * 1. Valid dates
 * 2. End strictly after start
 * 3. No overlap with another saved session on the same day (excluding itself)
 */
export function validateTimeLogSession({
  id,
  startTime,
  endTime,
  otherSessions,
}: {
  id?: string
  startTime: string | Date
  endTime: string | Date
  otherSessions: ExistingSessionItem[]
}): { valid: boolean; error?: string } {
  const start = new Date(startTime).getTime()
  const end = new Date(endTime).getTime()

  if (Number.isNaN(start) || Number.isNaN(end)) {
    return { valid: false, error: 'Invalid start or end time.' }
  }

  if (end <= start) {
    return { valid: false, error: 'End time must be after start time.' }
  }

  const overlaps = checkSessionOverlap({ id, startTime, endTime }, otherSessions)
  if (overlaps) {
    return {
      valid: false,
      error: 'Session overlaps with another saved session on this day.',
    }
  }

  return { valid: true }
}

/**
 * Convert a Date to HH:mm string in 24h format.
 */
export function dateToTimeString(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

/**
 * Clone a base Date and update its local hours and minutes based on HH:mm string.
 */
export function updateDateWithTimeString(baseDate: Date, timeStr: string): Date {
  const [hStr, mStr] = timeStr.split(':')
  const newDate = new Date(baseDate.getTime())
  const hours = parseInt(hStr, 10)
  const minutes = parseInt(mStr, 10)

  if (!Number.isNaN(hours) && !Number.isNaN(minutes)) {
    newDate.setHours(hours, minutes, 0, 0)
  }

  return newDate
}
