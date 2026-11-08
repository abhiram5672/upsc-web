import { describe, it } from 'node:test'
import assert from 'node:assert'
import {
  checkAndSendDailyFocusComplete,
  calculateSessionMinutes,
} from '../src/app/api/notifications/cron/route'
import { DEFAULT_APP_SETTINGS, type AppSettings } from '../src/lib/settings'
import { getKolkataTodayString } from '../src/lib/kolkata-date'
import type { SupabaseClient } from '@supabase/supabase-js'

function createMockSupabase(options: {
  classes?: Array<{ start_time: string; end_time: string; status: string }>
  existingNotifications?: Array<{ id: string; created_at: string; type: string }>
  insertedNotifications?: Array<Record<string, unknown>>
  deviceTokensQueries?: Array<string>
}) {
  const inserted: Array<Record<string, unknown>> = options.insertedNotifications || []
  const deviceTokensQueries: Array<string> = options.deviceTokensQueries || []

  const mockClient = {
    from(table: string) {
      if (table === 'device_tokens') {
        return {
          select() {
            return {
              eq(_col?: string, val?: unknown) {
                if (val) deviceTokensQueries.push(String(val))
                return Promise.resolve({ data: [], error: null })
              },
            }
          },
        }
      }

      return {
        select() {
          return {
            eq() {
              return {
                eq() {
                  return {
                    eq() {
                      if (table === 'classes') {
                        return Promise.resolve({
                          data: options.classes || [],
                          error: null,
                        })
                      }
                      return Promise.resolve({ data: [], error: null })
                    },
                    order() {
                      return {
                        limit() {
                          if (table === 'notifications') {
                            return Promise.resolve({
                              data: options.existingNotifications || [],
                              error: null,
                            })
                          }
                          return Promise.resolve({ data: [], error: null })
                        },
                      }
                    },
                  }
                },
              }
            },
          }
        },
        insert(payload: Record<string, unknown>) {
          inserted.push(payload)
          return Promise.resolve({ error: null })
        },
      }
    },
  } as unknown as SupabaseClient

  return { mockClient, inserted, deviceTokensQueries }
}

