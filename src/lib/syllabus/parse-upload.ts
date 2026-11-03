import {
  syllabusItemSchema,
  SYLLABUS_PAPERS,
  type SyllabusPaper,
  type SyllabusUploadItem,
} from './upload-schema'

export interface ParseSyllabusCounts {
  topics: number
  subtopics: number
}

export interface ParseSyllabusResult {
  items: SyllabusUploadItem[]
  errors: string[]
  counts: ParseSyllabusCounts
}

const MAX_FILE_SIZE = 2 * 1024 * 1024 // 2 MB
const MAX_TOPIC_COUNT = 2000

/**
 * Deduplicate subtopics inside a topic (case-insensitive) and trim whitespace.
 */
export function deduplicateSubtopics(subtopics: unknown[]): string[] {
  if (!Array.isArray(subtopics)) return []
  const seen = new Set<string>()
  const result: string[] = []

  for (const item of subtopics) {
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

function formatFieldPath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return 'item'
  if (path[0] === 'subtopics' && path.length > 1) {
    return 'subtopic'
  }
  return path.map(String).join('.')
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
 * Parses and validates an uploaded syllabus file (.json or .csv).
 */
export async function parseSyllabusFile(file: File): Promise<ParseSyllabusResult> {
  const emptyCounts: ParseSyllabusCounts = { topics: 0, subtopics: 0 }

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
      errors: [`Failed to read file: ${(err as Error).message}`],
      counts: emptyCounts,
    }
  }

  if (isJson) {
    return parseJsonSyllabus(text)
  } else {
    return parseCsvSyllabus(text)
  }
}

function parseJsonSyllabus(text: string): ParseSyllabusResult {
  const emptyCounts: ParseSyllabusCounts = { topics: 0, subtopics: 0 }
  let rawData: unknown

  try {
    rawData = JSON.parse(text)
  } catch (err: unknown) {
    return {
      items: [],
      errors: [`Invalid JSON format: ${(err as Error).message}`],
      counts: emptyCounts,
    }
  }

  if (!Array.isArray(rawData)) {
    return {
      items: [],
      errors: ['JSON file must contain an array of syllabus items.'],
      counts: emptyCounts,
    }
  }

  if (rawData.length === 0) {
    return {
      items: [],
      errors: ['File contains no syllabus topics.'],
      counts: emptyCounts,
    }
  }

  const errors: string[] = []
  const validItems: SyllabusUploadItem[] = []

  for (let idx = 0; idx < rawData.length; idx++) {
    const itemNumber = idx + 1
    const rawItem = rawData[idx]

    if (typeof rawItem !== 'object' || rawItem === null) {
      errors.push(`Item ${itemNumber}: must be an object`)
      continue
    }

    const parsed = syllabusItemSchema.safeParse(rawItem)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = formatFieldPath(issue.path)
        errors.push(`Item ${itemNumber}, ${field}: ${issue.message}`)
      }
    } else {
      const cleanedSubtopics = deduplicateSubtopics(parsed.data.subtopics)
      validItems.push({
        paper: parsed.data.paper,
        subject: parsed.data.subject,
        topic: parsed.data.topic,
        subtopics: cleanedSubtopics,
      })
    }
  }

  if (errors.length > 0) {
    return {
      items: [],
      errors,
      counts: emptyCounts,
    }
  }

  // Group by (paper, subject, topic) preserving file order
  const groupedMap = new Map<string, SyllabusUploadItem>()
  for (const item of validItems) {
    const key = `${item.paper}:::${item.subject.toLowerCase()}:::${item.topic.toLowerCase()}`
    const existing = groupedMap.get(key)
    if (!existing) {
      groupedMap.set(key, { ...item, subtopics: [...item.subtopics] })
    } else {
      for (const st of item.subtopics) {
        if (!existing.subtopics.some((s) => s.toLowerCase() === st.toLowerCase())) {
          existing.subtopics.push(st)
        }
      }
    }
  }

  const items = Array.from(groupedMap.values())

  if (items.length > MAX_TOPIC_COUNT) {
    return {
      items: [],
      errors: [
        `File contains more than 2,000 topics (found ${items.length}). The maximum allowed is 2,000.`,
      ],
      counts: emptyCounts,
    }
  }

  const totalSubtopics = items.reduce((sum, item) => sum + item.subtopics.length, 0)
  return {
    items,
    errors: [],
    counts: {
      topics: items.length,
      subtopics: totalSubtopics,
    },
  }
}

