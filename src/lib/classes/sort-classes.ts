/**
 * Utilities for sorting and partitioning classes into Upcoming and Past lists.
 */

/**
 * Normalizes a time string to HH:MM format for stable chronological sorting.
 * If time is empty, missing, invalid, or out of 24h range, returns '00:00' without throwing.
 */
export function normalizeTimeString(time?: string | null): string {
  if (!time || typeof time !== 'string') {
    return '00:00'
  }
  const trimmed = time.trim()
  if (!trimmed) {
    return '00:00'
  }

  // Support 12-hour AM/PM formats, e.g. "9:00 AM", "02:30 PM"
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)$/i)
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10)
    const minutes = parseInt(ampmMatch[2], 10)
    const isPm = ampmMatch[3].toLowerCase() === 'pm'
    if (isNaN(hours) || isNaN(minutes) || minutes < 0 || minutes > 59 || hours < 1 || hours > 12) {
      return '00:00'
    }
    if (isPm && hours < 12) hours += 12
    if (!isPm && hours === 12) hours = 0
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
  }

  // Support 24-hour HH:MM or HH:MM:SS format
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (!match) {
    return '00:00'
  }
  const hours = parseInt(match[1], 10)
  const minutes = parseInt(match[2], 10)
  if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return '00:00'
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

/**
 * Checks whether a class belongs to Upcoming (today or later).
 */
export function isUpcomingClass(
  classItem: { class_date?: string | null },
  todayStr: string
): boolean {
  return (classItem.class_date || '') >= todayStr
}

/**
 * Checks whether a class belongs to Past (before today).
 */
export function isPastClass(
  classItem: { class_date?: string | null },
  todayStr: string
): boolean {
  return (classItem.class_date || '') < todayStr
}

/**
 * Stable comparator for Upcoming Classes:
 * 1. class_date ascending (earliest first)
 * 2. start_time ascending (earlier first within the same date)
 */
export function compareUpcomingClasses<
  T extends { class_date?: string | null; start_time?: string | null }
>(a: T, b: T): number {
  const dateA = a.class_date || ''
  const dateB = b.class_date || ''
  if (dateA !== dateB) {
    return dateA < dateB ? -1 : 1
  }
  const timeA = normalizeTimeString(a.start_time)
  const timeB = normalizeTimeString(b.start_time)
  if (timeA !== timeB) {
    return timeA < timeB ? -1 : 1
  }
  return 0
}

/**
 * Stable comparator for Past Classes:
 * 1. class_date descending (most recent past first)
 * 2. start_time descending (later start time first within the same date)
 */
export function comparePastClasses<
  T extends { class_date?: string | null; start_time?: string | null }
>(a: T, b: T): number {
  const dateA = a.class_date || ''
  const dateB = b.class_date || ''
  if (dateA !== dateB) {
    return dateA > dateB ? -1 : 1
  }
  const timeA = normalizeTimeString(a.start_time)
  const timeB = normalizeTimeString(b.start_time)
  if (timeA !== timeB) {
    return timeA > timeB ? -1 : 1
  }
  return 0
}

/**
 * Sorts upcoming classes in ascending order by class_date, then start_time.
 */
export function sortUpcomingClasses<
  T extends { class_date?: string | null; start_time?: string | null }
>(classes: T[]): T[] {
  return [...classes].sort(compareUpcomingClasses)
}

/**
 * Sorts past classes in descending order by class_date, then start_time.
 */
export function sortPastClasses<
  T extends { class_date?: string | null; start_time?: string | null }
>(classes: T[]): T[] {
  return [...classes].sort(comparePastClasses)
}

/**
 * Partitions and sorts classes into Upcoming (today or later) and Past (before today).
 * Ensures every class appears in exactly one list.
 */
export function partitionClasses<
  T extends { class_date?: string | null; start_time?: string | null }
>(
  classes: T[],
  todayStr: string
): { upcoming: T[]; past: T[] } {
  const upcoming: T[] = []
  const past: T[] = []

  for (const item of classes) {
    if (isUpcomingClass(item, todayStr)) {
      upcoming.push(item)
    } else {
      past.push(item)
    }
  }

  return {
    upcoming: sortUpcomingClasses(upcoming),
    past: sortPastClasses(past),
  }
}

/**
 * Returns trigger styling classes for class status dropdowns,
 * matching the color scheme used in Today page's classes card.
 */
export function getClassStatusTriggerStyle(status: string): string {
  switch (status) {
    case 'Attended':
      return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:border-emerald-500/50'
    case 'Pending':
      return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:border-amber-500/50'
    case 'Missed':
      return 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 hover:border-red-500/50'
    case 'Watch again':
    case 'Cancelled':
    default:
      return 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/20 hover:border-slate-500/40'
  }
}

