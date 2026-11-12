import { describe, it } from 'node:test'
import assert from 'node:assert'
import {
  checkAndSendRevisionDueTomorrow,
  checkAndSendTestReminder1Day,
  checkAndSendSyllabusMilestones,
  checkAndSendNcertProgress,
} from '../src/app/api/notifications/cron/route'
import { DEFAULT_APP_SETTINGS, type AppSettings } from '../src/lib/settings'
import { getNotificationPayload } from '../src/lib/utils/notificationHelper'
import type { SupabaseClient } from '@supabase/supabase-js'

interface MockDataOptions {
  topics?: Array<{
    id: string
    user_id?: string
    topic?: string
    subject?: string
    paper?: string
    next_due?: string | null
    archived?: boolean
    completed_on?: string | null
    manual_done?: boolean
  }>
  subtopics?: Array<{
    id: string
    name: string
    next_due?: string | null
    done?: boolean
    archived?: boolean
  }>
  ptsTests?: Array<{
    id: string
    user_id?: string
    test_no: number
    title: string
    test_date: string
    completed: boolean
  }>
  ncertChapters?: Array<{
    id: string
    user_id?: string
    class_level: string
    subject: string
    chapter_no: number
    done: boolean
  }>
  existingNotifications?: Array<{
    id: string
    user_id?: string
    created_at: string
    type: string
    title?: string
    body?: string
    action_route?: string
  }>
}

function createQueryChain(data: Record<string, unknown>[]) {
  const chain: Record<string, unknown> = {
    eq(col: string, val: unknown) {
      const filtered = data.filter((row) => {
        if (col === 'topics.user_id') return true
        if (col === 'topics.archived') return (row['topics.archived'] ?? row.archived ?? false) === val
        return row[col] === val
      })
      return createQueryChain(filtered)
    },
    not(col: string) {
      const filtered = data.filter((row) => row[col] != null)
      return createQueryChain(filtered)
    },
    order() {
      return chain
    },
    limit() {
      return chain
    },
    then(resolve: (res: { data: Record<string, unknown>[]; error: null }) => void) {
      resolve({ data, error: null })
    },
  }
  return chain
}

function createGroup2MockSupabase(options: MockDataOptions) {
  const inserted: Array<Record<string, unknown>> = []

  const mockClient = {
    from(table: string) {
      if (table === 'device_tokens') {
        return {
          select() {
            return {
              eq() {
                return Promise.resolve({ data: [], error: null })
              },
            }
          },
        }
      }

      if (table === 'push_subscriptions') {
        return {
          select() {
            return {
              eq() {
                return Promise.resolve({ data: [], error: null })
              },
            }
          },
        }
      }

      if (table === 'topics') {
        return {
          select() {
            return createQueryChain(
              (options.topics || []).map((t) => ({
                user_id: 'user-1',
                archived: false,
                ...t,
              }))
            )
          },
        }
      }

      if (table === 'subtopics') {
        return {
          select() {
            return createQueryChain(
              (options.subtopics || []).map((s) => ({
                'topics.user_id': 'user-1',
                'topics.archived': false,
                ...s,
              }))
            )
          },
        }
      }

      if (table === 'pts_tests') {
        return {
          select() {
            return createQueryChain(
              (options.ptsTests || []).map((t) => ({
                user_id: 'user-1',
                ...t,
              }))
            )
          },
        }
      }

      if (table === 'ncert_chapters') {
        return {
          select() {
            return createQueryChain(
              (options.ncertChapters || []).map((c) => ({
                user_id: 'user-1',
                ...c,
              }))
            )
          },
        }
      }

      if (table === 'notifications') {
        return {
          select() {
            return createQueryChain(
              (options.existingNotifications || []).map((n) => ({
                user_id: 'user-1',
                ...n,
              }))
            )
          },
          insert(payload: Record<string, unknown>) {
            inserted.push(payload)
            return Promise.resolve({ error: null })
          },
        }
      }

      return {
        select() {
          return createQueryChain([])
        },
      }
    },
  } as unknown as SupabaseClient

  return { mockClient, inserted }
}

