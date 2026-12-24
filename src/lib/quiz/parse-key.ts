import { QUIZ_PARSER_CONFIG, VERDICT_LINE_REGEX } from './config'
import type {
  AnswerLetter,
  ExplanationVerdict,
  ParsedKeyEntry,
  ParsedKeyResult,
  QuizExplanation,
} from './types'

function joinWrapped(lines: string[]): string {
  let out = ''
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    if (!out) {
      out = line
    } else if (out.endsWith('-') && /^[a-z]/.test(line)) {
      out += line
    } else {
      out += ` ${line}`
    }
  }
  return out.replace(/\s+/g, ' ').trim()
}

function classifyVerdict(verdictWord: string): boolean | null {
  const upper = verdictWord.toUpperCase().replace(/\s+/g, ' ').trim()
  if (
    upper === 'INCORRECT' ||
    upper === 'INCORRECTLY MATCHED' ||
    upper === 'UNLIKELY'
  ) {
    return false
  }
  if (
    upper === 'CORRECT' ||
    upper === 'CORRECTLY MATCHED' ||
    upper === 'LIKELY'
  ) {
    return true
  }
  return null
}

function normalizeVerdictWord(verdictWord: string): string {
  return verdictWord.toUpperCase().replace(/\s+/g, ' ').trim()
}

function cleanLabel(rawLabel: string): string {
  return rawLabel.replace(/\s+/g, ' ').trim()
}

/**
 * Extracts structured verdict items (Option (a)-(e), Statement 1/I, Item, Pair, Row, Measure)
 * from explanation lines.
 */
function parseVerdicts(lines: string[]): {
  verdicts: ExplanationVerdict[]
  remainingLines: string[]
} {
  const verdicts: ExplanationVerdict[] = []
  const remainingLines: string[] = []
  let activeVerdict: { label: string; verdict: string; correct: boolean | null; lines: string[] } | null = null

  const flush = () => {
    if (!activeVerdict) return
    verdicts.push({
      label: activeVerdict.label,
      verdict: activeVerdict.verdict,
      correct: activeVerdict.correct,
      text: joinWrapped(activeVerdict.lines),
    })
    activeVerdict = null
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    const match = line.match(VERDICT_LINE_REGEX)
    if (match) {
      flush()
      const label = cleanLabel(match[1])
      const verdictWord = normalizeVerdictWord(match[2])
      const rest = (match[3] ?? '').trim()
      activeVerdict = {
        label,
        verdict: verdictWord,
        correct: classifyVerdict(verdictWord),
        lines: rest ? [rest] : [],
      }
      continue
    }

    if (activeVerdict) {
      activeVerdict.lines.push(line)
    } else {
      remainingLines.push(line)
    }
  }

  flush()
  return { verdicts, remainingLines }
}

/**
 * Parses a Format A ("N ANSWER X") explanation block into structured fields.
 */
