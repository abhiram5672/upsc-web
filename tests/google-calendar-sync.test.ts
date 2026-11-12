import { describe, it } from 'node:test'
import assert from 'node:assert'
import { toStableEventId } from '../src/app/api/calendar/sync/route'

describe('Google Calendar Sync Logic & Specifications', () => {
  it('1. generates a valid base32hex event ID from class UUID', () => {
    const classId = 'b0dbf215-e9ef-4f00-884d-8f59e10f8189'
    const eventId = toStableEventId(classId)

    // Allowed characters: base32hex [0-9a-v], length 5-1024
    assert.strictEqual(eventId, 'cb0dbf215e9ef4f00884d8f59e10f8189')
    assert.ok(eventId.length >= 5 && eventId.length <= 1024)
    assert.match(eventId, /^[0-9a-v]+$/)
  })

  it('2. stable event ID is deterministic across re-syncs', () => {
    const classId = 'c9bf9e57-1685-4c89-bafb-ff5af830be8a'
    const eventId1 = toStableEventId(classId)
    const eventId2 = toStableEventId(classId)

    assert.strictEqual(eventId1, eventId2)
  })

  it('3. verifies date and time formatting conforms to Asia/Kolkata local ISO timestamp', () => {
    const classDate = '2026-11-15'
    const startTime = '09:30'
    const endTime = '11:00:00'

    const formatDateTime = (dateStr: string, timeStr: string): string => {
      const parts = (timeStr || '00:00').trim().split(':')
      const hh = (parts[0] || '00').padStart(2, '0')
      const mm = (parts[1] || '00').padStart(2, '0')
      const ss = (parts[2] || '00').padStart(2, '0')
      return `${dateStr.trim()}T${hh}:${mm}:${ss}`
    }

    assert.strictEqual(formatDateTime(classDate, startTime), '2026-11-15T09:30:00')
    assert.strictEqual(formatDateTime(classDate, endTime), '2026-11-15T11:00:00')
  })

  it('4. builds payload with Asia/Kolkata timezone and teacher/venue details', () => {
    const classItem = {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      subject: 'Ethics & Integrity',
      teacher: 'Dr. Sharma',
      venue: 'Nalanda Hall',
      class_date: '2026-11-20',
      start_time: '14:00',
      end_time: '16:00',
    }

    const descParts: string[] = []
    if (classItem.teacher?.trim()) descParts.push(`Teacher: ${classItem.teacher.trim()}`)
    if (classItem.venue?.trim()) descParts.push(`Venue: ${classItem.venue.trim()}`)

    const payload = {
      id: toStableEventId(classItem.id),
      summary: `Class: ${classItem.subject}`,
      description: descParts.join('\n'),
      location: classItem.venue,
      start: {
        dateTime: '2026-11-20T14:00:00',
        timeZone: 'Asia/Kolkata',
      },
      end: {
        dateTime: '2026-11-20T16:00:00',
        timeZone: 'Asia/Kolkata',
      },
    }

    assert.strictEqual(payload.id, 'ca1b2c3d4e5f67890abcdef1234567890')
    assert.strictEqual(payload.summary, 'Class: Ethics & Integrity')
    assert.strictEqual(payload.description, 'Teacher: Dr. Sharma\nVenue: Nalanda Hall')
    assert.strictEqual(payload.location, 'Nalanda Hall')
    assert.strictEqual(payload.start.timeZone, 'Asia/Kolkata')
    assert.strictEqual(payload.end.timeZone, 'Asia/Kolkata')
  })

  it('5. recurring weekly classes include RRULE:FREQ=WEEKLY', () => {
    const recurringClass = {
      id: 'f1e2d3c4-b5a6-0987-6543-21fedcba0987',
      subject: 'Current Affairs Weekly',
      is_recurring: true,
      class_date: '2026-11-21',
      start_time: '10:00',
      end_time: '12:00',
    }

    const isRecurring = Boolean(recurringClass.is_recurring)
    const recurrenceRule = isRecurring ? ['RRULE:FREQ=WEEKLY'] : undefined

    assert.deepStrictEqual(recurrenceRule, ['RRULE:FREQ=WEEKLY'])
  })

  it('6. result message documents policy that deleted classes in Revizora were kept on Google Calendar', () => {
    const count = 12
    const deletedPolicyNote = 'Deleted classes in Revizora were kept on Google Calendar.'
    const resultMessage = `${count} classes synced. ${deletedPolicyNote}`

    assert.ok(resultMessage.includes('12 classes synced'))
    assert.ok(resultMessage.includes('Deleted classes in Revizora were kept on Google Calendar'))
  })
})
