import { QUIZ_PARSER_CONFIG } from './config'
import type { OptionLetter, ParsedQuestion, QuizOption } from './types'

const PAPER_START_ONE_REGEX = /^\s*(?:Q\s*1\s*[.)]|1\s*[.)]\s)/
const QUESTION_START_REGEX = /^\s*(?:Q\s*(\d{1,3})\s*[.)]\s*|(\d{1,3})\s*[.)]\s+)(.*)$/
const OPTION_START_REGEX = /^\s*\(([a-e])\)\s*(.*)$/
const OPTION_A_REGEX = /^\s*\(a\)/
const OPTION_D_REGEX = /^\s*\(d\)/

function cleanInlineWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function joinWrappedLine(existing: string, next: string): string {
  const prev = existing.trimEnd()
  const curr = next.trim()
  if (!prev) return curr
  if (!curr) return prev

  // De-hyphenate wrapped words like "person-to-\nmerchant" -> keep hyphen on known compounds,
  // or join simple word breaks cleanly.
  if (prev.endsWith('-') && /^[a-z]/.test(curr)) {
    return `${prev}${curr}`
  }
  return `${prev} ${curr}`
}

/**
 * Finds the start of the actual question paper:
 * the first line matching /^\s*1\s*[.)]\s/ that has a line starting "(a)"
 * and a line starting "(d)" within the next 30 lines.
 */
export function findPaperStartIndex(lines: string[]): number {
  const lookahead = QUIZ_PARSER_CONFIG.paperStartLookaheadLines

  for (let i = 0; i < lines.length; i++) {
    if (!PAPER_START_ONE_REGEX.test(lines[i])) continue
    const end = Math.min(lines.length, i + lookahead + 1)
    let hasA = false
    let hasD = false

    for (let j = i + 1; j < end; j++) {
      if (OPTION_A_REGEX.test(lines[j])) hasA = true
      if (OPTION_D_REGEX.test(lines[j])) hasD = true
      if (hasA && hasD) return i
    }
  }

  return -1
}

/**
 * Parses question paper lines into structured questions.
 *
 * Rules:
 * - Discards everything before the paper start line (first "1."/"1)" with "(a)" and "(d)" within 30 lines).
 * - Accepts a new question when its number === lastAccepted + 1 and the open question has >= 2 options.
 * - A number of 1 starts a new block when a question is already open (supporting combined/multi-paper uploads).
 * - Numbered statements inside a question ("1.", "2.") do NOT start a new question.
 * - Option lines match /^\s*\(([a-e])\)/. Accepts 2 to 5 options; keeps wrapped text.
 * - Questions with fewer than 4 options are kept and listed with a warning.
 */
