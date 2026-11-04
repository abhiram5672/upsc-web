import { ptsUploadItemSchema, type PtsUploadItem } from './upload-schema'

export interface ParsePtsCounts {
  tests: number
  topics: number
}

export interface ParsePtsResult {
  items: PtsUploadItem[]
  errors: string[]
  counts: ParsePtsCounts
}

const MAX_FILE_SIZE = 3 * 1024 * 1024 // 3 MB
const MAX_TESTS_COUNT = 500

/**
 * Deduplicate topics within a test (case-insensitive) and trim whitespace.
 */
export function deduplicateTopics(topics: unknown[]): string[] {
  if (!Array.isArray(topics)) return []
  const seen = new Set<string>()
  const result: string[] = []

  for (const item of topics) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (!trimmed) continue
    const lower = trimmed.toLowerCase()
    if (!seen.has(lower)) {
      seen.add(lower)
      result.push(trimmed)
    }
  }

  return result
}

/**
 * Pure RFC-4180 CSV record parser.
 * Handles quoted fields, embedded commas, double quotes (""), and newlines.
 */
export function parseCsvRecords(
  text: string
): { rows: { rowNumber: number; fields: string[] }[]; errors: string[] } {
  const rows: { rowNumber: number; fields: string[] }[] = []
  const errors: string[] = []

  let inQuotes = false
  let currentField = ''
  let currentFields: string[] = []
  let rowStartLine = 1
  let currentLine = 1

  const cleanText = text.replace(/^\uFEFF/, '')

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i]
    const nextChar = cleanText[i + 1]

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentField += '"'
        i++ // Skip escaped quote
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      currentFields.push(currentField)
      currentField = ''
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++
      }
      currentFields.push(currentField)
      currentField = ''

      if (currentFields.some((f) => f.trim().length > 0)) {
        rows.push({ rowNumber: rowStartLine, fields: currentFields })
      }
      currentLine++
      rowStartLine = currentLine
      currentFields = []
    } else {
      if (char === '\n') {
        currentLine++
      }
      currentField += char
    }
  }

  if (inQuotes) {
    errors.push(`Row ${rowStartLine}: Unclosed quoted field`)
  }

  if (currentField.length > 0 || currentFields.length > 0) {
    currentFields.push(currentField)
    if (currentFields.some((f) => f.trim().length > 0)) {
      rows.push({ rowNumber: rowStartLine, fields: currentFields })
    }
  }

  return { rows, errors }
}

/**
 * Parses and validates an uploaded exam series file (.json or .csv).
 */
export async function parsePtsFile(file: File): Promise<ParsePtsResult> {
  const emptyCounts: ParsePtsCounts = { tests: 0, topics: 0 }

  // 1. File size check
  if (file.size > MAX_FILE_SIZE) {
    return {
      items: [],
      errors: ['File size exceeds the 3 MB limit.'],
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
      errors: [`Failed to read file: ${(err as Error).message || 'Unknown error'}`],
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
    return parseJsonSchedule(text)
  } else {
    return parseCsvSchedule(text)
  }
}

/**
 * Parse JSON schedule. Supports:
 * - Direct array: [ { test_no, title, topics: [...] } ]
 * - Object wrapper: { "tests": [...] } or { "exams": [...] } or { "data": [...] }
 */
function parseJsonSchedule(text: string): ParsePtsResult {
  const emptyCounts: ParsePtsCounts = { tests: 0, topics: 0 }
  let parsed: unknown

  try {
    parsed = JSON.parse(text)
  } catch (err: unknown) {
    return {
      items: [],
      errors: [`Invalid JSON syntax: ${(err as Error).message}`],
      counts: emptyCounts,
    }
  }

  let rawList: unknown[] = []
  if (Array.isArray(parsed)) {
    rawList = parsed
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>
    if (Array.isArray(obj.tests)) {
      rawList = obj.tests
    } else if (Array.isArray(obj.exams)) {
      rawList = obj.exams
    } else if (Array.isArray(obj.data)) {
      rawList = obj.data
    } else {
      return {
        items: [],
        errors: ['Expected a JSON array of tests or an object with a "tests" array.'],
        counts: emptyCounts,
      }
    }
  } else {
    return {
      items: [],
      errors: ['Expected a JSON array of tests.'],
      counts: emptyCounts,
    }
  }

  if (rawList.length === 0) {
    return {
      items: [],
      errors: ['The JSON file contains no tests.'],
      counts: emptyCounts,
    }
  }

  if (rawList.length > MAX_TESTS_COUNT) {
    return {
      items: [],
      errors: [`File exceeds maximum allowed ${MAX_TESTS_COUNT} tests per upload.`],
      counts: emptyCounts,
    }
  }

  const items: PtsUploadItem[] = []
  const errors: string[] = []
  let totalTopics = 0

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i]
    if (!item || typeof item !== 'object') {
      errors.push(`Item ${i + 1}: Must be an object with test details`)
      continue
    }

    const obj = item as Record<string, unknown>
    // Normalize topics: accept array of strings or comma/newline separated string
    let rawTopics: unknown[] = []
    if (Array.isArray(obj.topics)) {
      rawTopics = obj.topics
    } else if (Array.isArray(obj.chapters)) {
      rawTopics = obj.chapters
    } else if (typeof obj.topics === 'string') {
      rawTopics = obj.topics.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean)
    }

    const dedupedTopics = deduplicateTopics(rawTopics)

    // Normalize covers: array or comma/semicolon separated
    let rawCovers: string[] = []
    if (Array.isArray(obj.covers)) {
      rawCovers = obj.covers.map(String).map((s) => s.trim()).filter(Boolean)
    } else if (typeof obj.covers === 'string') {
      rawCovers = obj.covers.split(/[,;]+/).map((s) => s.trim()).filter(Boolean)
    }

    const candidate = {
      test_no: obj.test_no ?? obj.testNo ?? '',
      title: obj.title ?? obj.test_title ?? obj.name ?? '',
      type: obj.type ?? 'PTS test',
      test_date: obj.test_date ?? obj.testDate ?? obj.date ?? null,
      covers: rawCovers,
      notes: obj.notes ?? obj.description ?? '',
      topics: dedupedTopics,
    }

    const parseResult = ptsUploadItemSchema.safeParse(candidate)
    if (!parseResult.success) {
      for (const issue of parseResult.error.issues) {
        errors.push(`Test ${i + 1} (${candidate.title || 'Untitled'}): ${issue.path.join('.') || 'field'} - ${issue.message}`)
      }
    } else {
      items.push(parseResult.data)
      totalTopics += parseResult.data.topics.length
    }
  }

  return {
    items,
    errors,
    counts: { tests: items.length, topics: totalTopics },
  }
}