describe('Group 2 Daily Cron Notifications', () => {
  const today = '2026-11-07'
  const tomorrow = '2026-11-08'
  const enabledSettings: AppSettings = {
    ...DEFAULT_APP_SETTINGS,
    notifications_enabled: true,
  }
  const disabledSettings: AppSettings = {
    ...DEFAULT_APP_SETTINGS,
    notifications_enabled: false,
  }

  // =========================================================================
  // 1. REVISION DUE TOMORROW
  // =========================================================================
  describe('1. Revision Due Tomorrow (8 PM Cron)', () => {
    it('sends once with count when revisions are due tomorrow', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        topics: [
          {
            id: 'top-1',
            topic: 'Preamble',
            subject: 'Polity',
            paper: 'GS 2',
            next_due: tomorrow,
            archived: false,
            completed_on: '2026-11-01',
          },
        ],
        subtopics: [
          {
            id: 'sub-1',
            name: 'Basic Structure',
            next_due: tomorrow,
            done: true,
          },
        ],
      })

      const result = await checkAndSendRevisionDueTomorrow(
        mockClient,
        'user-1',
        today,
        enabledSettings
      )

      assert.strictEqual(result.sent, true)
      assert.strictEqual(result.count, 2)
      assert.strictEqual(inserted.length, 1)
      assert.strictEqual(inserted[0].type, 'REVISION_DUE_TOMORROW')
      assert.strictEqual(inserted[0].action_route, '/revise')
      assert(
        (inserted[0].body as string).includes('2') ||
        (inserted[0].title as string).includes('2')
      )
    })

    it('sends nothing when count of revisions due tomorrow is zero', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        topics: [],
        subtopics: [],
      })

      const result = await checkAndSendRevisionDueTomorrow(
        mockClient,
        'user-1',
        today,
        enabledSettings
      )

      assert.strictEqual(result.sent, false)
      assert.strictEqual(result.count, 0)
      assert.strictEqual(result.reason, 'no_revisions_due_tomorrow')
      assert.strictEqual(inserted.length, 0)
    })

    it('does not send again the same day if already sent (deduped by type & today date)', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        topics: [
          {
            id: 'top-1',
            topic: 'Preamble',
            subject: 'Polity',
            paper: 'GS 2',
            next_due: tomorrow,
            archived: false,
            completed_on: '2026-11-01',
          },
        ],
        existingNotifications: [
          {
            id: 'notif-1',
            type: 'REVISION_DUE_TOMORROW',
            created_at: `${today}T14:30:00.000Z`, // 8 PM IST today
          },
        ],
      })

      const result = await checkAndSendRevisionDueTomorrow(
        mockClient,
        'user-1',
        today,
        enabledSettings
      )

      assert.strictEqual(result.sent, false)
      assert.strictEqual(result.reason, 'already_sent_today')
      assert.strictEqual(inserted.length, 0)
    })

    it('does not send when notifications_enabled is false', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        topics: [
          {
            id: 'top-1',
            topic: 'Preamble',
            next_due: tomorrow,
            archived: false,
            completed_on: '2026-11-01',
          },
        ],
      })

      const result = await checkAndSendRevisionDueTomorrow(
        mockClient,
        'user-1',
        today,
        disabledSettings
      )

      assert.strictEqual(result.sent, false)
      assert.strictEqual(result.reason, 'notifications_disabled')
      assert.strictEqual(inserted.length, 0)
    })
  })

  // =========================================================================
  // 2. EXAM / PTS TEST ONE DAY BEFORE
  // =========================================================================
  describe('2. Exam / PTS Test One Day Before (7:30 AM Morning Cron)', () => {
    it('sends once per test scheduled for tomorrow when completed is false', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        ptsTests: [
          {
            id: 'test-101',
            test_no: 5,
            title: 'Polity Full Mock',
            test_date: tomorrow,
            completed: false,
          },
        ],
      })

      const result = await checkAndSendTestReminder1Day(
        mockClient,
        'user-1',
        today,
        enabledSettings
      )

      assert.strictEqual(result.sentCount, 1)
      assert.strictEqual(result.testsFound, 1)
      assert.strictEqual(inserted.length, 1)
      assert.strictEqual(inserted[0].type, 'TEST_REMINDER_1DAY')
      assert.strictEqual(inserted[0].action_route, '/pts?test=test-101')
      assert(
        (inserted[0].body as string).includes('Polity Full Mock') ||
        (inserted[0].title as string).includes('Polity Full Mock')
      )
    })

    it('Two tests with the same title both send once each', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        ptsTests: [
          {
            id: 'test-alpha',
            test_no: 1,
            title: 'Full Mock Test',
            test_date: tomorrow,
            completed: false,
          },
          {
            id: 'test-beta',
            test_no: 2,
            title: 'Full Mock Test', // SAME title!
            test_date: tomorrow,
            completed: false,
          },
        ],
      })

      const result = await checkAndSendTestReminder1Day(
        mockClient,
        'user-1',
        today,
        enabledSettings
      )

      assert.strictEqual(result.sentCount, 2)
      assert.strictEqual(result.testsFound, 2)
      assert.strictEqual(inserted.length, 2)
      assert.strictEqual(inserted[0].action_route, '/pts?test=test-alpha')
      assert.strictEqual(inserted[1].action_route, '/pts?test=test-beta')
    })

    it('sends nothing when tests are already completed or none tomorrow', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        ptsTests: [
          {
            id: 'test-102',
            test_no: 6,
            title: 'History Mock',
            test_date: tomorrow,
            completed: true, // completed!
          },
        ],
      })

      const result = await checkAndSendTestReminder1Day(
        mockClient,
        'user-1',
        today,
        enabledSettings
      )

      assert.strictEqual(result.sentCount, 0)
      assert.strictEqual(result.testsFound, 0)
      assert.strictEqual(inserted.length, 0)
    })

    it('does not send again the same day for the same test (deduped by test ID in action_route)', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        ptsTests: [
          {
            id: 'test-101',
            test_no: 5,
            title: 'Polity Full Mock',
            test_date: tomorrow,
            completed: false,
          },
        ],
        existingNotifications: [
          {
            id: 'notif-test-1',
            type: 'TEST_REMINDER_1DAY',
            created_at: `${today}T02:00:00.000Z`, // 7:30 AM IST today
            action_route: '/pts?test=test-101',
            body: 'Polity Full Mock is scheduled for tomorrow.',
          },
        ],
      })

      const result = await checkAndSendTestReminder1Day(
        mockClient,
        'user-1',
        today,
        enabledSettings
      )

      assert.strictEqual(result.sentCount, 0)
      assert.strictEqual(result.testsFound, 1)
      assert.strictEqual(inserted.length, 0)
    })

    it('does not send when notifications_enabled is false', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        ptsTests: [
          {
            id: 'test-101',
            test_no: 5,
            title: 'Polity Full Mock',
            test_date: tomorrow,
            completed: false,
          },
        ],
      })

      const result = await checkAndSendTestReminder1Day(
        mockClient,
        'user-1',
        today,
        disabledSettings
      )

      assert.strictEqual(result.sentCount, 0)
      assert.strictEqual(result.reason, 'notifications_disabled')
      assert.strictEqual(inserted.length, 0)
    })
  })

  // =========================================================================
  // 3. SYLLABUS MILESTONE
  // =========================================================================
  describe('3. Syllabus Milestone (8 PM Cron)', () => {
    it('sends once when all topics in a paper or subject are complete', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        topics: [
          {
            id: 't-1',
            topic: 'Preamble',
            paper: 'GS 2',
            subject: 'Polity',
            completed_on: '2026-11-01',
            archived: false,
          },
          {
            id: 't-2',
            topic: 'Fundamental Rights',
            paper: 'GS 2',
            subject: 'Polity',
            completed_on: '2026-11-02',
            archived: false,
          },
        ],
      })

      const result = await checkAndSendSyllabusMilestones(
        mockClient,
        'user-1',
        enabledSettings
      )

      assert.strictEqual(result.sentMilestones.length, 2) // paper_GS 2 and subject_Polity
      assert.strictEqual(inserted.length, 2)
      assert.strictEqual(inserted[0].type, 'SYLLABUS_MILESTONE')
      assert.strictEqual(inserted[0].action_route, '/syllabus?milestone=paper_GS 2')
      assert.strictEqual(inserted[1].action_route, '/syllabus?milestone=subject_Polity')
      assert((inserted[0].body as string).includes('GS 2'))
      assert((inserted[1].body as string).includes('Polity'))
    })

    it('A renamed subject does not block a new milestone', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        topics: [
          {
            id: 't-1',
            topic: 'Microeconomics Basics',
            paper: 'GS 3',
            subject: 'New Indian Economy', // Renamed subject!
            completed_on: '2026-11-01',
            archived: false,
          },
        ],
        existingNotifications: [
          {
            id: 'notif-old-sub',
            type: 'SYLLABUS_MILESTONE',
            created_at: '2026-10-15T14:30:00.000Z',
            body: 'You just finished Old Economics!',
            action_route: '/syllabus?milestone=subject_Old Economics', // Old subject key
          },
        ],
      })

      const result = await checkAndSendSyllabusMilestones(
        mockClient,
        'user-1',
        enabledSettings
      )

      // Milestone for 'New Indian Economy' must NOT be blocked by 'Old Economics'
      assert(result.sentMilestones.includes('New Indian Economy'))
      const match = inserted.find(
        (i) => i.action_route === '/syllabus?milestone=subject_New Indian Economy'
      )
      assert(match !== undefined)
    })

    it('sends nothing when any topic in a subject is not done', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        topics: [
          {
            id: 't-1',
            topic: 'Preamble',
            paper: 'GS 2',
            subject: 'Polity',
            completed_on: '2026-11-01',
            archived: false,
          },
          {
            id: 't-2',
            topic: 'Judiciary',
            paper: 'GS 2',
            subject: 'Polity',
            completed_on: null, // NOT DONE!
            archived: false,
          },
        ],
      })

      const result = await checkAndSendSyllabusMilestones(
        mockClient,
        'user-1',
        enabledSettings
      )

      assert.strictEqual(result.sentMilestones.length, 0)
      assert.strictEqual(inserted.length, 0)
    })

    it('does not send duplicate when milestone was already sent previously (deduped by action_route key)', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        topics: [
          {
            id: 't-1',
            topic: 'Preamble',
            paper: 'GS 2',
            subject: 'Polity',
            completed_on: '2026-11-01',
            archived: false,
          },
        ],
        existingNotifications: [
          {
            id: 'notif-syl-1',
            type: 'SYLLABUS_MILESTONE',
            created_at: '2026-11-05T14:30:00.000Z',
            body: 'Different Body Text',
            action_route: '/syllabus?milestone=paper_GS 2',
          },
          {
            id: 'notif-syl-2',
            type: 'SYLLABUS_MILESTONE',
            created_at: '2026-11-05T14:30:00.000Z',
            body: 'Different Body Text',
            action_route: '/syllabus?milestone=subject_Polity',
          },
        ],
      })

      const result = await checkAndSendSyllabusMilestones(
        mockClient,
        'user-1',
        enabledSettings
      )

      assert.strictEqual(result.sentMilestones.length, 0)
      assert.strictEqual(inserted.length, 0)
    })

    it('does not send when notifications_enabled is false', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        topics: [
          {
            id: 't-1',
            topic: 'Preamble',
            paper: 'GS 2',
            subject: 'Polity',
            completed_on: '2026-11-01',
            archived: false,
          },
        ],
      })

      const result = await checkAndSendSyllabusMilestones(
        mockClient,
        'user-1',
        disabledSettings
      )

      assert.strictEqual(result.sentMilestones.length, 0)
      assert.strictEqual(result.reason, 'notifications_disabled')
      assert.strictEqual(inserted.length, 0)
    })
  })

  // =========================================================================
  // 4. NCERT PROGRESS
  // =========================================================================
  describe('4. NCERT Progress (8 PM Cron)', () => {
    it('Class complete sends once; a class with one chapter left sends nothing', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        ncertChapters: [
          // Class 6: 2 chapters, BOTH done
          { id: 'nc-6-1', class_level: 'Class 6', subject: 'History', chapter_no: 1, done: true },
          { id: 'nc-6-2', class_level: 'Class 6', subject: 'History', chapter_no: 2, done: true },
          // Class 7: 2 chapters, ONE chapter left (done = false)
          { id: 'nc-7-1', class_level: 'Class 7', subject: 'Geography', chapter_no: 1, done: true },
          { id: 'nc-7-2', class_level: 'Class 7', subject: 'Geography', chapter_no: 2, done: false },
        ],
      })

      const result = await checkAndSendNcertProgress(
        mockClient,
        'user-1',
        enabledSettings
      )

      assert.strictEqual(result.sentMilestones.length, 1)
      assert.strictEqual(result.sentMilestones[0], 'ncert_class_Class 6')
      assert.strictEqual(inserted.length, 1)
      assert.strictEqual(inserted[0].type, 'NCERT_PROGRESS')
      assert.strictEqual(inserted[0].action_route, '/ncert?milestone=ncert_class_Class 6')
      assert((inserted[0].body as string).includes('Class 6'))
    })

    it('Overall chapter count does not send anything', async () => {
      // 20 completed chapters overall across classes, but every class has at least 1 unfinished chapter
      const chapters = []
      for (let lvl = 6; lvl <= 9; lvl++) {
        for (let ch = 1; ch <= 5; ch++) {
          chapters.push({
            id: `nc-${lvl}-${ch}`,
            class_level: `Class ${lvl}`,
            subject: 'General',
            chapter_no: ch,
            done: true, // 5 done per class = 20 total done
          })
        }
        // Add 1 unfinished chapter to each class
        chapters.push({
          id: `nc-${lvl}-unfinished`,
          class_level: `Class ${lvl}`,
          subject: 'General',
          chapter_no: 99,
          done: false,
        })
      }

      const { mockClient, inserted } = createGroup2MockSupabase({
        ncertChapters: chapters,
      })

      const result = await checkAndSendNcertProgress(
        mockClient,
        'user-1',
        enabledSettings
      )

      // No class is 100% complete, and overall count milestone is removed entirely
      assert.strictEqual(result.sentMilestones.length, 0)
      assert.strictEqual(inserted.length, 0)
    })

    it('does not send duplicate when NCERT class milestone was already sent (deduped by action_route key)', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        ncertChapters: [
          { id: 'nc-1', class_level: 'Class 6', subject: 'History', chapter_no: 1, done: true },
        ],
        existingNotifications: [
          {
            id: 'notif-ncert-1',
            type: 'NCERT_PROGRESS',
            created_at: '2026-11-04T14:30:00.000Z',
            body: 'Any customized body text',
            action_route: '/ncert?milestone=ncert_class_Class 6',
          },
        ],
      })

      const result = await checkAndSendNcertProgress(
        mockClient,
        'user-1',
        enabledSettings
      )

      assert.strictEqual(result.sentMilestones.length, 0)
      assert.strictEqual(inserted.length, 0)
    })

    it('does not send when notifications_enabled is false', async () => {
      const { mockClient, inserted } = createGroup2MockSupabase({
        ncertChapters: [
          { id: 'nc-1', class_level: 'Class 6', subject: 'History', chapter_no: 1, done: true },
        ],
      })

      const result = await checkAndSendNcertProgress(
        mockClient,
        'user-1',
        disabledSettings
      )

      assert.strictEqual(result.sentMilestones.length, 0)
      assert.strictEqual(result.reason, 'notifications_disabled')
      assert.strictEqual(inserted.length, 0)
    })
  })

  // =========================================================================
  // 5. TEMPLATES & INTERPOLATION
  // =========================================================================
  describe('5. Notification Templates & Interpolation', () => {
    it('correctly interpolates REVISION_DUE_TOMORROW template with count', () => {
      const payload = getNotificationPayload('REVISION_DUE_TOMORROW', { count: 7 })
      assert.strictEqual(payload.type, 'REVISION_DUE_TOMORROW')
      assert.strictEqual(payload.action_route, '/revise')
      assert(
        payload.body.includes('7 revisions') ||
        payload.body.includes('7 topics') ||
        payload.body.includes('7 items') ||
        payload.title.includes('7')
      )
      assert.strictEqual(payload.priority, 'normal')
    })

    it('correctly interpolates TEST_REMINDER_1DAY template with test_name', () => {
      const payload = getNotificationPayload('TEST_REMINDER_1DAY', {
        test_name: 'Economy Mock 03',
      })
      assert.strictEqual(payload.type, 'TEST_REMINDER_1DAY')
      assert.strictEqual(payload.action_route, '/pts')
      assert(
        payload.body.includes('Economy Mock 03') ||
        payload.title.includes('Economy Mock 03')
      )
      assert.strictEqual(payload.priority, 'high')
    })
  })
})