export function parseQuestions(rawLines: string[]): {
  questions: ParsedQuestion[]
  warnings: string[]
} {
  const lines = rawLines.map((l) => l.trim()).filter((l) => l.length > 0)
  const warnings: string[] = []

  const startIndex = findPaperStartIndex(lines)
  if (startIndex === -1) {
    return { questions: [], warnings }
  }

  const workingLines = lines.slice(startIndex)
  const questions: ParsedQuestion[] = []

  let current: {
    number: number
    stemLines: string[]
    options: QuizOption[]
  } | null = null
  let lastAcceptedNumber = 0
  let inOptions = false

  const finalizeCurrent = () => {
    if (!current) return
    const qWarnings: string[] = []

    const text = cleanInlineWhitespace(
      current.stemLines.reduce((acc, line) => {
        if (!acc) return line
        // Preserve line breaks before numbered statements ("1.", "2.") or "Which of the..."
        if (
          /^\s*(?:\d{1,2}\.|[ivxIVX]+\.|Which\s+of\s+the|How\s+many|Select\s+the|Consider\s+the)/i.test(
            line
          )
        ) {
          return `${acc}\n${line}`
        }
        return joinWrappedLine(acc, line)
      }, '')
    )

    // Restore intentional statement newlines after whitespace normalization
    const formattedText = current.stemLines
      .reduce<string[]>((blocks, line) => {
        const trimmed = line.trim()
        if (!trimmed) return blocks
        const startsNewParagraph =
          blocks.length > 0 &&
          /^(?:\d{1,2}\.\s|[ivxIVX]+\.\s|Which\s+of\s+the|How\s+many\s+of\s+the|Select\s+the\s+correct)/i.test(
            trimmed
          )
        if (blocks.length === 0 || startsNewParagraph) {
          blocks.push(trimmed)
        } else {
          blocks[blocks.length - 1] = joinWrappedLine(blocks[blocks.length - 1], trimmed)
        }
        return blocks
      }, [])
      .join('\n')

    const cleanedOptions = current.options.map((opt) => ({
      key: opt.key,
      text: cleanInlineWhitespace(opt.text),
    }))

    if (cleanedOptions.length >= 2) {
      if (cleanedOptions.length < 4) {
        const msg = `Question ${current.number} has only ${cleanedOptions.length} option(s).`
        qWarnings.push(msg)
        warnings.push(msg)
      }

      questions.push({
        number: current.number,
        text: formattedText || text,
        options: cleanedOptions,
        warnings: qWarnings,
      })
    }
    current = null
    inOptions = false
  }

  for (let i = 0; i < workingLines.length; i++) {
    const line = workingLines[i]

    // Stop if we hit a standalone key section header after collecting questions
    if (
      current &&
      current.options.length >= 2 &&
      QUIZ_PARSER_CONFIG.sectionMarkers.keySectionHeader.test(line)
    ) {
      finalizeCurrent()
      break
    }

    // Check inline "Answer: (x)" line (common in plain-text single-question files)
    if (
      current &&
      current.options.length >= 2 &&
      QUIZ_PARSER_CONFIG.sectionMarkers.inlineAnswerLine.test(line)
    ) {
      finalizeCurrent()
      break
    }

    const qMatch = line.match(QUESTION_START_REGEX)
    if (qMatch) {
      const qNum = Number.parseInt(qMatch[1] ?? qMatch[2], 10)
      const qRest = (qMatch[3] ?? '').trim()

      if (!current) {
        if (qNum === 1 || lastAcceptedNumber === 0) {
          current = { number: qNum, stemLines: qRest ? [qRest] : [], options: [] }
          lastAcceptedNumber = qNum
          inOptions = false
          continue
        }
      } else {
        const canAcceptNext =
          current.options.length >= 2 &&
          (qNum === lastAcceptedNumber + 1 || qNum === 1)

        if (canAcceptNext) {
          finalizeCurrent()
          current = { number: qNum, stemLines: qRest ? [qRest] : [], options: [] }
          lastAcceptedNumber = qNum
          inOptions = false
          continue
        }
      }
    }

    if (!current) continue

    const optMatch = line.match(OPTION_START_REGEX)
    if (optMatch) {
      const letter = optMatch[1].toLowerCase() as OptionLetter
      const optText = optMatch[2].trim()
      const expectedNextIndex = current.options.length

      // Accept sequential option letters (a, b, c, d, e) up to 5 options
      const order: OptionLetter[] = ['a', 'b', 'c', 'd', 'e']
      if (
        expectedNextIndex < 5 &&
        (letter === order[expectedNextIndex] ||
          !current.options.some((o) => o.key === letter))
      ) {
        current.options.push({ key: letter, text: optText })
        inOptions = true
        continue
      }
    }

    // Append wrapped continuation line
    if (inOptions && current.options.length > 0) {
      const lastOpt = current.options[current.options.length - 1]
      lastOpt.text = joinWrappedLine(lastOpt.text, line)
    } else {
      current.stemLines.push(line)
    }
  }

  finalizeCurrent()

  return { questions, warnings }
}
