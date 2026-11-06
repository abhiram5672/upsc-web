import { describe, it } from 'node:test'
import assert from 'node:assert'
import { ZodError } from 'zod'
import { syllabusItemSchema } from '../src/lib/syllabus/upload-schema'
import { ptsUploadItemSchema } from '../src/lib/pts/upload-schema'
import { translateError } from '../src/lib/errors/translate-error'
import { GET } from '../src/app/api/notifications/cron/route'
import { NextRequest } from 'next/server'

describe('INT-003: Syllabus Upload Zod Schema Validation', () => {
  it('validates a correct syllabus item structure', () => {
    const valid = {
      paper: 'GS1',
      subject: 'Geography',
      topic: 'Geomorphology',
      subtopics: ['Plate tectonics', 'Continental drift'],
    }
    const result = syllabusItemSchema.safeParse(valid)
    assert.strictEqual(result.success, true)
    if (result.success) {
      assert.strictEqual(result.data.topic, 'Geomorphology')
      assert.strictEqual(result.data.subtopics.length, 2)
    }
  })

  it('rejects syllabus item with empty or missing topic', () => {
    const invalid = {
      paper: 'GS1',
      subject: 'Geography',
      topic: '   ',
      subtopics: [],
    }
    const result = syllabusItemSchema.safeParse(invalid)
    assert.strictEqual(result.success, false)
  })

  it('rejects syllabus item with missing paper or subject', () => {
    const invalid = {
      topic: 'Modern History',
      subtopics: [],
    }
    const result = syllabusItemSchema.safeParse(invalid)
    assert.strictEqual(result.success, false)
  })
})

describe('INT-004: PTS Upload Zod Schema Validation', () => {
  it('validates a correct PTS exam item', () => {
    const valid = {
      test_no: 'PTS 01',
      title: 'Indian Polity Test',
      type: 'PTS test',
      test_date: '2026-11-20',
      covers: ['PTS 01'],
      notes: 'Revise Laxmikanth',
      topics: ['Preamble', 'Fundamental Rights'],
    }
    const result = ptsUploadItemSchema.safeParse(valid)
    assert.strictEqual(result.success, true)
    if (result.success) {
      assert.strictEqual(result.data.test_no, 'PTS 01')
      assert.strictEqual(result.data.test_date, '2026-11-20')
    }
  })

  it('transforms non-standard date format to null silently', () => {
    const nonStandardDate = {
      test_no: 'PTS 02',
      title: 'Economy Test',
      type: 'PTS test',
      test_date: '20-11-2026', // DD-MM-YYYY format
      topics: ['Banking'],
    }
    const result = ptsUploadItemSchema.safeParse(nonStandardDate)
    assert.strictEqual(result.success, true)
    if (result.success) {
      // Documents finding that invalid date strings transform to null instead of erroring
      assert.strictEqual(result.data.test_date, null)
    }
  })

  it('rejects test item with empty title', () => {
    const invalid = {
      test_no: 'PTS 03',
      title: '  ',
      type: 'PTS test',
      topics: [],
    }
    const result = ptsUploadItemSchema.safeParse(invalid)
    assert.strictEqual(result.success, false)
  })
})

describe('INT-005: translateError Database & System Error Formatting', () => {
  it('translates PostgreSQL 23505 unique constraint duplicate error', () => {
    const err = { code: '23505', message: 'duplicate key value violates unique constraint' }
    const translated = translateError(err)
    assert.strictEqual(translated.title, 'Already exists')
    assert(translated.message.includes('already exists'))
  })

  it('translates PostgreSQL 42501 RLS permission denied error', () => {
    const err = { code: '42501', message: 'permission denied for table topics' }
    const translated = translateError(err)
    assert.strictEqual(translated.title, 'Not allowed')
    assert(translated.message.includes('permission'))
  })

  it('translates network fetch failure', () => {
    const err = new TypeError('Failed to fetch')
    const translated = translateError(err)
    assert.strictEqual(translated.title, 'No connection')
  })

  it('translates HTTP 500 server error', () => {
    const err = { status: 500, message: 'Internal Server Error' }
    const translated = translateError(err)
    assert.strictEqual(translated.title, 'Server problem')
  })

  it('translates ZodError validation issues into readable messages', () => {
    const zodError = new ZodError([
      {
        code: 'custom',
        message: 'Must be at least 3 characters',
        path: ['topicName'],
      },
    ])
    const translated = translateError(zodError)
    assert.strictEqual(translated.title, 'Validation error')
    assert(translated.message.includes('Must be at least 3 characters'))
  })
})

describe('INT-001 & INT-002: Cron API Route Behavior Audit', () => {
  it('returns 500 when CRON_SECRET is not configured in process.env', async () => {
    const originalSecret = process.env.CRON_SECRET
    delete process.env.CRON_SECRET

    try {
      const req = new NextRequest('http://localhost:3000/api/notifications/cron?type=MORNING')
      const res = await GET(req)
      assert.strictEqual(res.status, 500)
      const text = await res.text()
      assert.strictEqual(text, 'Cron not configured')
    } finally {
      if (originalSecret) process.env.CRON_SECRET = originalSecret
    }
  })

  it('returns 401 Unauthorized when authorization Bearer header is invalid', async () => {
    const originalSecret = process.env.CRON_SECRET
    process.env.CRON_SECRET = 'test-cron-secret-12345'

    try {
      const req = new NextRequest('http://localhost:3000/api/notifications/cron?type=MORNING', {
        headers: { authorization: 'Bearer wrong-secret' },
      })
      const res = await GET(req)
      assert.strictEqual(res.status, 401)
    } finally {
      if (originalSecret) process.env.CRON_SECRET = originalSecret
      else delete process.env.CRON_SECRET
    }
  })
})
