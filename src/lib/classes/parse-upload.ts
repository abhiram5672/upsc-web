import { parseCsvRecords } from '@/lib/syllabus/parse-upload'
import type {
  ClassUploadItem,
  ParseTimetableCounts,
  ParseTimetableResult,
} from './upload-schema'

const MAX_FILE_SIZE = 2 * 1024 * 1024 // 2 MB
const MAX_CLASSES_COUNT = 2000

/**
 * Converts a DD-MM-YYYY (or DD/MM/YYYY) string to YYYY-MM-DD.
 * Also tolerates ISO YYYY-MM-DD if already provided.
 */
export function convertDateToIso(rawDate: string): string | null {
  if (!rawDate) return null
  const trimmed = rawDate.trim()

  // Match DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10)
    const month = parseInt(dmyMatch[2], 10)
    const year = parseInt(dmyMatch[3], 10)

    if (month < 1 || month > 12 || day < 1 || day > 31) return null

    const d = new Date(year, month - 1, day)
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
      return null
    }

    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }

  // Already YYYY-MM-DD
  const ymdMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/)
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10)
    const month = parseInt(ymdMatch[2], 10)
    const day = parseInt(ymdMatch[3], 10)

    if (month < 1 || month > 12 || day < 1 || day > 31) return null

    const d = new Date(year, month - 1, day)
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
      return null
    }

    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }

  return null
}

/**
 * Parses a single 12-hour or 24-hour time string into HH:MM:00 (24-hour).
 * Handles formats like: "9:00 AM", "09:00 AM", "1:00 PM", "9 AM", "13:00", "09:00:00".
 */
export function parseTimeStringTo24Hour(raw: string): string | null {
  if (!raw) return null
  const trimmed = raw.trim()

  // Pattern 1: 12-hour with AM/PM e.g. "9:00 AM", "1:00 PM", "9 AM", "12:15 pm"
  const ampmMatch = trimmed.match(/^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?\s*(am|pm)$/i)
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10)
    const minutes = ampmMatch[2] ? parseInt(ampmMatch[2], 10) : 0
    const seconds = ampmMatch[3] ? parseInt(ampmMatch[3], 10) : 0
    const period = ampmMatch[4].toUpperCase()

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
      return null
    }

    if (period === 'AM') {
      if (hours === 12) hours = 0
    } else {
      if (hours !== 12) hours += 12
    }

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }

  // Pattern 2: 24-hour e.g. "09:00", "13:00", "09:00:00"
  const h24Match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (h24Match) {
    const hours = parseInt(h24Match[1], 10)
    const minutes = parseInt(h24Match[2], 10)
    const seconds = h24Match[3] ? parseInt(h24Match[3], 10) : 0

    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
      return null
    }

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }

  return null
}

/**
 * Splits a time range string like "9:00 AM - 1:00 PM" into { start: "09:00:00", end: "13:00:00" }.
 */
export function splitTimeRange(rawRange: string): { start: string; end: string } | null {
  if (!rawRange) return null
  const trimmed = rawRange.trim()

  const parts = trimmed.split(/\s*[-–—]\s*|\s+to\s+/i)
  if (parts.length !== 2) return null

  const start = parseTimeStringTo24Hour(parts[0])
  const end = parseTimeStringTo24Hour(parts[1])

  if (!start || !end) return null
  return { start, end }
}

/**
 * Validates and converts a single candidate row object into a ClassUploadItem.
 */
