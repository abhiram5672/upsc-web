/**
 * Prelims Test Series (PTS) Types and Data Definitions
 * Corresponding to lib/models/pts_models.dart and supabase/migrations/001_pts_tables.sql
 */

import { getKolkataTodayString } from '@/lib/kolkata-date'

export type PtsTestType =
  | 'PTS test'
  | 'CSAT test'
  | 'Revision (ART)'
  | 'Comprehensive test'
  | 'Mock test'
  | 'Own test'
  | 'PTS'
  | 'CSAT'
  | 'ART'
  | 'COMP'
  | 'MOCK'
  | 'OWN'

export type PtsCardState = 'upcoming' | 'pending' | 'completed'

export interface PtsTopic {
  id: string
  label: string
  done: boolean
  doneOn: string | null
  revisionLog: string[]
  revisionStage: number
  totalRevisions: number
  nextDue: string | null
  statusText: string
  isOverdue: boolean
  isDueToday: boolean
}

export interface PtsCard {
  id: string
  testNo: string
  title: string
  type: string
  testDate: string | null
  startTime: string | null
  endTime: string | null
  covers: string[]
  notes: string
  score: number | null
  completed: boolean
  cardState: PtsCardState
  topicsTotal: number
  topicsDone: number
  progress: number
  topics: PtsTopic[]
}

export interface PtsRevisionItem {
  topicId: string
  topicLabel: string
  testId: string
  testNo: string
  testTitle: string
  testType: string
  testDate?: string | null
  doneOn: string | null
  revisionStage: number
  totalRevisions: number
  nextDue: string | null
  bucket: 'overdue' | 'today' | 'next_7_days'
  daysDiff: number
  revisionLog?: string[]
}

export interface PtsDashboardSummary {
  nextTestId: string | null
  nextTestNo: string | null
  nextTestTitle: string | null
  nextTestDate: string | null
  daysToNextTest: number | null
  overdueCount: number
  dueTodayCount: number
  due7DaysCount: number
  totalTests: number
  completedTests: number
}

export const PTS_TEST_TYPES: { label: string; value: string }[] = [
  { label: 'Exam test', value: 'PTS test' },
  { label: 'CSAT test', value: 'CSAT test' },
  { label: 'Revision (ART)', value: 'Revision (ART)' },
  { label: 'Comprehensive test', value: 'Comprehensive test' },
  { label: 'Mock test', value: 'Mock test' },
  { label: 'Own test', value: 'Own test' },
]

export const DEFAULT_PTS_DASHBOARD: PtsDashboardSummary = {
  nextTestId: null,
  nextTestNo: null,
  nextTestTitle: null,
  nextTestDate: null,
  daysToNextTest: null,
  overdueCount: 0,
  dueTodayCount: 0,
  due7DaysCount: 0,
  totalTests: 0,
  completedTests: 0,
}

export const DEFAULT_PTS_REVISION_GAPS = [1, 2, 4, 7]

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

export function addDaysToDateString(dateStr: string, days: number): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number)
    if (!y || !m || !d) return dateStr
    const dt = new Date(Date.UTC(y, m - 1, d))
    dt.setUTCDate(dt.getUTCDate() + days)
    const yyyy = dt.getUTCFullYear()
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0')
    const dd = String(dt.getUTCDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  } catch {
    return dateStr
  }
}

export function formatDueShort(dateStr: string | null): string {
  if (!dateStr) return ''
  const parts = dateStr.split('-')
  if (parts.length < 3) return dateStr
  const day = parts[2].padStart(2, '0')
  const monthIdx = parseInt(parts[1], 10) - 1
  return `${day} ${MONTH_NAMES[monthIdx] || parts[1]}`
}

export function calculateRevisionNextDue(
  doneOn: string | null,
  log: string[],
  gaps: number[] = DEFAULT_PTS_REVISION_GAPS
): string | null {
  if (!doneOn || !gaps || gaps.length === 0) return null
  const stage = log.length
  if (stage >= gaps.length) return null // All revisions completed
  const gapDays = gaps[stage]
  const baseDate = stage === 0 ? doneOn : log[stage - 1]
  return addDaysToDateString(baseDate, gapDays)
}

