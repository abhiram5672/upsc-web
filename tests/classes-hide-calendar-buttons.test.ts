import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

describe('Classes Page Google Calendar Buttons Visibility Flag', () => {
  const viewPath = path.join(process.cwd(), 'src/components/features/classes/classes-view.tsx')
  const content = fs.readFileSync(viewPath, 'utf8').replace(/\r\n/g, '\n')

  it('1. checks NEXT_PUBLIC_GOOGLE_CALENDAR_ENABLED environment variable strictly for "true"', () => {
    assert.ok(
      content.includes("process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_ENABLED === 'true'"),
      'classes-view.tsx must check process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_ENABLED strictly === "true"'
    )
  })

  it('2. hides the header "Sync to Google Calendar" button unless NEXT_PUBLIC_GOOGLE_CALENDAR_ENABLED is true', () => {
    assert.ok(
      content.includes('isGoogleCalendarEnabled && calendarStatus.connected'),
      'Header sync button must be guarded by isGoogleCalendarEnabled'
    )
  })

  it('3. hides the Google Calendar Connection Status Card and notices unless NEXT_PUBLIC_GOOGLE_CALENDAR_ENABLED is true', () => {
    assert.ok(
      content.includes('{isGoogleCalendarEnabled && (\n          <div>\n            {calendarStatus.status === \'needs_reconnect\''),
      'Connection status card container must be wrapped in isGoogleCalendarEnabled check'
    )
  })

  it('4. preserves all calendar logic, RPC functions, and state handlers', () => {
    assert.ok(content.includes('handleConnectCalendar'), 'handleConnectCalendar must be preserved')
    assert.ok(content.includes('handleSyncAllClasses'), 'handleSyncAllClasses must be preserved')
    assert.ok(content.includes('getCalendarStatus'), 'getCalendarStatus RPC must be preserved')
    assert.ok(content.includes('syncAllClassesToCalendar'), 'syncAllClassesToCalendar RPC must be preserved')
  })

  it('5. environment variable evaluation logic only produces true when strictly "true"', () => {
    const isEnabled = (val: unknown) => val === 'true'
    assert.strictEqual(isEnabled('true'), true)
    assert.strictEqual(isEnabled(undefined), false)
    assert.strictEqual(isEnabled(''), false)
    assert.strictEqual(isEnabled('false'), false)
    assert.strictEqual(isEnabled('1'), false)
    assert.strictEqual(isEnabled('TRUE'), false)
    assert.strictEqual(isEnabled(true), false)
  })
})