function parseCsvSyllabus(text: string): ParseSyllabusResult {
  const emptyCounts: ParseSyllabusCounts = { topics: 0, subtopics: 0 }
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
      errors: ['File is empty.'],
      counts: emptyCounts,
    }
  }

  // Validate header row
  const headerRow = rows[0]
  const headers = headerRow.fields.map((f) => f.trim().toLowerCase())
  const expectedHeaders = ['paper', 'subject', 'topic', 'subtopic']

  const isHeaderValid =
    headers.length === 4 &&
    expectedHeaders.every((exp, idx) => headers[idx] === exp)

  if (!isHeaderValid) {
    return {
      items: [],
      errors: ['CSV header must be: paper,subject,topic,subtopic'],
      counts: emptyCounts,
    }
  }

  if (rows.length === 1) {
    return {
      items: [],
      errors: ['File contains no syllabus topics.'],
      counts: emptyCounts,
    }
  }

  const errors: string[] = []
  const groupedMap = new Map<string, SyllabusUploadItem>()

  for (let r = 1; r < rows.length; r++) {
    const { rowNumber, fields } = rows[r]
    const rawPaper = (fields[0] ?? '').trim()
    const rawSubject = (fields[1] ?? '').trim()
    const rawTopic = (fields[2] ?? '').trim()
    const rawSubtopic = (fields[3] ?? '').trim()

    let rowHasError = false

    // Paper validation
    if (!rawPaper) {
      errors.push(`Row ${rowNumber}, paper: required`)
      rowHasError = true
    } else if (
      !SYLLABUS_PAPERS.includes(rawPaper as (typeof SYLLABUS_PAPERS)[number])
    ) {
      errors.push(`Row ${rowNumber}, paper: must be one of GS1, GS2, GS3, GS4, Optional`)
      rowHasError = true
    }

    // Subject validation
    if (!rawSubject) {
      errors.push(`Row ${rowNumber}, subject: required`)
      rowHasError = true
    } else if (rawSubject.length > 100) {
      errors.push(`Row ${rowNumber}, subject: max 100 characters`)
      rowHasError = true
    }

    // Topic validation
    if (!rawTopic) {
      errors.push(`Row ${rowNumber}, topic: required`)
      rowHasError = true
    } else if (rawTopic.length > 200) {
      errors.push(`Row ${rowNumber}, topic: max 200 characters`)
      rowHasError = true
    }

    // Subtopic validation (blank is allowed for no subtopics)
    if (rawSubtopic.length > 200) {
      errors.push(`Row ${rowNumber}, subtopic: max 200 characters`)
      rowHasError = true
    }

    if (!rowHasError) {
      const key = `${rawPaper}:::${rawSubject.toLowerCase()}:::${rawTopic.toLowerCase()}`
      let topicItem = groupedMap.get(key)
      if (!topicItem) {
        topicItem = {
          paper: rawPaper as SyllabusPaper,
          subject: rawSubject,
          topic: rawTopic,
          subtopics: [],
        }
        groupedMap.set(key, topicItem)
      }

      if (rawSubtopic.length > 0) {
        const subtopicLower = rawSubtopic.toLowerCase()
        const alreadyExists = topicItem.subtopics.some(
          (s) => s.toLowerCase() === subtopicLower
        )
        if (!alreadyExists) {
          topicItem.subtopics.push(rawSubtopic)
        }
      }
    }
  }

  if (errors.length > 0) {
    return {
      items: [],
      errors,
      counts: emptyCounts,
    }
  }

  const items = Array.from(groupedMap.values())

  if (items.length > MAX_TOPIC_COUNT) {
    return {
      items: [],
      errors: [
        `File contains more than 2,000 topics (found ${items.length}). The maximum allowed is 2,000.`,
      ],
      counts: emptyCounts,
    }
  }

  const totalSubtopics = items.reduce((sum, item) => sum + item.subtopics.length, 0)
  return {
    items,
    errors: [],
    counts: {
      topics: items.length,
      subtopics: totalSubtopics,
    },
  }
}