function validateRow(
  rowNum: number,
  rawDate: unknown,
  rawTime: unknown,
  rawSubject: unknown,
  rawFaculty: unknown,
  rawVenue: unknown
): { item?: ClassUploadItem; errors: string[] } {
  const errors: string[] = []

  // 1. Date is required and must be DD-MM-YYYY
  const dateStr = String(rawDate || '').trim()
  let isoDate: string | null = null
  if (!dateStr) {
    errors.push(`Row ${rowNum}: Date is required.`)
  } else {
    isoDate = convertDateToIso(dateStr)
    if (!isoDate) {
      errors.push(`Row ${rowNum}: Invalid Date "${dateStr}". Must be in DD-MM-YYYY format.`)
    }
  }

  // 2. Time is required and must be in the form "9:00 AM - 1:00 PM"
  const timeStr = String(rawTime || '').trim()
  let startTime = ''
  let endTime = ''
  if (!timeStr) {
    errors.push(`Row ${rowNum}: Time is required.`)
  } else {
    const parsedRange = splitTimeRange(timeStr)
    if (!parsedRange) {
      errors.push(`Row ${rowNum}: Invalid Time "${timeStr}". Must be in the form "9:00 AM - 1:00 PM".`)
    } else {
      startTime = parsedRange.start
      endTime = parsedRange.end

      // Start time must be before end time
      if (startTime >= endTime) {
        errors.push(`Row ${rowNum}: Start time (${startTime}) must be before end time (${endTime}).`)
      }
    }
  }

  // 3. Subject is required
  const subjectStr = String(rawSubject || '').trim()
  if (!subjectStr) {
    errors.push(`Row ${rowNum}: Subject is required.`)
  }

  // 4. Faculty is optional
  const teacherStr = rawFaculty ? String(rawFaculty).trim().slice(0, 100) : undefined

  // 5. Venue is optional (max 60 chars trimmed)
  const venueStr = rawVenue ? String(rawVenue).trim().slice(0, 60) : undefined

  if (errors.length > 0 || !isoDate || !startTime || !endTime || !subjectStr) {
    return { errors }
  }

  const item: ClassUploadItem = {
    class_date: isoDate,
    start_time: startTime,
    end_time: endTime,
    subject: subjectStr,
    teacher: teacherStr || undefined,
    venue: venueStr || undefined,
  }

  return { item, errors: [] }
}

/**
 * Parses and validates an uploaded timetable file (.json or .csv).
 */
export async function parseTimetableFile(file: File): Promise<ParseTimetableResult> {
  const emptyCounts: ParseTimetableCounts = { classes: 0 }

  // 1. File size check (max 2 MB)
  if (file.size > MAX_FILE_SIZE) {
    return {
      items: [],
      errors: ['File size exceeds the 2 MB limit.'],
      counts: emptyCounts,
    }
  }

  const fileName = (file.name || '').toLowerCase()
  const isJson = fileName.endsWith('.json')
  const isCsv = fileName.endsWith('.csv')

  if (!isJson && !isCsv) {
    return {
      items: [],
      errors: ['Unsupported file format. Please upload a .json or .csv file.'],
      counts: emptyCounts,
    }
  }

  let text: string
  try {
    text = await file.text()
  } catch (err: unknown) {
    return {
      items: [],
      errors: [(err as Error).message || 'Failed to read file.'],
      counts: emptyCounts,
    }
  }

  if (!text || text.trim().length === 0) {
    return {
      items: [],
      errors: ['The uploaded file is empty.'],
      counts: emptyCounts,
    }
  }

  if (isJson) {
    return parseJsonTimetable(text)
  } else {
    return parseCsvTimetable(text)
  }
}

