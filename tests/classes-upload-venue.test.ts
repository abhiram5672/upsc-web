import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import {
  convertDateToIso,
  splitTimeRange,
  parseTimetableFile,
} from '../src/lib/classes/parse-upload'
import { TIMETABLE_AI_PROMPT } from '../src/components/features/classes/upload-timetable-modal'
import { isMissingVenueError, insertClass } from '../src/lib/rpc/classes'
import type { SupabaseClient } from '@supabase/supabase-js'

describe('Classes Upload & Venue Feature', () => {
  it('1. converts DD-MM-YYYY to YYYY-MM-DD correctly', () => {
    assert.strictEqual(convertDateToIso('09-11-2026'), '2026-11-09')
    assert.strictEqual(convertDateToIso('9-11-2026'), '2026-11-09')
    assert.strictEqual(convertDateToIso('01-01-2027'), '2027-01-01')
    assert.strictEqual(convertDateToIso('28-02-2026'), '2026-02-28')
    assert.strictEqual(convertDateToIso('09/11/2026'), '2026-11-09')
    // Tolerates ISO if provided
    assert.strictEqual(convertDateToIso('2026-11-09'), '2026-11-09')

    // Invalid dates
    assert.strictEqual(convertDateToIso('31-02-2026'), null, 'Feb 31 is invalid')
    assert.strictEqual(convertDateToIso('invalid-date'), null)
    assert.strictEqual(convertDateToIso(''), null)
  })

  it('2. splits "9:00 AM - 1:00 PM" into 09:00:00 and 13:00:00', () => {
    const range1 = splitTimeRange('9:00 AM - 1:00 PM')
    assert.ok(range1)
    assert.strictEqual(range1.start, '09:00:00')
    assert.strictEqual(range1.end, '13:00:00')

    const range2 = splitTimeRange('09:30 AM - 12:30 PM')
    assert.ok(range2)
    assert.strictEqual(range2.start, '09:30:00')
    assert.strictEqual(range2.end, '12:30:00')

    const range3 = splitTimeRange('12:00 PM - 2:00 PM')
    assert.ok(range3)
    assert.strictEqual(range3.start, '12:00:00')
    assert.strictEqual(range3.end, '14:00:00')

    const range4 = splitTimeRange('14:00 - 17:00')
    assert.ok(range4)
    assert.strictEqual(range4.start, '14:00:00')
    assert.strictEqual(range4.end, '17:00:00')

    // Single time is not a range
    assert.strictEqual(splitTimeRange('9:00 AM'), null)
  })

  it('3. rejects a row where start time is not before end time with its row number', async () => {
    // In CSV, header is row 1, data is row 2
    const invalidCsv = `Date,Time,Subject,Faculty,Venue
09-11-2026,1:00 PM - 9:00 AM,Indian Polity,Dr. Sharma,Annex
`
    const fakeFile = {
      name: 'test.csv',
      size: invalidCsv.length,
      text: async () => invalidCsv,
    } as unknown as File

    const res = await parseTimetableFile(fakeFile)
    assert.strictEqual(res.items.length, 0)
    assert.ok(res.errors.length > 0)
    assert.ok(
      res.errors.some((err) =>
        err.includes('Row 2') && err.includes('must be before end time')
      ),
      `Expected error with Row 2 and start before end, got: ${res.errors.join(', ')}`
    )

    // In JSON, array index 0 is row 1
    const invalidJson = JSON.stringify([
      {
        Date: '09-11-2026',
        Time: '10:00 AM - 10:00 AM',
        Subject: 'Indian Polity',
        Faculty: 'Dr. Sharma',
        Venue: 'Annex',
      },
    ])
    const fakeFile2 = {
      name: 'equal.json',
      size: invalidJson.length,
      text: async () => invalidJson,
    } as unknown as File

    const res2 = await parseTimetableFile(fakeFile2)
    assert.strictEqual(res2.items.length, 0)
    assert.ok(
      res2.errors.some((err) =>
        err.includes('Row 1') && err.includes('must be before end time')
      ),
      `Expected JSON error with Row 1 and start before end, got: ${res2.errors.join(', ')}`
    )
  })

  it('4. successfully parses a valid CSV timetable row', async () => {
    const validCsv = `Date,Time,Subject,Faculty,Venue
09-11-2026,9:00 AM - 1:00 PM,Indian Polity,Dr. Sharma,Annex
10-11-2026,2:00 PM - 5:00 PM,Modern Indian History,Prof. Rao,Nalanda
`
    const fakeFile = {
      name: 'classes.csv',
      size: validCsv.length,
      text: async () => validCsv,
    } as unknown as File

    const res = await parseTimetableFile(fakeFile)
    assert.strictEqual(res.errors.length, 0)
    assert.strictEqual(res.items.length, 2)

    assert.deepStrictEqual(res.items[0], {
      class_date: '2026-11-09',
      start_time: '09:00:00',
      end_time: '13:00:00',
      subject: 'Indian Polity',
      teacher: 'Dr. Sharma',
      venue: 'Annex',
    })

    assert.deepStrictEqual(res.items[1], {
      class_date: '2026-11-10',
      start_time: '14:00:00',
      end_time: '17:00:00',
      subject: 'Modern Indian History',
      teacher: 'Prof. Rao',
      venue: 'Nalanda',
    })
  })

  it('5. fallback retries without venue when column is missing in database', async () => {
    // 1. Check isMissingVenueError detection
    const pgError42703 = {
      code: '42703',
      message: 'column "venue" of relation "classes" does not exist',
    }
    assert.strictEqual(isMissingVenueError(pgError42703), true)

    const pgrstError = {
      code: 'PGRST204',
      message: "Could not find the 'venue' column of 'classes' in the schema cache",
    }
    assert.strictEqual(isMissingVenueError(pgrstError), true)

    const unrelatedError = {
      code: '23505',
      message: 'duplicate key value violates unique constraint',
    }
    assert.strictEqual(isMissingVenueError(unrelatedError), false)

    // 2. Test insertClass fallback behavior
    let insertCalls = 0
    const payloadsReceived: Array<Record<string, unknown>> = []

    const mockSupabase = {
      from: (table: string) => {
        assert.strictEqual(table, 'classes')
        return {
          insert: (payload: Record<string, unknown>) => {
            insertCalls++
            payloadsReceived.push(payload)
            return {
              select: () => ({
                single: async () => {
                  if (payload.venue) {
                    // First call fails with missing venue column error
                    return { data: null, error: pgError42703 }
                  }
                  // Retry call succeeds
                  return {
                    data: { id: 'c-new', ...payload },
                    error: null,
                  }
                },
              }),
            }
          },
        }
      },
    } as unknown as SupabaseClient

    const result = await insertClass(mockSupabase, {
      user_id: 'user-1',
      class_date: '2026-11-09',
      start_time: '09:00:00',
      end_time: '13:00:00',
      subject: 'Polity',
      teacher: 'Dr. Sharma',
      venue: 'Annex',
    })

    assert.strictEqual(insertCalls, 2, 'Should retry on missing column error')
    assert.strictEqual(payloadsReceived[0].venue, 'Annex', 'First call includes venue')
    assert.strictEqual(payloadsReceived[1].venue, undefined, 'Retry call excludes venue')
    assert.strictEqual(result.venueDropped, true, 'Flags venueDropped as true')
    assert.ok(result.data, 'Class should be saved successfully on retry')
    assert.strictEqual(result.data?.subject, 'Polity')
  })

  it('6. verifies venue shows only when it has a value in classes-view', () => {
    const classesViewPath = path.resolve('src/components/features/classes/classes-view.tsx')
    const content = fs.readFileSync(classesViewPath, 'utf8')

    // Must check c.venue before rendering MapPin and text
    assert.ok(
      content.includes('{c.venue && ('),
      'Must conditionally render venue using {c.venue && ('
    )
    assert.ok(
      content.includes('<MapPin className="size-3.5" />'),
      'Must use MapPin icon for venue'
    )
    assert.ok(
      content.includes('<span>{c.venue}</span>'),
      'Must render venue text'
    )
    // Add Class form has max 60 chars trimmed
    assert.ok(
      content.includes('placeholder="e.g. Annex, Nalanda, Room 4"'),
      'Add Class form has venue placeholder'
    )
    assert.ok(
      content.includes('maxLength={60}'),
      'Add Class form enforces maxLength={60}'
    )
  })

  it('7. verifies the template file has the exact column order and no Online/Offline', () => {
    const csvPath = path.resolve('public/templates/timetable-example.csv')
    assert.ok(fs.existsSync(csvPath), 'timetable-example.csv must exist')
    const csvContent = fs.readFileSync(csvPath, 'utf8')
    const lines = csvContent.trim().split(/\r?\n/)
    assert.strictEqual(
      lines[0],
      'Date,Time,Subject,Faculty,Venue',
      'Header must be exactly Date,Time,Subject,Faculty,Venue'
    )
    assert.ok(
      !csvContent.toLowerCase().includes('online'),
      'Must NOT contain Online/Offline column'
    )
    assert.ok(
      !csvContent.toLowerCase().includes('offline'),
      'Must NOT contain Online/Offline column'
    )

    const jsonPath = path.resolve('public/templates/timetable-example.json')
    assert.ok(fs.existsSync(jsonPath), 'timetable-example.json must exist')
    const jsonContent = fs.readFileSync(jsonPath, 'utf8')
    const parsed = JSON.parse(jsonContent)
    assert.ok(Array.isArray(parsed) && parsed.length > 0)
    assert.deepStrictEqual(Object.keys(parsed[0]), ['Date', 'Time', 'Subject', 'Faculty', 'Venue'])
  })

  it('8. verifies the classes timetable AI prompt and confirms syllabus prompt is untouched', () => {
    // 1. Timetable AI prompt
    const columnHeaderLine = 'Date,Time,Subject,Faculty,Venue'
    assert.ok(
      TIMETABLE_AI_PROMPT.includes(columnHeaderLine),
      'Prompt must contain Date,Time,Subject,Faculty,Venue'
    )
    assert.ok(
      !columnHeaderLine.toLowerCase().includes('online'),
      'Column list must not contain Online'
    )
    assert.ok(
      !columnHeaderLine.toLowerCase().includes('offline'),
      'Column list must not contain Offline'
    )
    assert.ok(
      !TIMETABLE_AI_PROMPT.toLowerCase().includes('paper'),
      'Prompt must not contain paper'
    )
    assert.ok(
      !TIMETABLE_AI_PROMPT.toLowerCase().includes('subtopic'),
      'Prompt must not contain subtopic'
    )

    // Exact string match check
    const expectedPrompt = `I have a class timetable. Convert it into a CSV file with exactly these columns, in this order:

Date,Time,Subject,Faculty,Venue

Rules:
- Date must be in DD-MM-YYYY format (for example 09-11-2026).
- Time must be in the form "9:00 AM - 1:00 PM" (start time, a dash, end time).
- Subject is the class name.
- Faculty is the teacher's name. Leave it empty if not given.
- Venue is the place of the class (for example Annex or Nalanda). Leave it empty if not given.
- Do not add an Online/Offline column.
- Use one row per class.
- Put a value in every row for Date, Time, and Subject.
- If a value contains a comma, wrap it in double quotes.

Here is my timetable.

Return only the CSV, with no explanation as a downloadable file named timetable.csv, and also show the full CSV text so I can copy it.`

    assert.strictEqual(
      TIMETABLE_AI_PROMPT.replace(/\r\n/g, '\n'),
      expectedPrompt.replace(/\r\n/g, '\n'),
      'Prompt must match requested wording exactly'
    )

    // 2. Syllabus prompt is untouched in upload-syllabus-modal.tsx
    const syllabusModalPath = path.resolve(
      'src/components/features/syllabus/upload-syllabus-modal.tsx'
    )
    const syllabusModalContent = fs.readFileSync(syllabusModalPath, 'utf8')
    assert.ok(
      syllabusModalContent.includes('upsc-syllabus.json'),
      'Syllabus modal still has upsc-syllabus.json prompt'
    )
    assert.ok(
      syllabusModalContent.includes('"paper": one of GS1, GS2, GS3, GS4, or Optional'),
      'Syllabus modal prompt retains paper keys'
    )
  })

  it('9. rejects files over 2 MB or over 2,000 rows with clear messages', async () => {
    // Over 2 MB
    const largeFile = {
      name: 'large.csv',
      size: 3 * 1024 * 1024,
      text: async () => 'Date,Time,Subject,Faculty,Venue\n',
    } as unknown as File

    const resLarge = await parseTimetableFile(largeFile)
    assert.strictEqual(resLarge.items.length, 0)
    assert.strictEqual(resLarge.errors[0], 'File size exceeds the 2 MB limit.')

    // Over 2,000 rows
    const rows = ['Date,Time,Subject,Faculty,Venue']
    for (let i = 1; i <= 2005; i++) {
      rows.push(`09-11-2026,9:00 AM - 1:00 PM,Class ${i},Teacher,Venue`)
    }
    const longCsv = rows.join('\n')
    const longFile = {
      name: 'long.csv',
      size: longCsv.length,
      text: async () => longCsv,
    } as unknown as File

    const resLong = await parseTimetableFile(longFile)
    assert.strictEqual(resLong.items.length, 0)
    assert.ok(
      resLong.errors[0].includes('limit of 2,000 classes'),
      `Expected limit error, got: ${resLong.errors[0]}`
    )
  })
})