function parseFormatAExplanation(blockLines: string[], headerTrailing: string): QuizExplanation {
  const { sectionMarkers, topicMarkers } = QUIZ_PARSER_CONFIG

  let headline = headerTrailing
    .replace(sectionMarkers.formatADifficultySuffix, '')
    .trim()

  const topicLines: string[] = []
  const pyqLines: string[] = []
  const strategyLines: string[] = []
  const backgroundLines: string[] = []
  const verdictLines: string[] = []
  const sourceLines: string[] = []

  type Section = 'intro' | 'topic' | 'pyq' | 'strategy' | 'background' | 'verdicts' | 'sources'
  let section: Section = 'intro'

  for (const rawLine of blockLines) {
    const line = rawLine.trim()
    if (!line) continue

    // Sources marker (can appear with letter-spacing: "S O U R C E S")
    const srcMatch = line.match(sectionMarkers.formatASources)
    if (srcMatch) {
      section = 'sources'
      if (srcMatch[1]?.trim()) sourceLines.push(srcMatch[1].trim())
      continue
    }

    if (section === 'sources') {
      sourceLines.push(line)
      continue
    }

    const pyqMatch = line.match(sectionMarkers.formatAPyq)
    if (pyqMatch) {
      section = 'pyq'
      if (pyqMatch[1]?.trim()) pyqLines.push(pyqMatch[1].trim())
      continue
    }

    const stratMatch = line.match(sectionMarkers.formatAStrategy)
    if (stratMatch) {
      section = 'strategy'
      if (stratMatch[1]?.trim()) strategyLines.push(stratMatch[1].trim())
      continue
    }

    const bgMatch = line.match(sectionMarkers.formatABackground)
    if (bgMatch) {
      section = 'background'
      if (bgMatch[1]?.trim()) backgroundLines.push(bgMatch[1].trim())
      continue
    }

    // Verdict line starts the verdicts section
    if (VERDICT_LINE_REGEX.test(line)) {
      section = 'verdicts'
      verdictLines.push(line)
      continue
    }

    if (section === 'verdicts') {
      verdictLines.push(line)
      continue
    }

    if (section === 'pyq') {
      pyqLines.push(line)
      continue
    }

    if (section === 'strategy') {
      strategyLines.push(line)
      continue
    }

    if (section === 'background') {
      backgroundLines.push(line)
      continue
    }

    // Before PYQ / STRATEGY / BACKGROUND: headline, topic, and format/trap meta tags
    if (topicMarkers.formatAMetaTag.test(line)) {
      continue
    }

    if (
      topicMarkers.formatATopicLine.test(line) ||
      line.includes(topicMarkers.formatATopicSeparator)
    ) {
      section = 'topic'
      topicLines.push(line)
      continue
    }

    if (section === 'topic') {
      // Wrapped topic continuation line (skip standalone difficulty/meta tags)
      if (!/^(?:EASY|MEDIUM|HARD|MODERATE)$/i.test(line)) {
        topicLines.push(line)
      }
      continue
    }

    if (section === 'intro') {
      if (!/^(?:EASY|MEDIUM|HARD|MODERATE)$/i.test(line)) {
        headline = headline ? `${headline} ${line}` : line
      }
    }
  }

  const { verdicts } = parseVerdicts(verdictLines)

  return {
    headline: headline.replace(/\s+/g, ' ').trim(),
    topic: joinWrapped(topicLines),
    pyq: joinWrapped(pyqLines),
    strategy: joinWrapped(strategyLines),
    background: joinWrapped(backgroundLines),
    verdicts,
    sources: joinWrapped(sourceLines),
  }
}

/**
 * Parses a Format B ("Question No.: N") explanation block into structured fields.
 */
function parseFormatBExplanation(
  blockLines: string[],
  headerTrailing: string
): { answer: AnswerLetter | null; explanation: QuizExplanation } {
  const { sectionMarkers, topicMarkers } = QUIZ_PARSER_CONFIG

  let answer: AnswerLetter | null = null
  const topicLines: string[] = []
  const strategyLines: string[] = []
  const detailLines: string[] = []
  const sourceLines: string[] = []

  // Extract microtopic from the header line if present
  const cleanedHeader = headerTrailing
    .replace(topicMarkers.formatBDifficultySuffix, '')
    .trim()
  if (topicMarkers.formatBMicrotopicPrefix.test(cleanedHeader)) {
    const mt = cleanedHeader.replace(topicMarkers.formatBMicrotopicPrefix, '').trim()
    if (mt) topicLines.push(mt)
  }

  type Section = 'meta' | 'strategy' | 'detail' | 'source'
  let section: Section = 'meta'

  for (const rawLine of blockLines) {
    const line = rawLine.trim()
    if (!line) continue

    const ansMatch = line.match(sectionMarkers.formatBAnswer)
    if (ansMatch) {
      answer = ansMatch[1].toUpperCase() as AnswerLetter
      continue
    }

    const srcMatch = line.match(sectionMarkers.formatBSource)
    if (srcMatch) {
      section = 'source'
      if (srcMatch[1]?.trim()) sourceLines.push(srcMatch[1].trim())
      continue
    }

    if (section === 'source') {
      sourceLines.push(line)
      continue
    }

    const detailMatch = line.match(sectionMarkers.formatBDetailedStart)
    if (detailMatch) {
      section = 'detail'
      if (detailMatch[1]?.trim()) detailLines.push(detailMatch[1].trim())
      continue
    }

    const routeMatch = line.match(sectionMarkers.formatBSolvingRoute)
    if (routeMatch) {
      section = 'strategy'
      if (routeMatch[1]?.trim()) strategyLines.push(routeMatch[1].trim())
      continue
    }

    if (section === 'detail') {
      detailLines.push(line)
      continue
    }

    if (section === 'strategy') {
      strategyLines.push(line)
      continue
    }

    // Wrapped microtopic line in metadata area
    if (section === 'meta' && !/^(?:Easy|Medium|Hard|Moderate)$/i.test(line)) {
      const cleaned = line.replace(topicMarkers.formatBDifficultySuffix, '').trim()
      if (cleaned) topicLines.push(cleaned)
    }
  }

  const { verdicts, remainingLines } = parseVerdicts(detailLines)
  const strategy = joinWrapped(strategyLines)
  const background = joinWrapped(remainingLines)
  const topic = joinWrapped(topicLines)

  // Headline: prefer the verdict matching "Option (x) is CORRECT", or topic
  const correctOptionVerdict = verdicts.find(
    (v) => /^Option\s*\(/i.test(v.label) && v.correct === true
  )
  const headline = correctOptionVerdict?.text || topic || ''

  return {
    answer,
    explanation: {
      headline,
      topic,
      pyq: '',
      strategy,
      background,
      verdicts,
      sources: joinWrapped(sourceLines),
    },
  }
}

/**
 * Parses Format A ("N ANSWER X") key lines and explanations.
 */
function parseFormatA(lines: string[]): ParsedKeyResult {
  const { formatAHeader } = QUIZ_PARSER_CONFIG.sectionMarkers
  const answers: Record<number, AnswerLetter> = {}
  const explanations: Record<number, QuizExplanation> = {}
  const entries: ParsedKeyEntry[] = []
  const warnings: string[] = []

  const blocks: Array<{ number: number; answer: AnswerLetter; trailing: string; lines: string[] }> = []
  let active: { number: number; answer: AnswerLetter; trailing: string; lines: string[] } | null = null

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    const m = line.match(formatAHeader)
    if (m) {
      const qNum = Number.parseInt(m[1], 10)
      const ans = m[2].toUpperCase() as AnswerLetter
      const trailing = (m[3] ?? '').trim()
      if (qNum >= 1) {
        if (active) blocks.push(active)
        active = { number: qNum, answer: ans, trailing, lines: [] }
        continue
      }
    }

    if (active) {
      active.lines.push(line)
    }
  }
  if (active) blocks.push(active)

  for (const block of blocks) {
    const explanation = parseFormatAExplanation(block.lines, block.trailing)
    answers[block.number] = block.answer
    explanations[block.number] = explanation
    entries.push({
      number: block.number,
      answer: block.answer,
      explanation,
    })
  }

  return {
    format: 'format_a',
    answers,
    explanations,
    entries,
    warnings,
  }
}

