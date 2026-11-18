import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { allocationFor } from '../src/lib/allocation'
import {
  calculateRevisionNextDue as calculateSrsNextDue,
  bucketRevisions,
  daysOverdue,
  type TopicItem,
} from '../src/lib/revisions'
import {
  calculateElapsedSeconds,
  calculateResumedStartTime,
  calculateEffectiveSessionBounds,
} from '../src/lib/focus/timer-logic'
import {
  checkSessionOverlap,
  validateTimeLogSession,
  isEndAfterStart,
} from '../src/lib/focus/time-log-edit'
import {
  getKolkataTodayString,
  getKolkataDateParts,
  isSameKolkataDay,
  getKolkataLeaderboardRanges,
} from '../src/lib/kolkata-date'
import {
  DEFAULT_PTS_REVISION_GAPS,
  calculateRevisionNextDue as calculatePtsNextDue,
  calculateTopicFields,
  computePtsDashboardSummary,
  type PtsCard,
} from '../src/lib/pts'
import { sortUpcomingClasses, compareUpcomingClasses } from '../src/lib/classes/sort-classes'
import { getNotificationPayload } from '../src/lib/utils/notificationHelper'

describe('L1 Unit and Logic Tests (docs/TEST_PLAN.md Section 10.2)', () => {
  // ==========================================
  // Study Allocation Tiers (ALC-001, ALC-002, ALC-003)
  // ==========================================
  describe('Study Allocation Tiers', () => {
    it('ALC-001: Target at 0 class hours returns default tier targets', () => {
      const alloc = allocationFor(0)
      assert.equal(alloc.ca, 2.5)
      assert.equal(alloc.aw, 1.5)
      assert.equal(alloc.rev, 0.5)
      assert.equal(alloc.total, 4.5)
    })

    it('ALC-002: Target at boundary 4 hours applies 4h tier, not 0h tier', () => {
      const alloc = allocationFor(4)
      assert.equal(alloc.ca, 1.5)
      assert.equal(alloc.aw, 1.0)
      assert.equal(alloc.rev, 0.5)
      assert.equal(alloc.total, 3.0)
    })

    it('ALC-003: Target recalculates on attendance change (attended vs missed hours)', () => {
      // 4 hours attended -> 4h tier (3.0h self study)
      const attendedAlloc = allocationFor(4)
      assert.equal(attendedAlloc.total, 3.0)

      // When attendance status toggles from Attended to Missed -> 0h attended -> 0h tier (4.5h self study)
      const missedAlloc = allocationFor(0)
      assert.equal(missedAlloc.total, 4.5)
      assert.notEqual(attendedAlloc.total, missedAlloc.total)
    })
  })

  // ==========================================
  // Focus Timer Math & Session Edits (FOC-001, FOC-002, FOC-003)
  // ==========================================
  describe('Focus Timer & Session Edit Logic', () => {
    it('FOC-001: Pause and resume time math (start, run 60s, pause 30s, resume, stop after 60s more -> logged duration 120s)', () => {
      const t0 = new Date('2026-11-18T10:00:00.000Z')
      const tPlus60s = new Date('2026-11-18T10:01:00.000Z')
      const tResumeAt90s = new Date('2026-11-18T10:01:30.000Z')
      const tStopAt150s = new Date('2026-11-18T10:02:30.000Z')

      // Step 1: Run for 60s then pause
      const elapsedAtPause = calculateElapsedSeconds({
        start: t0,
        isPaused: true,
        pausedAt: tPlus60s,
        now: tPlus60s,
      })
      assert.equal(elapsedAtPause, 60)

      // Step 2: During 30s pause, elapsed stays frozen at 60s
      const elapsedDuringPause = calculateElapsedSeconds({
        start: t0,
        isPaused: true,
        pausedAt: tPlus60s,
        now: tResumeAt90s,
      })
      assert.equal(elapsedDuringPause, 60)

      // Step 3: Resume after 30s pause -> shifted start time
      const resumedStart = calculateResumedStartTime({
        start: t0,
        pausedAt: tPlus60s,
        resumeTime: tResumeAt90s,
      })
      // Start is shifted forward by 30s (the pause duration)
      assert.equal(resumedStart.getTime(), new Date('2026-11-18T10:00:30.000Z').getTime())

      // Step 4: Run 60s more and stop
      const elapsedAtStop = calculateElapsedSeconds({
        start: resumedStart,
        now: tStopAt150s,
      })
      assert.equal(elapsedAtStop, 120)

      const bounds = calculateEffectiveSessionBounds({
        start: resumedStart,
        stopTime: tStopAt150s,
      })
      assert.equal(bounds.durationSeconds, 120)
      assert.equal(bounds.durationMinutes, 2)
    })

    it('FOC-002: Session edit collision rejects overlapping intervals with validation error', () => {
      const existingSessions = [
        {
          id: 'sess-1',
          start_time: '2026-11-18T10:00:00.000Z',
          end_time: '2026-11-18T11:00:00.000Z',
        },
      ]

      // Overlapping session (10:30 to 11:30)
      const overlapResult = validateTimeLogSession({
        id: 'sess-2',
        startTime: '2026-11-18T10:30:00.000Z',
        endTime: '2026-11-18T11:30:00.000Z',
        otherSessions: existingSessions,
      })
      assert.equal(overlapResult.valid, false)
      assert.equal(
        overlapResult.error,
        'Session overlaps with another saved session on this day.'
      )

      // Adjacent session (11:00 to 12:00) does not overlap
      const adjacentResult = validateTimeLogSession({
        id: 'sess-2',
        startTime: '2026-11-18T11:00:00.000Z',
        endTime: '2026-11-18T12:00:00.000Z',
        otherSessions: existingSessions,
      })
      assert.equal(adjacentResult.valid, true)
    })

    it('FOC-003: End time before start time returns validation error', () => {
      const validOrder = isEndAfterStart(
        '2026-11-18T11:00:00.000Z',
        '2026-11-18T10:00:00.000Z'
      )
      assert.equal(validOrder, false)

      const result = validateTimeLogSession({
        startTime: '2026-11-18T11:00:00.000Z',
        endTime: '2026-11-18T10:00:00.000Z',
        otherSessions: [],
      })
      assert.equal(result.valid, false)
      assert.equal(result.error, 'End time must be after start time.')
    })
  })

  // ==========================================
  // Spaced Repetition Logic (REV-001, REV-002, REV-003, REV-004)
  // ==========================================
  describe('Spaced Repetition Intervals & Buckets', () => {
    it('REV-001: Stage progression schedules next due dates at 1, 7, and 30 days', () => {
      const gaps = [1, 7, 30]
      const completedOn = '2026-11-01'

      // Stage 0: Completed on 2026-11-01 -> next due +1 day
      const stage0Due = calculateSrsNextDue(completedOn, [], gaps)
      assert.equal(stage0Due, '2026-11-02')

      // Stage 1: Revision 1 logged on 2026-11-02 -> next due +7 days
      const stage1Due = calculateSrsNextDue(completedOn, ['2026-11-02'], gaps)
      assert.equal(stage1Due, '2026-11-09')

      // Stage 2: Revision 2 logged on 2026-11-09 -> next due +30 days
      const stage2Due = calculateSrsNextDue(
        completedOn,
        ['2026-11-02', '2026-11-09'],
        gaps
      )
      assert.equal(stage2Due, '2026-12-09')

      // Stage 3+: All 3 revisions done -> next due is null
      const stage3Due = calculateSrsNextDue(
        completedOn,
        ['2026-11-02', '2026-11-09', '2026-12-09'],
        gaps
      )
      assert.equal(stage3Due, null)
    })

    it('REV-002: Undo restores previous stage and recalculates previous due date', () => {
      const gaps = [1, 7, 30]
      const completedOn = '2026-11-01'
      const logAfterStage2 = ['2026-11-02', '2026-11-09']

      // Stage 2 next due was 2026-12-09
      assert.equal(
        calculateSrsNextDue(completedOn, logAfterStage2, gaps),
        '2026-12-09'
      )

      // Undoing stage 2 pops the last log entry:
      const restoredLog = logAfterStage2.slice(0, -1)
      assert.deepEqual(restoredLog, ['2026-11-02'])

      // Restored next due date correctly reverts to stage 1 due date
      const restoredDue = calculateSrsNextDue(completedOn, restoredLog, gaps)
      assert.equal(restoredDue, '2026-11-09')
    })

    it('REV-003: Midnight boundary (Asia/Kolkata) partitions 23:59 and 00:01 IST into respective calendar days', () => {
      // 23:59 IST on 2026-11-18 is 18:29 UTC on 2026-11-18
      const d2359IST = new Date('2026-11-18T18:29:00.000Z')
      // 00:01 IST on 2026-11-19 is 18:31 UTC on 2026-11-18 (just 2 minutes later in UTC)
      const d0001IST = new Date('2026-11-18T18:31:00.000Z')

      const dateStr2359 = getKolkataTodayString(d2359IST)
      const dateStr0001 = getKolkataTodayString(d0001IST)

      assert.equal(dateStr2359, '2026-11-18')
      assert.equal(dateStr0001, '2026-11-19')
      assert.notEqual(dateStr2359, dateStr0001)

      assert.equal(isSameKolkataDay(d2359IST, '2026-11-18'), true)
      assert.equal(isSameKolkataDay(d2359IST, '2026-11-19'), false)
      assert.equal(isSameKolkataDay(d0001IST, '2026-11-19'), true)
      assert.equal(isSameKolkataDay(d0001IST, '2026-11-18'), false)
    })

    it('REV-004: Overdue bucket places topics due prior to today exclusively into overdue', () => {
      const todayKolkata = getKolkataTodayString()
      const { year, month, day } = getKolkataDateParts()

      // Calculate a date exactly 2 days ago
      const twoDaysAgo = new Date(Date.UTC(year, month - 1, day - 2))
        .toISOString()
        .slice(0, 10)

      const overdueTopic: TopicItem = {
        id: 'top-overdue',
        topicId: 'top-overdue',
        topic: 'Fundamental Rights Overdue Topic',
        paper: 'GS 2',
        subject: 'Polity',
        completedOn: '2026-10-01',
        revisionLog: [],
        nextDue: twoDaysAgo,
        stage: 0,
      }

      const buckets = bucketRevisions([overdueTopic], 3)
      assert.equal(buckets.overdue.length, 1)
      assert.equal(buckets.dueToday.length, 0)
      assert.equal(buckets.upcoming.length, 0)
      assert.equal(buckets.overdue[0].id, 'top-overdue')
      assert(daysOverdue(overdueTopic) >= 2)
    })
  })

  // ==========================================
  // PTS Revision Gaps & Countdown (PTS-001, PTS-002)
  // ==========================================
  describe('PTS Revision Gaps & Test Countdown', () => {
    it('PTS-001: PTS revision gaps schedule topic revisions at 1, 2, 4, and 7 days', () => {
      assert.deepEqual(DEFAULT_PTS_REVISION_GAPS, [1, 2, 4, 7])

      const doneOn = '2026-11-01'

      // Stage 0: due +1 day
      const due0 = calculatePtsNextDue(doneOn, [], DEFAULT_PTS_REVISION_GAPS)
      assert.equal(due0, '2026-11-02')

      // Stage 1: due +2 days from log[0]
      const due1 = calculatePtsNextDue(doneOn, ['2026-11-02'], DEFAULT_PTS_REVISION_GAPS)
      assert.equal(due1, '2026-11-04')

      // Stage 2: due +4 days from log[1]
      const due2 = calculatePtsNextDue(
        doneOn,
        ['2026-11-02', '2026-11-04'],
        DEFAULT_PTS_REVISION_GAPS
      )
      assert.equal(due2, '2026-11-08')

      // Stage 3: due +7 days from log[2]
      const due3 = calculatePtsNextDue(
        doneOn,
        ['2026-11-02', '2026-11-04', '2026-11-08'],
        DEFAULT_PTS_REVISION_GAPS
      )
      assert.equal(due3, '2026-11-15')

      // Stage 4: all 4 revisions done
      const due4 = calculatePtsNextDue(
        doneOn,
        ['2026-11-02', '2026-11-04', '2026-11-08', '2026-11-15'],
        DEFAULT_PTS_REVISION_GAPS
      )
      assert.equal(due4, null)

      // Verify calculateTopicFields formats status text
      const topicFields = calculateTopicFields(
        {
          id: 'pts-top-1',
          label: 'Modern History Phase 1',
          done: true,
          doneOn,
          revisionLog: ['2026-11-02'],
        },
        false,
        '2026-11-02',
        DEFAULT_PTS_REVISION_GAPS
      )
      assert.equal(topicFields.revisionStage, 1)
      assert.equal(topicFields.totalRevisions, 4)
      assert.equal(topicFields.nextDue, '2026-11-04')
      assert.match(topicFields.statusText, /Rev 2 of 4/)
    })

    it('PTS-002: Countdown to next test scheduled tomorrow shows 1 day remaining', () => {
      const today = '2026-11-18'
      const tomorrow = '2026-11-19'

      const cards: PtsCard[] = [
        {
          id: 'card-next',
          testNo: 'PTS 01',
          title: 'Polity Mock 1',
          type: 'PTS test',
          testDate: tomorrow,
          startTime: null,
          endTime: null,
          covers: [],
          notes: '',
          score: null,
          completed: false,
          cardState: 'upcoming',
          topicsTotal: 1,
          topicsDone: 0,
          progress: 0,
          topics: [],
        },
      ]

      const summary = computePtsDashboardSummary(cards, today)
      assert.equal(summary.nextTestId, 'card-next')
      assert.equal(summary.daysToNextTest, 1)
      assert.equal(summary.totalTests, 1)
      assert.equal(summary.completedTests, 0)
    })
  })

  // ==========================================
  // Classes Sorting (CLS-001)
  // ==========================================
  describe('Classes Sorting Logic', () => {
    it('CLS-001: Upcoming classes are sorted earliest date and time first', () => {
      const classes = [
        { id: '3', class_date: '2026-11-20', start_time: '14:00' },
        { id: '2', class_date: '2026-11-19', start_time: '16:00' },
        { id: '1', class_date: '2026-11-19', start_time: '09:00' },
      ]

      const sorted = sortUpcomingClasses(classes)
      assert.equal(sorted[0].id, '1') // 2026-11-19 09:00
      assert.equal(sorted[1].id, '2') // 2026-11-19 16:00
      assert.equal(sorted[2].id, '3') // 2026-11-20 14:00
    })
  })

  // ==========================================
  // Leaderboard Periods & Notifications (GRP-001, NOT-001)
  // ==========================================
  describe('Leaderboard & Notification Helpers', () => {
    it('GRP-001: Leaderboard periods define daily, weekly (Monday-Sunday), and monthly boundaries', () => {
      // Wednesday, 18 November 2026
      const refDate = new Date('2026-11-18T10:00:00.000Z')
      const ranges = getKolkataLeaderboardRanges(refDate)

      assert.equal(ranges.daily.start, '2026-11-18')
      assert.equal(ranges.daily.end, '2026-11-18')

      // Week should span Monday Nov 16 to Sunday Nov 22
      assert.equal(ranges.weekly.start, '2026-11-16')
      assert.equal(ranges.weekly.end, '2026-11-22')

      // Month should span Nov 1 to Nov 30
      assert.equal(ranges.monthly.start, '2026-11-01')
      assert.equal(ranges.monthly.end, '2026-11-30')
    })

    it('NOT-001: Template variable interpolation replaces count and task_name without braces left', () => {
      const payload = getNotificationPayload('MORNING_REVISION', {
        count: 7,
        task_name: 'Polity Revision',
      })

      assert.doesNotMatch(payload.title, /\{\{.*\}\}/)
      assert.doesNotMatch(payload.body, /\{\{.*\}\}/)
      assert(payload.title.includes('7') || payload.body.includes('7'))
    })
  })
})