describe('DAILY_FOCUS_COMPLETE Cron Notification (6 PM Job)', () => {
  const userId = 'user-test-uuid-001'
  const today = '2026-11-07'

  it('1. all targets met sends once (DAILY_FOCUS_COMPLETE inserted & sent)', async () => {
    const insertedRows: Array<Record<string, unknown>> = []
    const deviceTokensQueries: Array<string> = []
    const { mockClient } = createMockSupabase({
      classes: [], // 0 class hours -> CA: 2.5h, AW: 1.5h, Rev: 0.5h
      existingNotifications: [], // not yet sent today
      insertedNotifications: insertedRows,
      deviceTokensQueries,
    })

    // 150m CA (2.5h), 90m AW (1.5h), 30m Rev (0.5h) via start_time and end_time
    const timeLogs = [
      {
        activity: 'ca',
        start_time: '2026-11-07T09:00:00.000Z',
        end_time: '2026-11-07T11:30:00.000Z', // 150 minutes
      },
      {
        activity: 'aw',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T13:30:00.000Z', // 90 minutes
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T14:00:00.000Z',
        end_time: '2026-11-07T14:30:00.000Z', // 30 minutes
      },
    ]

    const result = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      DEFAULT_APP_SETTINGS,
      timeLogs
    )

    // Verify insert happened once with exact fields
    assert.strictEqual(result.sent, true)
    assert.strictEqual(result.inAppSaved, true)
    assert.strictEqual(insertedRows.length, 1, 'In-app notification row must be inserted exactly once')
    assert.strictEqual(insertedRows[0].type, 'DAILY_FOCUS_COMPLETE')
    assert.strictEqual(insertedRows[0].user_id, userId)

    // Verify push dispatch happened once
    assert.strictEqual(result.pushAttempted, true)
    assert.strictEqual(deviceTokensQueries.length, 1, 'Web push dispatch must be attempted exactly once')
    assert.strictEqual(deviceTokensQueries[0], userId)
  })

  it('2. a second run the same day sends nothing (deduped by existing notification)', async () => {
    const insertedRows: Array<Record<string, unknown>> = []
    const deviceTokensQueries: Array<string> = []
    const { mockClient } = createMockSupabase({
      classes: [],
      existingNotifications: [
        {
          id: 'existing-df-01',
          type: 'DAILY_FOCUS_COMPLETE',
          created_at: `${today}T12:00:00.000Z`,
        },
      ],
      insertedNotifications: insertedRows,
      deviceTokensQueries,
    })

    const timeLogs = [
      {
        activity: 'ca',
        start_time: '2026-11-07T09:00:00.000Z',
        end_time: '2026-11-07T11:40:00.000Z', // 160 minutes
      },
      {
        activity: 'aw',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T13:40:00.000Z', // 100 minutes
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T14:00:00.000Z',
        end_time: '2026-11-07T14:40:00.000Z', // 40 minutes
      },
    ]

    const result = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      DEFAULT_APP_SETTINGS,
      timeLogs
    )

    assert.strictEqual(result.sent, false)
    assert.strictEqual(result.reason, 'already_sent_today')
    assert.strictEqual(insertedRows.length, 0, 'Must not insert duplicate notification')
    assert.strictEqual(deviceTokensQueries.length, 0, 'Must not send duplicate push')
  })

  it('3. targets not met sends nothing', async () => {
    const insertedRows: Array<Record<string, unknown>> = []
    const deviceTokensQueries: Array<string> = []
    const { mockClient } = createMockSupabase({
      classes: [],
      existingNotifications: [],
      insertedNotifications: insertedRows,
      deviceTokensQueries,
    })

    // CA met, but AW and Rev are below targets
    const timeLogs = [
      {
        activity: 'ca',
        start_time: '2026-11-07T09:00:00.000Z',
        end_time: '2026-11-07T11:30:00.000Z', // 150 minutes (2.5h met)
      },
      {
        activity: 'aw',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T12:30:00.000Z', // 30 minutes (0.5h < 1.5h target)
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T14:00:00.000Z',
        end_time: '2026-11-07T14:10:00.000Z', // 10 minutes (< 0.5h target)
      },
    ]

    const result = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      DEFAULT_APP_SETTINGS,
      timeLogs
    )

    assert.strictEqual(result.sent, false)
    assert.strictEqual(result.reason, 'targets_not_met')
    assert.strictEqual(insertedRows.length, 0)
    assert.strictEqual(deviceTokensQueries.length, 0)
  })

  it('4. notifications_enabled false sends nothing (master switch OFF)', async () => {
    const insertedRows: Array<Record<string, unknown>> = []
    const deviceTokensQueries: Array<string> = []
    const { mockClient } = createMockSupabase({
      classes: [],
      existingNotifications: [],
      insertedNotifications: insertedRows,
      deviceTokensQueries,
    })

    const settingsWithSwitchOff: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      notifications_enabled: false,
      notificationsEnabled: false,
    }

    // All targets met
    const timeLogs = [
      {
        activity: 'ca',
        start_time: '2026-11-07T08:00:00.000Z',
        end_time: '2026-11-07T11:20:00.000Z', // 200 minutes
      },
      {
        activity: 'aw',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T14:00:00.000Z', // 120 minutes
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T15:00:00.000Z',
        end_time: '2026-11-07T16:00:00.000Z', // 60 minutes
      },
    ]

    const result = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      settingsWithSwitchOff,
      timeLogs
    )

    assert.strictEqual(result.sent, false)
    assert.strictEqual(result.reason, 'notifications_disabled')
    assert.strictEqual(insertedRows.length, 0)
    assert.strictEqual(deviceTokensQueries.length, 0)
  })

  it('5. zero-class day uses 0-hour targets from mandatory rules', async () => {
    const insertedRows: Array<Record<string, unknown>> = []
    const deviceTokensQueries: Array<string> = []
    const { mockClient } = createMockSupabase({
      classes: [], // zero attended classes
      existingNotifications: [],
      insertedNotifications: insertedRows,
      deviceTokensQueries,
    })

    // Custom rules with specific 0-hour and 4-hour targets
    const customSettings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      rules: [
        { fromHours: 0, ca: 3.0, aw: 2.0, rev: 1.0 },
        { fromHours: 4, ca: 1.0, aw: 0.5, rev: 0.5 },
      ],
      notifications_enabled: true,
    }

    // If it incorrectly used 4-hour rule, CA 1.5h would pass.
    // But since it correctly uses the 0-hour rule (CA: 3h, AW: 2h, Rev: 1h):
    // 2.5h CA will NOT meet the 3.0h target.
    const timeLogsUnder0Hour = [
      {
        activity: 'ca',
        start_time: '2026-11-07T09:00:00.000Z',
        end_time: '2026-11-07T11:30:00.000Z', // 150m = 2.5h < 3.0h target
      },
      {
        activity: 'aw',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T14:00:00.000Z', // 120m = 2.0h
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T15:00:00.000Z',
        end_time: '2026-11-07T16:00:00.000Z', // 60m = 1.0h
      },
    ]

    const failResult = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      customSettings,
      timeLogsUnder0Hour
    )
    assert.strictEqual(failResult.sent, false)
    assert.strictEqual(failResult.reason, 'targets_not_met')

    // Now supply enough hours to meet the 0-hour rule targets (3.0h, 2.0h, 1.0h)
    const timeLogsMeeting0Hour = [
      {
        activity: 'ca',
        start_time: '2026-11-07T08:00:00.000Z',
        end_time: '2026-11-07T11:00:00.000Z', // 180m = 3.0h >= 3.0h target
      },
      {
        activity: 'aw',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T14:00:00.000Z', // 120m = 2.0h
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T15:00:00.000Z',
        end_time: '2026-11-07T16:00:00.000Z', // 60m = 1.0h
      },
    ]

    const passResult = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      customSettings,
      timeLogsMeeting0Hour
    )
    assert.strictEqual(passResult.sent, true)
    assert.strictEqual(insertedRows.length, 1)
    assert.strictEqual(insertedRows[0].type, 'DAILY_FOCUS_COMPLETE')
    assert.strictEqual(deviceTokensQueries.length, 1)
  })

  it('6. a 150-minute CA session meets the CA target', async () => {
    const insertedRows: Array<Record<string, unknown>> = []
    const deviceTokensQueries: Array<string> = []
    const { mockClient } = createMockSupabase({
      classes: [], // 0 hours class -> CA target is 2.5h (150m)
      existingNotifications: [],
      insertedNotifications: insertedRows,
      deviceTokensQueries,
    })

    // Exactly 150-minute CA session (09:00 to 11:30 = 2.5 hours)
    const timeLogs = [
      {
        activity: 'ca',
        start_time: '2026-11-07T09:00:00.000Z',
        end_time: '2026-11-07T11:30:00.000Z', // exactly 150 minutes
      },
      {
        activity: 'aw',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T13:30:00.000Z', // 90 minutes = 1.5h
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T14:00:00.000Z',
        end_time: '2026-11-07T14:30:00.000Z', // 30 minutes = 0.5h
      },
    ]

    const result = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      DEFAULT_APP_SETTINGS,
      timeLogs
    )

    assert.strictEqual(result.sent, true)
    assert.strictEqual(insertedRows.length, 1)
    assert.strictEqual(insertedRows[0].type, 'DAILY_FOCUS_COMPLETE')
  })

  it('7. a session with end_time before start_time counts 0', async () => {
    // 1. Direct function calculation verification: end_time earlier than start_time
    const calculated = calculateSessionMinutes({
      start_time: '2026-11-07T12:00:00.000Z',
      end_time: '2026-11-07T10:00:00.000Z',
    })
    assert.strictEqual(calculated, 0, 'Inverted session must count 0 minutes')

    // 2. Cron route evaluation verification: inverted session does not meet target
    const { mockClient } = createMockSupabase({
      classes: [],
      existingNotifications: [],
    })

    const invertedLogs = [
      {
        activity: 'ca',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T10:00:00.000Z', // inverted -> 0 hours
      },
      {
        activity: 'aw',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T13:30:00.000Z',
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T14:00:00.000Z',
        end_time: '2026-11-07T14:30:00.000Z',
      },
    ]

    const result = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      DEFAULT_APP_SETTINGS,
      invertedLogs
    )

    assert.strictEqual(result.sent, false)
    assert.strictEqual(result.reason, 'targets_not_met')
  })

  it('8. a missing end_time counts 0', async () => {
    // 1. Direct function calculation verifications: null, undefined, or missing end_time
    assert.strictEqual(
      calculateSessionMinutes({ start_time: '2026-11-07T10:00:00.000Z', end_time: null }),
      0,
      'null end_time must count 0 minutes'
    )
    assert.strictEqual(
      calculateSessionMinutes({ start_time: '2026-11-07T10:00:00.000Z', end_time: undefined }),
      0,
      'undefined end_time must count 0 minutes'
    )
    assert.strictEqual(
      calculateSessionMinutes({ start_time: '2026-11-07T10:00:00.000Z' }),
      0,
      'omitted end_time must count 0 minutes'
    )

    // 2. Cron route evaluation verification: missing end_time causes CA to be 0 hours
    const { mockClient } = createMockSupabase({
      classes: [],
      existingNotifications: [],
    })

    const missingEndLogs = [
      {
        activity: 'ca',
        start_time: '2026-11-07T09:00:00.000Z',
        end_time: null, // missing end_time -> 0 hours
      },
      {
        activity: 'aw',
        start_time: '2026-11-07T12:00:00.000Z',
        end_time: '2026-11-07T13:30:00.000Z',
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T14:00:00.000Z',
        end_time: '2026-11-07T14:30:00.000Z',
      },
    ]

    const result = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      DEFAULT_APP_SETTINGS,
      missingEndLogs
    )

    assert.strictEqual(result.sent, false)
    assert.strictEqual(result.reason, 'targets_not_met')
  })
  it('9. a user whose targets are met gets one reminder if the 6 PM run sends it, and none from the 8 PM run the same day', async () => {
    const insertedRows: Array<Record<string, unknown>> = []
    const deviceTokensQueries: Array<string> = []
    const existingNotifications: Array<{ id: string; created_at: string; type: string }> = []
    const now = new Date()
    const testToday = getKolkataTodayString(now)

    const { mockClient } = createMockSupabase({
      classes: [], // 0 class hours -> CA: 2.5h, AW: 1.5h, Rev: 0.5h
      existingNotifications,
      insertedNotifications: insertedRows,
      deviceTokensQueries,
    })

    const timeLogs = [
      {
        activity: 'ca',
        start_time: `${testToday}T09:00:00.000Z`,
        end_time: `${testToday}T11:30:00.000Z`, // 150m = 2.5h
      },
      {
        activity: 'aw',
        start_time: `${testToday}T12:00:00.000Z`,
        end_time: `${testToday}T13:30:00.000Z`, // 90m = 1.5h
      },
      {
        activity: 'rev',
        start_time: `${testToday}T14:00:00.000Z`,
        end_time: `${testToday}T14:30:00.000Z`, // 30m = 0.5h
      },
    ]

    // 1. First run: 6 PM cron (INACTIVITY_6PM)
    const run6pmResult = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      testToday,
      DEFAULT_APP_SETTINGS,
      timeLogs
    )

    assert.strictEqual(run6pmResult.sent, true)
    assert.strictEqual(insertedRows.length, 1)
    assert.strictEqual(deviceTokensQueries.length, 1)

    // Simulate the inserted notification being present in database for subsequent queries
    existingNotifications.push({
      id: 'dfc-6pm-001',
      created_at: now.toISOString(),
      type: 'DAILY_FOCUS_COMPLETE',
    })

    // 2. Second run: 8 PM cron (PENDING_8PM) the same day
    const run8pmResult = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      testToday,
      DEFAULT_APP_SETTINGS,
      timeLogs
    )

    assert.strictEqual(run8pmResult.sent, false)
    assert.strictEqual(run8pmResult.reason, 'already_sent_today')
    assert.strictEqual(insertedRows.length, 1, 'No second notification inserted at 8 PM')
    assert.strictEqual(deviceTokensQueries.length, 1, 'No second push sent at 8 PM')
  })

  it('10. a user whose targets are met first at 8 PM gets exactly one reminder from the 8 PM run', async () => {
    const insertedRows: Array<Record<string, unknown>> = []
    const deviceTokensQueries: Array<string> = []
    const existingNotifications: Array<{ id: string; created_at: string; type: string }> = []

    const { mockClient } = createMockSupabase({
      classes: [],
      existingNotifications,
      insertedNotifications: insertedRows,
      deviceTokensQueries,
    })

    // 1. At 6 PM: only CA completed (150m), AW and Rev not met
    const timeLogsAt6pm = [
      {
        activity: 'ca',
        start_time: '2026-11-07T09:00:00.000Z',
        end_time: '2026-11-07T11:30:00.000Z', // 150m (2.5h met)
      },
    ]

    const run6pmResult = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      DEFAULT_APP_SETTINGS,
      timeLogsAt6pm
    )

    assert.strictEqual(run6pmResult.sent, false)
    assert.strictEqual(run6pmResult.reason, 'targets_not_met')
    assert.strictEqual(insertedRows.length, 0)
    assert.strictEqual(deviceTokensQueries.length, 0)

    // 2. Between 6 PM and 8 PM: user studies AW (90m) and Rev (30m)
    const timeLogsAt8pm = [
      ...timeLogsAt6pm,
      {
        activity: 'aw',
        start_time: '2026-11-07T18:15:00.000Z',
        end_time: '2026-11-07T19:45:00.000Z', // 90m = 1.5h met
      },
      {
        activity: 'rev',
        start_time: '2026-11-07T19:45:00.000Z',
        end_time: '2026-11-07T20:15:00.000Z', // 30m = 0.5h met
      },
    ]

    // 3. At 8 PM: targets met first at 8 PM
    const run8pmResult = await checkAndSendDailyFocusComplete(
      mockClient,
      userId,
      today,
      DEFAULT_APP_SETTINGS,
      timeLogsAt8pm
    )

    assert.strictEqual(run8pmResult.sent, true)
    assert.strictEqual(insertedRows.length, 1)
    assert.strictEqual(insertedRows[0].type, 'DAILY_FOCUS_COMPLETE')
    assert.strictEqual(deviceTokensQueries.length, 1)
  })
})