/**
 * Parses Format B ("Question No.: N") key lines and explanations.
 */
function parseFormatB(lines: string[]): ParsedKeyResult {
  const { formatBStart } = QUIZ_PARSER_CONFIG.sectionMarkers
  const answers: Record<number, AnswerLetter> = {}
  const explanations: Record<number, QuizExplanation> = {}
  const entries: ParsedKeyEntry[] = []
  const warnings: string[] = []

  const blocks: Array<{ number: number; trailing: string; lines: string[] }> = []
  let active: { number: number; trailing: string; lines: string[] } | null = null

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    const m = line.match(formatBStart)
    if (m) {
      const qNum = Number.parseInt(m[1], 10)
      const trailing = (m[2] ?? '').trim()
      if (qNum >= 1) {
        if (active) blocks.push(active)
        active = { number: qNum, trailing, lines: [] }
        continue
      }
    }

    if (active) {
      active.lines.push(line)
    }
  }
  if (active) blocks.push(active)

  for (const block of blocks) {
    const { answer, explanation } = parseFormatBExplanation(block.lines, block.trailing)
    if (!answer) {
      warnings.push(`Question ${block.number}: answer letter not found in key block.`)
      continue
    }
    answers[block.number] = answer
    explanations[block.number] = explanation
    entries.push({
      number: block.number,
      answer,
      explanation,
    })
  }

  return {
    format: 'format_b',
    answers,
    explanations,
    entries,
    warnings,
  }
}

/**
 * Parses plain text answer keys:
 * - "1. A", "2-B", "3) C", "4: (d)"
 * - "Answer: (b)" inside a combined question+answer text file
 */
