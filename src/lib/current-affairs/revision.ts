import {
  getKolkataTodayString,
  getKolkataTomorrowString,
} from '../kolkata-date'

const DAY_MS = 86_400_000

/**
 * Exact spacing gaps from Revizora_CA_v19.html line 84.
 */
export const CA_REVIEW_GAPS = [1, 2, 4, 8, 15, 30, 30, 90] as const

/**
 * Exact recall grade labels from Revizora_CA_v19.html line 84.
 */
export const CA_REVIEW_GRADES = ['Forgot', 'Hard', 'Good', 'Easy'] as const

export type CaReviewGrade = 0 | 1 | 2 | 3

/**
 * Exact event tuple shape written by rateRecall (Revizora_CA_v19.html line 107):
 * [dateStringYYYYMMDD, gradeNumber]
 */
export type CaReviewEvent = [string, CaReviewGrade]

export interface CaUserProgress {
  topic_id: number
  read_on: string | null
  saved: boolean
  note: string
  last_viewed_at: string | null
}

export interface CaUserReview {
  topic_id: number
  level: number
  due_on: string
  events: CaReviewEvent[]
}

export type CaPlanKind = 'fixed' | 'deadline'

export interface CaUserSettings {
  plan_kind: CaPlanKind
  plan_num: number
  plan_date: string | null
  last_topic_id: number | null
}

export const DEFAULT_CA_SETTINGS: CaUserSettings = {
  plan_kind: 'fixed',
  plan_num: 15,
  plan_date: null,
  last_topic_id: null,
}

/**
 * Exact confirmation copy when undoing reading on a topic with revision history
 * (Revizora_CA_v19.html line 186).
 */
export const CA_UNDO_READ_CONFIRM_MESSAGE =
  "Undo reading and remove this topic's revision history?"

/**
 * Pure date addition on a YYYY-MM-DD calendar date (matching `after` on line 82).
 */
export function addCaDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1, day + days))
  return d.toISOString().slice(0, 10)
}

/**
 * Inclusive days left until a deadline date (matching `days` in statusDay, line 131).
 */
export function getCaDaysLeft(planDate: string, today: string): number {
  return 1 + Math.round((Date.parse(planDate) - Date.parse(today)) / DAY_MS)
}

/**
 * Formats YYYY-MM-DD as "28 Dec 2026" without local timezone drift
 * (matching `dateLabel` on line 93).
 */
export function formatCaReviewDate(dateStr: string): string {
  return new Date(`${dateStr}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Pure scheduling function matching `schedule(r, g)` in Revizora_CA_v19.html (lines 94–97).
 */
export function nextReviewAfterRating(
  level: number,
  grade: CaReviewGrade,
  today: string = getKolkataTodayString()
): { level: number; dueOn: string } {
  const clampedLevel = Math.max(0, Math.min(7, Math.trunc(level)))
  const bump = [0, 0, 1, 2][grade]
  const nextLevel = grade === 0 ? 0 : Math.min(7, clampedLevel + bump)
  const gap =
    grade === 1
      ? Math.max(1, Math.ceil(CA_REVIEW_GAPS[Math.min(7, nextLevel + 1)] / 2))
      : CA_REVIEW_GAPS[nextLevel]

  return {
    level: nextLevel,
    dueOn: addCaDays(today, gap),
  }
}

/**
 * Initial review record created when marking a topic as read
 * (matching `initReviews` in Revizora_CA_v19.html lines 85–88).
 */
export function markRead(today: string = getKolkataTodayString()): {
  level: number
  dueOn: string
  events: CaReviewEvent[]
} {
  return {
    level: 0,
    dueOn: getKolkataTomorrowString(today),
    events: [],
  }
}

/**
 * Returns reviews due on or before today, sorted by due_on ascending,
 * then by topic_id ascending.
 */
export function dueQueue<T extends { topic_id: number; due_on: string }>(
  reviews: readonly T[],
  today: string = getKolkataTodayString()
): T[] {
  return reviews
    .filter((r) => r.due_on <= today)
    .sort((a, b) => a.due_on.localeCompare(b.due_on) || a.topic_id - b.topic_id)
}

/**
 * Checks whether a review already has a rating recorded on `today`.
 */
export function hasBeenRatedToday(
  review: { events: readonly CaReviewEvent[] },
  today: string = getKolkataTodayString()
): boolean {
  return review.events.some(([date]) => date === today)
}

/**
 * Computes today's reading target following `statusDay` in Revizora_CA_v19.html
 * (lines 130–137).
 */
export function dailyTarget(
  settings: Pick<CaUserSettings, 'plan_kind' | 'plan_num' | 'plan_date'>,
  unreadCount: number,
  daysLeft: number | null,
  today: string = getKolkataTodayString(),
  readToday: number = 0
): number {
  const pool = Math.max(0, readToday) + Math.max(0, unreadCount)
  if (settings.plan_kind === 'fixed') {
    return Math.min(pool, Math.max(1, settings.plan_num))
  }

  const effectiveDays =
    daysLeft !== null
      ? daysLeft
      : settings.plan_date
      ? getCaDaysLeft(settings.plan_date, today)
      : 1

  return Math.min(pool, Math.ceil(pool / Math.max(1, effectiveDays)))
}

export interface CaStatusDay {
  today: string
  readToday: number
  unreadCount: number
  target: number
  remaining: number
  endDate: string
  late: boolean
}

/**
 * Full daily status matching `statusDay()` in Revizora_CA_v19.html (lines 130–137).
 */
export function getCaStatusDay(params: {
  settings: Pick<CaUserSettings, 'plan_kind' | 'plan_num' | 'plan_date'>
  totalTopics: number
  readCount: number
  readToday: number
  today?: string
}): CaStatusDay {
  const today = params.today ?? getKolkataTodayString()
  const unreadCount = Math.max(0, params.totalTopics - params.readCount)
  const days =
    params.settings.plan_kind === 'deadline' && params.settings.plan_date
      ? getCaDaysLeft(params.settings.plan_date, today)
      : 0

  const target = dailyTarget(
    params.settings,
    unreadCount,
    params.settings.plan_kind === 'deadline' ? days : null,
    today,
    params.readToday
  )

  const remaining = Math.max(0, target - params.readToday)
  const endDate =
    unreadCount === 0
      ? today
      : params.settings.plan_kind === 'deadline' && params.settings.plan_date
      ? params.settings.plan_date
      : addCaDays(
          today,
          Math.ceil(Math.max(0, unreadCount - remaining) / Math.max(1, params.settings.plan_num))
        )

  return {
    today,
    readToday: params.readToday,
    unreadCount,
    target,
    remaining,
    endDate,
    late:
      params.settings.plan_kind === 'deadline' &&
      Boolean(params.settings.plan_date) &&
      days < 1 &&
      unreadCount > 0,
  }
}
