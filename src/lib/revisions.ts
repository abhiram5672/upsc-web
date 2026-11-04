import { getKolkataDateParts, getKolkataTodayString } from './kolkata-date'
import { addDaysToDateString } from './pts'

export interface RevisionItem {
  id: string
  topicId: string
  subtopicId?: string
  isSubtopic?: boolean
  title?: string
  topic: string
  paper: string
  subject: string
  archived?: boolean
  completedOn: string | null
  revisionLog: string[]
  nextDue: string | null
  manualDone?: boolean
  stage: number
}

// Backwards compatibility alias
export type TopicItem = RevisionItem

export interface RevisionBuckets {
  overdue: RevisionItem[]
  dueToday: RevisionItem[]
  upcoming: RevisionItem[]
}

/**
 * Calculates next due date for a topic based on settings revision gaps.
 * E.g., gaps = [1, 7, 30]
 * Stage 0 -> completedOn + 1 day
 * Stage 1 -> log[0] + 7 days
 * Stage 2 -> log[1] + 30 days
 * Stage 3+ -> null (all revisions done)
 */
export function calculateRevisionNextDue(
  completedOn: string | null,
  revisionLog: string[] = [],
  gaps: number[] = [1, 7, 30]
): string | null {
  if (!completedOn || !gaps || gaps.length === 0) return null
  const stage = revisionLog.length
  if (stage >= gaps.length) return null
  const gapDays = gaps[stage]
  const baseDate = stage === 0 ? completedOn : revisionLog[stage - 1]
  return addDaysToDateString(baseDate, gapDays)
}

function parseDateOnly(dateStr: string): { year: number; month: number; day: number } {
  const parts = dateStr.split('T')[0].split('-').map(Number)
  return { year: parts[0], month: parts[1], day: parts[2] }
}

function toEpochDays(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000)
}

/**
 * Ported from Dart function: bucketRevisions(List<Topic> topics, int totalGaps)
 * in lib/core/revision_logic.dart
 *
 * Uses Asia/Kolkata timezone to determine today and the 7-day upcoming window.
 */
export function bucketRevisions(topics: TopicItem[], totalGaps: number): RevisionBuckets {
  const nowParts = getKolkataDateParts()
  const todayDays = toEpochDays(nowParts.year, nowParts.month, nowParts.day)
  const weekAheadDays = todayDays + 7

  const overdue: TopicItem[] = []
  const dueToday: TopicItem[] = []
  const upcoming: TopicItem[] = []

  for (const t of topics) {
    if (t.archived || !t.completedOn || !t.nextDue) continue
    if (t.stage >= totalGaps) continue

    const dueParts = parseDateOnly(t.nextDue)
    const dueDays = toEpochDays(dueParts.year, dueParts.month, dueParts.day)

    if (dueDays < todayDays) {
      overdue.push(t)
    } else if (dueDays === todayDays) {
      dueToday.push(t)
    } else if (dueDays <= weekAheadDays) {
      upcoming.push(t)
    }
  }

  overdue.sort((a, b) => (a.nextDue || '').localeCompare(b.nextDue || ''))
  upcoming.sort((a, b) => (a.nextDue || '').localeCompare(b.nextDue || ''))

  return { overdue, dueToday, upcoming }
}

/**
 * Ported from Dart function: daysOverdue(Topic t)
 * in lib/core/revision_logic.dart
 *
 * Returns positive integer for overdue days in Asia/Kolkata.
 */
export function daysOverdue(t: TopicItem): number {
  if (!t.nextDue) return 0
  const nowParts = getKolkataDateParts()
  const todayDays = toEpochDays(nowParts.year, nowParts.month, nowParts.day)
  const dueParts = parseDateOnly(t.nextDue)
  const dueDays = toEpochDays(dueParts.year, dueParts.month, dueParts.day)
  return todayDays - dueDays
}