export function calculateTopicFields(
  topic: {
    id: string
    label: string
    done: boolean
    doneOn: string | null
    revisionLog: string[]
  },
  isTestCompleted: boolean,
  today: string,
  gaps: number[] = DEFAULT_PTS_REVISION_GAPS
): PtsTopic {
  const isDone = Boolean(topic.done)
  const log = Array.isArray(topic.revisionLog) ? topic.revisionLog.map(String) : []
  const stage = log.length
  const totalRevisions = gaps.length

  let nextDue: string | null = null
  let statusText = 'Not studied'
  let isOverdue = false
  let isDueToday = false

  if (isTestCompleted) {
    statusText = 'Paused, exam completed'
  } else if (!isDone) {
    statusText = 'Not studied'
  } else if (stage >= totalRevisions) {
    statusText = 'All revisions done'
  } else {
    nextDue = calculateRevisionNextDue(topic.doneOn || today, log, gaps)
    if (nextDue) {
      isOverdue = nextDue < today
      isDueToday = nextDue === today
      statusText = `Rev ${stage + 1} of ${totalRevisions}, due ${formatDueShort(nextDue)}`
    }
  }

  return {
    id: String(topic.id),
    label: String(topic.label || ''),
    done: isDone,
    doneOn: topic.doneOn ? String(topic.doneOn) : null,
    revisionLog: log,
    revisionStage: stage,
    totalRevisions,
    nextDue,
    statusText,
    isOverdue,
    isDueToday,
  }
}

export function generateNextTestNo(type: string, existingCards: PtsCard[]): string {
  let prefix = 'PTS'
  if (type === 'Own test' || type === 'OWN') prefix = 'X'
  else if (type === 'CSAT test' || type === 'CSAT') prefix = 'CSAT'
  else if (type === 'Revision (ART)' || type === 'ART') prefix = 'ART'
  else if (type === 'Comprehensive test' || type === 'COMP') prefix = 'COMP'
  else if (type === 'Mock test' || type === 'MOCK') prefix = 'MOCK'

  const pattern = new RegExp(`^${prefix}\\s+(\\d+)$`, 'i')
  let maxNum = 0

  for (const c of existingCards) {
    const match = pattern.exec(c.testNo?.trim() || '')
    if (match) {
      const num = parseInt(match[1], 10)
      if (!isNaN(num) && num > maxNum) {
        maxNum = num
      }
    }
  }

  return `${prefix} ${String(maxNum + 1).padStart(2, '0')}`
}

export interface ExamPausedCheckTarget {
  completed?: boolean | null
  testDate?: string | null
  test_date?: string | null
}

/**
 * Shared rule for paused exam revisions:
 * A revision is paused when the exam is marked completed,
 * or when the exam date is before today in Asia/Kolkata.
 * Used only for revision lists, revision counts, the To-Do list, and the mark-done path.
 * Does NOT alter the Exam page itself.
 */
export function isExamRevisionPaused(
  exam: ExamPausedCheckTarget | null | undefined,
  today: string = getKolkataTodayString()
): boolean {
  if (!exam) return false
  if (Boolean(exam.completed)) return true
  const dateStr = exam.testDate ?? exam.test_date
  if (dateStr && dateStr < today) return true
  return false
}

export function computePtsDashboardSummary(
  cards: PtsCard[],
  today: string
): PtsDashboardSummary {
  let overdueCount = 0
  let dueTodayCount = 0
  let due7DaysCount = 0
  let completedTests = 0
  const totalTests = cards.length

  let nextTest: PtsCard | null = null

  // Single earliest uncompleted test with testDate >= today
  const uncompletedWithDate = cards
    .filter((c) => !c.completed && c.testDate && c.testDate >= today)
    .sort((a, b) => (a.testDate! > b.testDate! ? 1 : a.testDate! < b.testDate! ? -1 : 0))

  if (uncompletedWithDate.length > 0) {
    nextTest = uncompletedWithDate[0]
  }

  for (const card of cards) {
    if (card.completed) {
      completedTests++
    }
    // Paused revisions must not be counted in due targets or dashboard counts
    if (isExamRevisionPaused(card, today)) {
      continue
    }

    for (const tp of card.topics) {
      if (tp.done && tp.nextDue) {
        if (tp.nextDue < today) {
          overdueCount++
        } else if (tp.nextDue === today) {
          dueTodayCount++
        } else {
          try {
            const diffDays = Math.ceil(
              (new Date(tp.nextDue).getTime() - new Date(today).getTime()) / (1000 * 60 * 60 * 24)
            )
            if (diffDays <= 7 && diffDays > 0) {
              due7DaysCount++
            }
          } catch {
            // ignore date parsing error
          }
        }
      }
    }
  }

  let daysToNextTest: number | null = null
  if (nextTest?.testDate) {
    try {
      daysToNextTest = Math.max(
        0,
        Math.ceil(
          (new Date(nextTest.testDate).getTime() - new Date(today).getTime()) / (1000 * 60 * 60 * 24)
        )
      )
    } catch {
      daysToNextTest = null
    }
  }

  return {
    nextTestId: nextTest?.id ?? null,
    nextTestNo: nextTest?.testNo ?? null,
    nextTestTitle: nextTest?.title ?? null,
    nextTestDate: nextTest?.testDate ?? null,
    daysToNextTest,
    overdueCount,
    dueTodayCount,
    due7DaysCount,
    totalTests,
    completedTests,
  }
}