function parsePlainKey(lines: string[]): ParsedKeyResult {
  const { keySectionHeader, plainAnswerLine, inlineAnswerLine } =
    QUIZ_PARSER_CONFIG.sectionMarkers

  const answers: Record<number, AnswerLetter> = {}
  const explanations: Record<number, QuizExplanation> = {}
  const entries: ParsedKeyEntry[] = []
  const warnings: string[] = []

  // First prefer lines after an explicit key section header if present
  const headerIdx = lines.findIndex((l) => keySectionHeader.test(l.trim()))
  const scanLines = headerIdx >= 0 ? lines.slice(headerIdx + 1) : lines

  for (const rawLine of scanLines) {
    const line = rawLine.trim()
    if (!line) continue

    const m = line.match(plainAnswerLine)
    if (m) {
      const qNum = Number.parseInt(m[1], 10)
      const ans = m[2].toUpperCase() as AnswerLetter
      if (qNum >= 1 && qNum <= 300) {
        answers[qNum] = ans
      }
    }
  }

  // Fallback: single-question inline "Answer: (b)" format
  if (Object.keys(answers).length === 0) {
    let activeQuestionNum = 0
    for (const rawLine of lines) {
      const line = rawLine.trim()
      const qMatch = line.match(/^\s*(?:Q\s*)?(\d{1,3})\s*[.)]\s+/)
      if (qMatch) {
        const candidate = Number.parseInt(qMatch[1], 10)
        if (activeQuestionNum === 0 || candidate === activeQuestionNum + 1) {
          activeQuestionNum = candidate
        }
      }
      const inlineMatch = line.match(inlineAnswerLine)
      if (inlineMatch) {
        const targetNum = activeQuestionNum > 0 ? activeQuestionNum : 1
        answers[targetNum] = inlineMatch[1].toUpperCase() as AnswerLetter
      }
    }
  }

  for (const key of Object.keys(answers).sort((a, b) => Number(a) - Number(b))) {
    const num = Number(key)
    entries.push({ number: num, answer: answers[num], explanation: null })
  }

  return {
    format: entries.length > 0 ? 'plain' : 'none',
    answers,
    explanations,
    entries,
    warnings,
  }
}

/**
 * Parses answer key text in Format A, Format B, or plain text format.
 * - Uses Format A if >= 10 matches of /(\d{1,3}) A\s?N\s?S\s?W\s?E\s?R ([A-D])/ are found.
 * - Uses Format B if "Question No.: N" blocks are present.
 * - Otherwise falls back to plain text key lines ("1. A", "2-B", "3) C", "Answer: (b)").
 */
export function parseKeyText(
  input: string | string[],
  options?: { minFormatAMatches?: number }
): ParsedKeyResult {
  const lines = Array.isArray(input) ? input : input.split(/\r?\n/)
  const joined = lines.join('\n')
  const minFormatA = options?.minFormatAMatches ?? QUIZ_PARSER_CONFIG.formatAMinMatches

  // 1. Format A check (>= minFormatA matches, default 10)
  const formatARe = new RegExp(
    QUIZ_PARSER_CONFIG.sectionMarkers.formatAHeaderGlobal.source,
    'g'
  )
  const formatAMatches = joined.match(formatARe) ?? []
  if (formatAMatches.length >= minFormatA) {
    return parseFormatA(lines)
  }

  // 2. Format B check ("Question No.: N")
  const formatBCount = lines.filter((l) =>
    QUIZ_PARSER_CONFIG.sectionMarkers.formatBStart.test(l.trim())
  ).length
  if (formatBCount >= 1) {
    return parseFormatB(lines)
  }

  // 3. Plain text key fallback
  return parsePlainKey(lines)
}

/**
 * Convenience helper returning structured explanations keyed by question number.
 */
export function parseKeyExplanations(
  input: string | string[]
): Record<number, QuizExplanation> {
  return parseKeyText(input).explanations
}

/**
 * Parses the page-1 "ANSWER KEY AT A GLANCE" summary table from Format A PDFs.
 * Useful for verification/testing against body answers.
 */
export function parseAtAGlanceTable(page1Lines: string[]): Record<number, AnswerLetter> {
  const table: Record<number, AnswerLetter> = {}
  let inTable = false

  for (const rawLine of page1Lines) {
    const line = rawLine.trim()
    if (!line) continue

    if (QUIZ_PARSER_CONFIG.sectionMarkers.formatAAtAGlance.test(line)) {
      inTable = true
      continue
    }

    if (!inTable) continue

    // Only accept lines composed exclusively of "N L" answer pairs
    const stripped = line.replace(/\b\d{1,3}\s+[A-D]\b/g, '').trim()
    if (stripped.length > 0) continue

    const pairs = line.matchAll(/\b(\d{1,3})\s+([A-D])\b/g)
    for (const pair of pairs) {
      const qNum = Number.parseInt(pair[1], 10)
      if (qNum >= 1 && qNum <= 200) {
        table[qNum] = pair[2].toUpperCase() as AnswerLetter
      }
    }
  }

  return table
}
