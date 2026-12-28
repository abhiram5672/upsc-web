import type {
  CaContentFile,
  CaCue,
  CaCueOption,
  CaTopic,
  CaValidationResult,
} from './types'

export const CA_MONTHS: ReadonlyArray<{
  month: number
  short: string
  name: string
}> = [
  { month: 1, short: 'Jan', name: 'January' },
  { month: 2, short: 'Feb', name: 'February' },
  { month: 3, short: 'Mar', name: 'March' },
  { month: 4, short: 'Apr', name: 'April' },
  { month: 5, short: 'May', name: 'May' },
  { month: 6, short: 'Jun', name: 'June' },
  { month: 7, short: 'Jul', name: 'July' },
  { month: 8, short: 'Aug', name: 'August' },
  { month: 9, short: 'Sep', name: 'September' },
  { month: 10, short: 'Oct', name: 'October' },
  { month: 11, short: 'Nov', name: 'November' },
]

export function formatCaMonthShort(month: number): string {
  return CA_MONTHS.find((m) => m.month === month)?.short ?? `M${month}`
}

export function formatCaMonthYear(month: number, year: number): string {
  const name = CA_MONTHS.find((m) => m.month === month)?.name ?? `Month ${month}`
  return `${name} ${year}`
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
}

/**
 * Turns <br> tags into line breaks, removes all other HTML tags,
 * and decodes HTML entities so text can be safely rendered as plain text.
 */
export function cleanCaText(input: string): string {
  if (!input) return ''

  const withBreaks = input
    .replace(/\r\n?/g, '\n')
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')

  const withoutTags = withBreaks.replace(/<[^>]*>/g, '')

  const decoded = withoutTags.replace(
    /&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g,
    (match, entity: string) => {
      if (entity.startsWith('#x') || entity.startsWith('#X')) {
        const code = Number.parseInt(entity.slice(2), 16)
        return Number.isFinite(code) ? String.fromCodePoint(code) : match
      }
      if (entity.startsWith('#')) {
        const code = Number.parseInt(entity.slice(1), 10)
        return Number.isFinite(code) ? String.fromCodePoint(code) : match
      }
      const key = entity.toLowerCase()
      return key in NAMED_ENTITIES ? NAMED_ENTITIES[key] : match
    }
  )

  return decoded.trim()
}

/**
 * Case-insensitive search matching topic title or subject.
 * Returns an empty array for an empty or whitespace-only query.
 */
export function searchCaTopics(
  topics: readonly CaTopic[],
  query: string
): CaTopic[] {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return []

  return topics.filter(
    (topic) =>
      topic.title.toLowerCase().includes(normalized) ||
      topic.subject.toLowerCase().includes(normalized)
  )
}

/**
 * Finds the previous and next topics within the same subject,
 * ordered by sort_order (then id).
 */
export function getAdjacentTopicsInSubject(
  topics: readonly CaTopic[],
  currentId: number
): { prev: CaTopic | null; next: CaTopic | null } {
  const current = topics.find((t) => t.id === currentId)
  if (!current) return { prev: null, next: null }

  const sameSubject = topics
    .filter((t) => t.subject_id === current.subject_id)
    .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)

  const index = sameSubject.findIndex((t) => t.id === currentId)
  if (index === -1) return { prev: null, next: null }

  return {
    prev: index > 0 ? sameSubject[index - 1] : null,
    next: index < sameSubject.length - 1 ? sameSubject[index + 1] : null,
  }
}

/**
 * Builds deterministic cue options (answer + distractors) for a topic.
 * Deterministic ordering avoids hydration mismatches while spreading the
 * correct answer across all option positions.
 */
export function buildCueOptions(cue: CaCue, seed: number): CaCueOption[] {
  const items: Array<{ text: string; isCorrect: boolean }> = [
    { text: cue.answer, isCorrect: true },
    ...cue.distractors.slice(0, 3).map((d) => ({ text: d, isCorrect: false })),
  ]

  // Simple deterministic Fisher-Yates shuffle using LCG seeded with topic id
  let state = (Math.abs(Math.trunc(seed)) * 2654435761 + 1013904223) >>> 0
  for (let i = items.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const j = state % (i + 1)
    const temp = items[i]
    items[i] = items[j]
    items[j] = temp
  }

  return items.map((item, index) => ({
    index,
    text: item.text,
    isCorrect: item.isCorrect,
  }))
}

export const EXPECTED_CA_TOPIC_COUNT = 1070

/**
 * Validates Current Affairs content JSON before importing into Supabase.
 */
export function validateCaContent(data: CaContentFile): CaValidationResult {
  const errors: string[] = []

  if (!data || !Array.isArray(data.topics)) {
    return { valid: false, errors: ['Content JSON must contain a topics array.'] }
  }

  if (data.topics.length !== EXPECTED_CA_TOPIC_COUNT) {
    errors.push(
      `Expected ${EXPECTED_CA_TOPIC_COUNT} topics, found ${data.topics.length}.`
    )
  }

  const seenIds = new Set<number>()
  const seenSortOrders = new Set<number>()

  for (const topic of data.topics) {
    const label = `Topic id=${String(topic?.id)}`

    if (!Number.isInteger(topic?.id)) {
      errors.push(`${label} has an invalid integer id.`)
    } else if (seenIds.has(topic.id)) {
      errors.push(`Duplicate topic id: ${topic.id}.`)
    } else {
      seenIds.add(topic.id)
    }

    if (!Number.isInteger(topic?.sort_order)) {
      errors.push(`${label} has an invalid sort_order.`)
    } else if (seenSortOrders.has(topic.sort_order)) {
      errors.push(`Duplicate sort_order: ${topic.sort_order}.`)
    } else {
      seenSortOrders.add(topic.sort_order)
    }

    if (!Number.isInteger(topic?.month) || topic.month < 1 || topic.month > 11) {
      errors.push(
        `${label} has invalid month ${String(topic?.month)} (expected 1 to 11).`
      )
    }

    if (
      !Array.isArray(topic?.facts) ||
      topic.facts.length === 0 ||
      !topic.facts.some((f) => typeof f === 'string' && f.trim().length > 0)
    ) {
      errors.push(`${label} must have at least one non-empty fact.`)
    }

    if (
      !topic?.cue ||
      typeof topic.cue.prompt !== 'string' ||
      topic.cue.prompt.trim().length === 0
    ) {
      errors.push(`${label} has an empty cue prompt.`)
    }

    if (
      !topic?.cue ||
      typeof topic.cue.answer !== 'string' ||
      topic.cue.answer.trim().length === 0
    ) {
      errors.push(`${label} has an empty cue answer.`)
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}