export function computePtsRevisionsDueList(
  cards: PtsCard[],
  today: string
): PtsRevisionItem[] {
  const items: PtsRevisionItem[] = []

  for (const card of cards) {
    if (isExamRevisionPaused(card, today)) continue

    for (const tp of card.topics) {
      if (!tp.done || !tp.nextDue) continue

      let bucket: 'overdue' | 'today' | 'next_7_days' | null = null
      let daysDiff = 0

      try {
        daysDiff = Math.ceil(
          (new Date(tp.nextDue).getTime() - new Date(today).getTime()) / (1000 * 60 * 60 * 24)
        )
      } catch {
        daysDiff = 0
      }

      if (tp.nextDue < today) {
        bucket = 'overdue'
      } else if (tp.nextDue === today) {
        bucket = 'today'
      } else if (daysDiff <= 7 && daysDiff > 0) {
        bucket = 'next_7_days'
      }

      if (bucket) {
        items.push({
          topicId: tp.id,
          topicLabel: tp.label,
          testId: card.id,
          testNo: card.testNo,
          testTitle: card.title,
          testType: card.type,
          testDate: card.testDate,
          doneOn: tp.doneOn,
          revisionStage: tp.revisionStage,
          totalRevisions: tp.totalRevisions,
          nextDue: tp.nextDue,
          bucket,
          daysDiff,
          revisionLog: tp.revisionLog || [],
        })
      }
    }
  }

  // Order: overdue first (most negative daysDiff), then today, then next_7_days ascending
  return items.sort((a, b) => a.daysDiff - b.daysDiff)
}

// ============================================================
// EXAM PASSED NOTICE HELPERS (Browser localStorage)
// ============================================================
export const PTS_EXAM_NOTICE_STORAGE_PREFIX = 'pts_exam_notice_dismissed_'
export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

export function isExamNoticeDismissed(examId: string, nowMs: number = Date.now()): boolean {
  if (typeof window === 'undefined' && typeof localStorage === 'undefined') return false
  try {
    const storage = typeof localStorage !== 'undefined' ? localStorage : window.localStorage
    const val = storage.getItem(`${PTS_EXAM_NOTICE_STORAGE_PREFIX}${examId}`)
    if (!val) return false
    const dismissedAt = Number(val)
    if (isNaN(dismissedAt)) return false
    return nowMs - dismissedAt < SEVEN_DAYS_MS
  } catch {
    return false
  }
}

export function dismissExamNotice(examId: string, nowMs: number = Date.now()): void {
  if (typeof window === 'undefined' && typeof localStorage === 'undefined') return
  try {
    const storage = typeof localStorage !== 'undefined' ? localStorage : window.localStorage
    storage.setItem(`${PTS_EXAM_NOTICE_STORAGE_PREFIX}${examId}`, String(nowMs))
  } catch {
    // ignore storage error
  }
}

export function shouldShowExamPassedNotice(
  card: { id: string; testDate?: string | null; completed?: boolean },
  today: string = getKolkataTodayString(),
  nowMs: number = Date.now()
): boolean {
  if (!card.testDate) return false
  if (card.completed) return false
  if (card.testDate >= today) return false
  if (isExamNoticeDismissed(card.id, nowMs)) return false
  return true
}

