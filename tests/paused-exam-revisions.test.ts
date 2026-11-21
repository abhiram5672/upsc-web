import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert'
import {
  isExamRevisionPaused,
  computePtsRevisionsDueList,
  computePtsDashboardSummary,
  shouldShowExamPassedNotice,
  isExamNoticeDismissed,
  dismissExamNotice,
  type PtsCard,
} from '../src/lib/pts'
import { translateError } from '../src/lib/errors/translate-error'
import { getKolkataTodayString } from '../src/lib/kolkata-date'

describe('PTS-PAUSED: Shared Rule & Revision Filtering', () => {
  const today = '2026-11-06'

  it('1. isExamRevisionPaused identifies completed and past-exam cards as paused', () => {
    // Explicitly completed -> paused regardless of date
    assert.strictEqual(isExamRevisionPaused({ completed: true, testDate: '2026-11-20' }, today), true)
    assert.strictEqual(isExamRevisionPaused({ completed: true, testDate: null }, today), true)

    // Past exam date (before today in Asia/Kolkata) -> paused
    assert.strictEqual(isExamRevisionPaused({ completed: false, testDate: '2026-11-05' }, today), true)
    assert.strictEqual(isExamRevisionPaused({ completed: false, test_date: '2026-11-01' }, today), true)

    // Future exam date -> not paused
    assert.strictEqual(isExamRevisionPaused({ completed: false, testDate: '2026-11-10' }, today), false)
    assert.strictEqual(isExamRevisionPaused({ completed: false, test_date: '2026-11-07' }, today), false)

    // Exam on today itself -> not paused
    assert.strictEqual(isExamRevisionPaused({ completed: false, testDate: '2026-11-06' }, today), false)

    // No exam date and not completed -> not paused
    assert.strictEqual(isExamRevisionPaused({ completed: false, testDate: null }, today), false)
    assert.strictEqual(isExamRevisionPaused(null, today), false)
  })

  it('2. past-exam revision is hidden from Revise and Today revision lists and targets', () => {
    const cards: PtsCard[] = [
      {
        id: 'past-exam-1',
        testNo: 'PTS 01',
        title: 'Polity Past Exam',
        type: 'PTS test',
        testDate: '2026-11-04', // In the past relative to today (2026-11-06)
        startTime: null,
        endTime: null,
        covers: [],
        notes: '',
        score: null,
        completed: false, // Not manually completed, but exam date has passed
        cardState: 'pending',
        topicsTotal: 1,
        topicsDone: 1,
        progress: 1.0,
        topics: [
          {
            id: 'tp-past',
            label: 'Constitution Preamble',
            done: true,
            doneOn: '2026-11-05',
            revisionLog: [],
            revisionStage: 0,
            totalRevisions: 4,
            nextDue: '2026-11-06', // Due today!
            statusText: 'Rev 1 of 4',
            isOverdue: false,
            isDueToday: true,
          },
        ],
      },
    ]

    // 1. Revision list for Revise and Today must be empty (past exam topics excluded)
    const dueList = computePtsRevisionsDueList(cards, today)
    assert.strictEqual(dueList.length, 0, 'Past-exam revisions must not appear in revisions due list')

    // 2. Targets on Today page (dueTodayCount / overdueCount) must not count past-exam revisions
    const summary = computePtsDashboardSummary(cards, today)
    assert.strictEqual(summary.dueTodayCount, 0, 'Past-exam revisions must not count towards dueTodayCount')
    assert.strictEqual(summary.overdueCount, 0, 'Past-exam revisions must not count towards overdueCount')
  })

  it('3. future-exam revision still shows in revision lists and targets', () => {
    const cards: PtsCard[] = [
      {
        id: 'future-exam-1',
        testNo: 'PTS 02',
        title: 'Economy Upcoming',
        type: 'PTS test',
        testDate: '2026-11-15', // In the future
        startTime: null,
        endTime: null,
        covers: [],
        notes: '',
        score: null,
        completed: false,
        cardState: 'upcoming',
        topicsTotal: 1,
        topicsDone: 1,
        progress: 1.0,
        topics: [
          {
            id: 'tp-future',
            label: 'Fiscal Policy',
            done: true,
            doneOn: '2026-11-05',
            revisionLog: [],
            revisionStage: 0,
            totalRevisions: 4,
            nextDue: '2026-11-06', // Due today
            statusText: 'Rev 1 of 4',
            isOverdue: false,
            isDueToday: true,
          },
        ],
      },
    ]

    const dueList = computePtsRevisionsDueList(cards, today)
    assert.strictEqual(dueList.length, 1, 'Future-exam revisions must show in revisions due list')
    assert.strictEqual(dueList[0].topicId, 'tp-future')
    assert.strictEqual(dueList[0].bucket, 'today')

    const summary = computePtsDashboardSummary(cards, today)
    assert.strictEqual(summary.dueTodayCount, 1, 'Future-exam revisions must be counted in dueTodayCount')
  })

  it('4. marking done on a paused item shows clear message instead of generic error', () => {
    // 1. App-raised Error when marking done on paused revision
    const appErr = new Error('This exam is over, so this revision is paused.')
    const translatedApp = translateError(appErr, 'complete exam revision')
    assert.strictEqual(
      translatedApp.message,
      'This exam is over, so this revision is paused.',
      'Must translate application paused error to clear user message'
    )

    // 2. Database exception when test is marked completed
    const dbErr = new Error('Cannot revise topic: test is marked as completed.')
    const translatedDb = translateError(dbErr, 'complete exam revision')
    assert.strictEqual(
      translatedDb.message,
      'This exam is over, so this revision is paused.',
      'Must translate DB completed error to clear user message'
    )
  })

  it('5. app and database use the same "today" in Asia/Kolkata near midnight', () => {
    // In PostgreSQL: public.user_today() = (timezone('Asia/Kolkata', now()))::date
    // In UTC timestamp arithmetic, Asia/Kolkata is strictly UTC + 5h30m (+19800 seconds) without daylight saving time.
    const simulatePgUserToday = (date: Date): string => {
      const kolkataTimeMs = date.getTime() + (5 * 60 + 30) * 60 * 1000
      const kolkataDate = new Date(kolkataTimeMs)
      return kolkataDate.toISOString().slice(0, 10)
    }

    const testEdgeCases = [
      // 1. One second before midnight IST (18:29:59 UTC on 2026-11-06 -> 23:59:59 IST on 2026-11-06)
      new Date('2026-11-06T18:29:59.000Z'),
      // 2. Exact midnight IST (18:30:00 UTC on 2026-11-06 -> 00:00:00 IST on 2026-11-07)
      new Date('2026-11-06T18:30:00.000Z'),
      // 3. One second after midnight IST (18:30:01 UTC on 2026-11-06 -> 00:00:01 IST on 2026-11-07)
      new Date('2026-11-06T18:30:01.000Z'),
      // 4. One second before midnight UTC (23:59:59 UTC on 2026-11-06 -> 05:29:59 IST on 2026-11-07)
      new Date('2026-11-06T23:59:59.000Z'),
      // 5. Exact midnight UTC (00:00:00 UTC on 2026-11-07 -> 05:30:00 IST on 2026-11-07)
      new Date('2026-11-07T00:00:00.000Z'),
    ]

    for (const testInstant of testEdgeCases) {
      const appToday = getKolkataTodayString(testInstant)
      const dbToday = simulatePgUserToday(testInstant)
      assert.strictEqual(
        appToday,
        dbToday,
        `App and DB must yield identical date for ${testInstant.toISOString()} (App: ${appToday}, DB: ${dbToday})`
      )
    }
  })

  describe('Exam page passed-exam notice', () => {
    const memoryStorage = new Map<string, string>()
    const mockLocalStorage = {
      getItem: (key: string) => memoryStorage.get(key) ?? null,
      setItem: (key: string, val: string) => {
        memoryStorage.set(key, String(val))
      },
      removeItem: (key: string) => {
        memoryStorage.delete(key)
      },
      clear: () => {
        memoryStorage.clear()
      },
    }

    const originalLocalStorage = (globalThis as unknown as { localStorage?: unknown }).localStorage
    const originalWindow = (globalThis as unknown as { window?: unknown }).window

    beforeEach(() => {
      memoryStorage.clear()
      ;(globalThis as unknown as { localStorage: unknown }).localStorage = mockLocalStorage
      ;(globalThis as unknown as { window: unknown }).window = { localStorage: mockLocalStorage }
    })

    afterEach(() => {
      ;(globalThis as unknown as { localStorage: unknown }).localStorage = originalLocalStorage
      ;(globalThis as unknown as { window: unknown }).window = originalWindow
    })

    it('6. notice appears for past not-completed exam, and does not appear for future, empty date, or completed exam', () => {
      const now = Date.now()

      // Past not-completed exam: should show notice
      const pastExam = { id: 'exam-past-1', testDate: '2026-11-04', completed: false }
      assert.strictEqual(shouldShowExamPassedNotice(pastExam, today, now), true)

      // Future exam: should NOT show notice
      const futureExam = { id: 'exam-future-1', testDate: '2026-11-10', completed: false }
      assert.strictEqual(shouldShowExamPassedNotice(futureExam, today, now), false)

      // Today exam: should NOT show notice (date has not passed yet)
      const todayExam = { id: 'exam-today-1', testDate: '2026-11-06', completed: false }
      assert.strictEqual(shouldShowExamPassedNotice(todayExam, today, now), false)

      // Empty / null date: should NOT show notice
      const emptyDateExam = { id: 'exam-empty-date', testDate: null, completed: false }
      assert.strictEqual(shouldShowExamPassedNotice(emptyDateExam, today, now), false)
      const undefinedDateExam = { id: 'exam-undef-date', completed: false }
      assert.strictEqual(shouldShowExamPassedNotice(undefinedDateExam, today, now), false)

      // Completed exam (even if date passed): should NOT show notice
      const completedExam = { id: 'exam-completed', testDate: '2026-11-04', completed: true }
      assert.strictEqual(shouldShowExamPassedNotice(completedExam, today, now), false)
    })

    it('7. "Mark as completed" marks exam completed and removes notice', () => {
      const now = Date.now()
      const exam = { id: 'exam-toggle', testDate: '2026-11-01', completed: false }

      // Before marking completed: notice shows
      assert.strictEqual(shouldShowExamPassedNotice(exam, today, now), true)

      // Simulate "Mark as completed" action
      exam.completed = true

      // After marking completed: notice is removed
      assert.strictEqual(shouldShowExamPassedNotice(exam, today, now), false)
    })

    it('8. "Not yet" hides the notice and it returns after 7 days', () => {
      const examId = 'exam-hide-test'
      const exam = { id: examId, testDate: '2026-11-01', completed: false }
      const startTime = new Date('2026-11-06T10:00:00Z').getTime()

      // Initially notice shows
      assert.strictEqual(shouldShowExamPassedNotice(exam, today, startTime), true)

      // User clicks "Not yet"
      dismissExamNotice(examId, startTime)
      assert.strictEqual(isExamNoticeDismissed(examId, startTime), true)

      // Notice is hidden immediately
      assert.strictEqual(shouldShowExamPassedNotice(exam, today, startTime), false)

      // 3 days later: still hidden
      const day3 = startTime + 3 * 24 * 60 * 60 * 1000
      assert.strictEqual(isExamNoticeDismissed(examId, day3), true)
      assert.strictEqual(shouldShowExamPassedNotice(exam, today, day3), false)

      // 6 days and 23 hours later: still hidden
      const day6point9 = startTime + (7 * 24 * 60 * 60 * 1000 - 1000)
      assert.strictEqual(isExamNoticeDismissed(examId, day6point9), true)
      assert.strictEqual(shouldShowExamPassedNotice(exam, today, day6point9), false)

      // Exactly 7 days later or more: notice returns
      const day7plus = startTime + 7 * 24 * 60 * 60 * 1000 + 1000
      assert.strictEqual(isExamNoticeDismissed(examId, day7plus), false)
      assert.strictEqual(shouldShowExamPassedNotice(exam, today, day7plus), true)
    })
  })
})