/**
 * Parse CSV schedule.
 * Expected columns: test_no, title, type, test_date, covers, notes, topic
 * Rows with matching test_no (or title if test_no empty) are aggregated together.
 */
function parseCsvSchedule(text: string): ParsePtsResult {
  const emptyCounts: ParsePtsCounts = { tests: 0, topics: 0 }
  const { rows, errors: csvErrors } = parseCsvRecords(text)

  if (csvErrors.length > 0) {
    return {
      items: [],
      errors: csvErrors,
      counts: emptyCounts,
    }
  }

  if (rows.length === 0) {
    return {
      items: [],
      errors: ['The CSV file is empty.'],
      counts: emptyCounts,
    }
  }

  // Header inspection
  const headerRow = rows[0]
  const headers = headerRow.fields.map((h) => h.trim().toLowerCase())

  const testNoIdx = headers.findIndex((h) => h === 'test_no' || h === 'test no' || h === 'testno' || h === 'test #')
  const titleIdx = headers.findIndex((h) => h === 'title' || h === 'test_title' || h === 'test title' || h === 'name')
  const typeIdx = headers.findIndex((h) => h === 'type' || h === 'test_type' || h === 'test type')
  const dateIdx = headers.findIndex((h) => h === 'test_date' || h === 'date' || h === 'scheduled_date')
  const coversIdx = headers.findIndex((h) => h === 'covers' || h === 'covered_tests')
  const notesIdx = headers.findIndex((h) => h === 'notes' || h === 'description' || h === 'remarks')
  const topicIdx = headers.findIndex((h) => h === 'topic' || h === 'topics' || h === 'chapter' || h === 'syllabus')

  if (titleIdx === -1 && testNoIdx === -1) {
    return {
      items: [],
      errors: [
        `Missing required column: "title" or "test_no". Found columns: ${headers.join(', ')}`,
      ],
      counts: emptyCounts,
    }
  }

  // Aggregate rows into test groups
  const testMap = new Map<
    string,
    {
      test_no: string
      title: string
      type: string
      test_date: string | null
      covers: string[]
      notes: string
      topics: string[]
      rowNumber: number
    }
  >()

  const errors: string[] = []

  for (let i = 1; i < rows.length; i++) {
    const { rowNumber, fields } = rows[i]
    const testNo = testNoIdx >= 0 ? (fields[testNoIdx] || '').trim() : ''
    const title = titleIdx >= 0 ? (fields[titleIdx] || '').trim() : ''
    const type = typeIdx >= 0 ? (fields[typeIdx] || '').trim() : 'PTS test'
    const testDate = dateIdx >= 0 ? (fields[dateIdx] || '').trim() : null
    const coversRaw = coversIdx >= 0 ? (fields[coversIdx] || '').trim() : ''
    const notes = notesIdx >= 0 ? (fields[notesIdx] || '').trim() : ''
    const topic = topicIdx >= 0 ? (fields[topicIdx] || '').trim() : ''

    const key = testNo ? testNo.toLowerCase() : title.toLowerCase()
    if (!key) {
      errors.push(`Row ${rowNumber}: Empty test_no and title`)
      continue
    }

    if (!testMap.has(key)) {
      const coversList = coversRaw
        ? coversRaw.split(/[,;]+/).map((s) => s.trim()).filter(Boolean)
        : []
      testMap.set(key, {
        test_no: testNo,
        title: title || testNo,
        type: type || 'PTS test',
        test_date: testDate || null,
        covers: coversList,
        notes,
        topics: topic ? [topic] : [],
        rowNumber,
      })
    } else {
      const existing = testMap.get(key)!
      if (topic) {
        existing.topics.push(topic)
      }
      if (!existing.title && title) existing.title = title
      if (!existing.test_date && testDate) existing.test_date = testDate
      if (!existing.notes && notes) existing.notes = notes
    }
  }

  const items: PtsUploadItem[] = []
  let totalTopics = 0

  for (const entry of testMap.values()) {
    const dedupedTopics = deduplicateTopics(entry.topics)
    const candidate = {
      test_no: entry.test_no,
      title: entry.title,
      type: entry.type,
      test_date: entry.test_date,
      covers: entry.covers,
      notes: entry.notes,
      topics: dedupedTopics,
    }

    const parseResult = ptsUploadItemSchema.safeParse(candidate)
    if (!parseResult.success) {
      for (const issue of parseResult.error.issues) {
        errors.push(`Row ${entry.rowNumber}: ${issue.path.join('.') || 'field'} - ${issue.message}`)
      }
    } else {
      items.push(parseResult.data)
      totalTopics += parseResult.data.topics.length
    }
  }

  return {
    items,
    errors,
    counts: { tests: items.length, topics: totalTopics },
  }
}