function parseJsonTimetable(text: string): ParseTimetableResult {
  const emptyCounts: ParseTimetableCounts = { classes: 0 }
  let parsed: unknown

  try {
    parsed = JSON.parse(text)
  } catch {
    return {
      items: [],
      errors: ['Invalid JSON syntax. Please check the file formatting.'],
      counts: emptyCounts,
    }
  }

  if (!Array.isArray(parsed)) {
    return {
      items: [],
      errors: ['JSON must contain an array of class objects.'],
      counts: emptyCounts,
    }
  }

  if (parsed.length === 0) {
    return {
      items: [],
      errors: ['The uploaded file is empty.'],
      counts: emptyCounts,
    }
  }

  if (parsed.length > MAX_CLASSES_COUNT) {
    return {
      items: [],
      errors: [`File exceeds the limit of 2,000 classes.`],
      counts: emptyCounts,
    }
  }

  const items: ClassUploadItem[] = []
  const allErrors: string[] = []

  for (let idx = 0; idx < parsed.length; idx++) {
    const raw = parsed[idx]
    const rowNum = idx + 1

    if (!raw || typeof raw !== 'object') {
      allErrors.push(`Row ${rowNum}: Item must be an object.`)
      continue
    }

    const obj = raw as Record<string, unknown>
    // Look up fields case-insensitively
    const getField = (names: string[]): unknown => {
      for (const key of Object.keys(obj)) {
        if (names.includes(key.toLowerCase().trim())) {
          return obj[key]
        }
      }
      return undefined
    }

    const rawDate = getField(['date'])
    const rawTime = getField(['time'])
    const rawSubject = getField(['subject'])
    const rawFaculty = getField(['faculty', 'teacher'])
    const rawVenue = getField(['venue'])

    const { item, errors } = validateRow(
      rowNum,
      rawDate,
      rawTime,
      rawSubject,
      rawFaculty,
      rawVenue
    )

    if (errors.length > 0) {
      allErrors.push(...errors)
    } else if (item) {
      items.push(item)
    }
  }

  return {
    items: allErrors.length > 0 ? [] : items,
    errors: allErrors,
    counts: { classes: allErrors.length > 0 ? 0 : items.length },
  }
}

function parseCsvTimetable(text: string): ParseTimetableResult {
  const emptyCounts: ParseTimetableCounts = { classes: 0 }
  const { rows, errors: csvSyntaxErrors } = parseCsvRecords(text)

  if (csvSyntaxErrors.length > 0) {
    return {
      items: [],
      errors: csvSyntaxErrors,
      counts: emptyCounts,
    }
  }

  if (rows.length === 0) {
    return {
      items: [],
      errors: ['The uploaded file is empty.'],
      counts: emptyCounts,
    }
  }

  // Header row
  const headerFields = rows[0].fields.map((f) => f.toLowerCase().trim())
  const dateIdx = headerFields.findIndex((h) => h === 'date')
  const timeIdx = headerFields.findIndex((h) => h === 'time')
  const subjectIdx = headerFields.findIndex((h) => h === 'subject')
  const facultyIdx = headerFields.findIndex((h) => h === 'faculty' || h === 'teacher')
  const venueIdx = headerFields.findIndex((h) => h === 'venue')

  const missingColumns: string[] = []
  if (dateIdx === -1) missingColumns.push('Date')
  if (timeIdx === -1) missingColumns.push('Time')
  if (subjectIdx === -1) missingColumns.push('Subject')

  if (missingColumns.length > 0) {
    return {
      items: [],
      errors: [`Missing required columns in CSV header: ${missingColumns.join(', ')}`],
      counts: emptyCounts,
    }
  }

  const dataRows = rows.slice(1)
  if (dataRows.length === 0) {
    return {
      items: [],
      errors: ['The uploaded file contains headers but no data rows.'],
      counts: emptyCounts,
    }
  }

  if (dataRows.length > MAX_CLASSES_COUNT) {
    return {
      items: [],
      errors: [`File exceeds the limit of 2,000 classes.`],
      counts: emptyCounts,
    }
  }

  const items: ClassUploadItem[] = []
  const allErrors: string[] = []

  for (const row of dataRows) {
    const rawDate = row.fields[dateIdx]
    const rawTime = row.fields[timeIdx]
    const rawSubject = row.fields[subjectIdx]
    const rawFaculty = facultyIdx !== -1 ? row.fields[facultyIdx] : undefined
    const rawVenue = venueIdx !== -1 ? row.fields[venueIdx] : undefined

    const { item, errors } = validateRow(
      row.rowNumber,
      rawDate,
      rawTime,
      rawSubject,
      rawFaculty,
      rawVenue
    )

    if (errors.length > 0) {
      allErrors.push(...errors)
    } else if (item) {
      items.push(item)
    }
  }

  return {
    items: allErrors.length > 0 ? [] : items,
    errors: allErrors,
    counts: { classes: allErrors.length > 0 ? 0 : items.length },
  }
}
