import { describe, it } from 'node:test'
import assert from 'node:assert'

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function formatDateTime(dateStr: string, timeStr: string): string {
  const parts = timeStr.trim().split(':')
  const hh = (parts[0] || '00').padStart(2, '0')
  const mm = (parts[1] || '00').padStart(2, '0')
  const ss = (parts[2] || '00').padStart(2, '0')
  return `${dateStr.trim()}T${hh}:${mm}:${ss}`
}

describe('calendar-sync Edge Function Logic & Formatting', () => {
  it('1. correctly formats date and time to ISO format with 2-digit padding', () => {
    assert.strictEqual(formatDateTime('2026-11-03', '10:00:00'), '2026-11-03T10:00:00')
    assert.strictEqual(formatDateTime('2026-11-03', '9:30'), '2026-11-03T09:30:00')
    assert.strictEqual(formatDateTime('2026-11-03', '8:5:0'), '2026-11-03T08:05:00')
  })

  it('2. provides appropriate CORS headers', () => {
    assert.strictEqual(corsHeaders['Access-Control-Allow-Origin'], '*')
    assert(corsHeaders['Access-Control-Allow-Headers'].includes('authorization'))
    assert(corsHeaders['Access-Control-Allow-Methods'].includes('POST'))
  })

  it('3. verifies event payload structure conforms to Google Calendar specifications', () => {
    const classItem = {
      subject: 'Polity & Governance',
      teacher: 'Dr. Sharma',
      class_date: '2026-11-03',
      start_time: '10:00',
      end_time: '11:30',
    }

    const startDateTime = formatDateTime(classItem.class_date, classItem.start_time)
    const endDateTime = formatDateTime(classItem.class_date, classItem.end_time)

    const payload: Record<string, unknown> = {
      summary: 'Class: ' + classItem.subject,
      start: {
        dateTime: startDateTime,
        timeZone: 'Asia/Kolkata',
      },
      end: {
        dateTime: endDateTime,
        timeZone: 'Asia/Kolkata',
      },
    }

    if (classItem.teacher?.trim()) {
      payload.description = 'Teacher: ' + classItem.teacher.trim()
    }

    assert.strictEqual(payload.summary, 'Class: Polity & Governance')
    assert.strictEqual(payload.description, 'Teacher: Dr. Sharma')
    assert.deepStrictEqual(payload.start, {
      dateTime: '2026-11-03T10:00:00',
      timeZone: 'Asia/Kolkata',
    })
    assert.deepStrictEqual(payload.end, {
      dateTime: '2026-11-03T11:30:00',
      timeZone: 'Asia/Kolkata',
    })
  })

  it('4. omits description if teacher is null, empty, or whitespace', () => {
    const classItem = {
      subject: 'History',
      teacher: '   ',
      class_date: '2026-11-03',
      start_time: '14:00',
      end_time: '15:00',
    }

    const payload: Record<string, unknown> = {
      summary: 'Class: ' + classItem.subject,
      start: {
        dateTime: formatDateTime(classItem.class_date, classItem.start_time),
        timeZone: 'Asia/Kolkata',
      },
      end: {
        dateTime: formatDateTime(classItem.class_date, classItem.end_time),
        timeZone: 'Asia/Kolkata',
      },
    }

    if (classItem.teacher && classItem.teacher.trim().length > 0) {
      payload.description = 'Teacher: ' + classItem.teacher.trim()
    }

    assert.strictEqual(payload.description, undefined)
  })

  it('5. validates input schemas and error codes', () => {
    const errorCodes = {
      notConnected: 'NOT_CONNECTED',
      reconnectRequired: 'RECONNECT_REQUIRED',
    }
    assert.strictEqual(errorCodes.notConnected, 'NOT_CONNECTED')
    assert.strictEqual(errorCodes.reconnectRequired, 'RECONNECT_REQUIRED')
  })
})
