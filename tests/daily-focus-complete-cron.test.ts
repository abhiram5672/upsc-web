import { describe, it } from 'node:test'
import assert from 'node:assert'
import { checkAndSendDailyFocusComplete } from '../src/app/api/notifications/cron/route'
import { DEFAULT_APP_SETTINGS, type AppSettings } from '../src/lib/settings'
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
          return Promise.resolve({ data: payload, error: null })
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

    // 150m CA (2.5h), 90m AW (1.5h), 30m Rev (0.5h)
    const timeLogs = [
      { activity: 'ca', duration_minutes: 150 },
      { activity: 'aw', duration_minutes: 90 },
      { activity: 'rev', duration_minutes: 30 },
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
      { activity: 'ca', duration_minutes: 160 },
      { activity: 'aw', duration_minutes: 100 },
      { activity: 'rev', duration_minutes: 40 },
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
      { activity: 'ca', duration_minutes: 150 },
      { activity: 'aw', duration_minutes: 30 }, // 0.5h < 1.5h target
      { activity: 'rev', duration_minutes: 10 }, // < 0.5h target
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
      { activity: 'ca', duration_minutes: 200 },
      { activity: 'aw', duration_minutes: 120 },
      { activity: 'rev', duration_minutes: 60 },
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
      { activity: 'ca', duration_minutes: 150 }, // 2.5h < 3.0h
      { activity: 'aw', duration_minutes: 120 }, // 2.0h
      { activity: 'rev', duration_minutes: 60 }, // 1.0h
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
      { activity: 'ca', duration_minutes: 180 }, // 3.0h >= 3.0h
      { activity: 'aw', duration_minutes: 120 }, // 2.0h >= 2.0h
      { activity: 'rev', duration_minutes: 60 }, // 1.0h >= 1.0h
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
})
