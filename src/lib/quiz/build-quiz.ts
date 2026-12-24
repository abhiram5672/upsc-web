import { QUIZ_PARSER_CONFIG } from './config'
import { findPaperStartIndex, parseQuestions } from './parse-questions'
import { parseKeyText } from './parse-key'
import type {
  AnswerLetter,
  BuildQuizResult,
  DetectedFileKind,
  ParsedKeyResult,
  QuizQuestion,
  QuizReviewFilter,
  QuizReviewItem,
  QuizScoreSummary,
  QuizWarning,
} from './types'

export interface SplitQuestionAnswerResult {
  questionText: string
  answerSection: string
  format: 'format_a' | 'format_b' | 'none'
}

const EMBEDDED_OPTION_START_RE = /^\s*\(([a-e])\)/

/**
 * Splits a trailing Format A ("N ANSWER X") or Format B ("Question No.: N ... Answer: (x)")
 * answer section from extracted question-file text.
 *
 * Returns `{ questionText, answerSection, format }` where `answerSection` starts at
 * the first valid answer-block header and runs to the end of the file.
 * Does NOT split inline `"Answer: (x)"` lines or plain key sections, and does not
 * split files that have no question paper start.
 */
export function splitQuestionAndAnswerSection(
  input: string | string[]
): SplitQuestionAnswerResult {
  const rawLines = Array.isArray(input) ? input : input.split(/\r?\n/)
  const trimmedLines = rawLines.map((l) => l.trim())
  const fullText = rawLines.join('\n')

  const paperStartIdx = findPaperStartIndex(trimmedLines)
  if (paperStartIdx === -1) {
    return { questionText: fullText, answerSection: '', format: 'none' }
  }

  // Advance past the first question's opening stem and at least 2 options
  // so answer-block detection cannot trigger inside Q1's preamble.
  let minSearchIdx = paperStartIdx + 1
  let seenOptions = 0
  for (let i = paperStartIdx + 1; i < trimmedLines.length; i++) {
    if (EMBEDDED_OPTION_START_RE.test(trimmedLines[i])) {
      seenOptions++
      if (seenOptions >= 2) {
        minSearchIdx = i + 1
        break
      }
    }
  }

  const { formatAHeader, formatBStart, formatBAnswer } = QUIZ_PARSER_CONFIG.sectionMarkers

  for (let i = minSearchIdx; i < trimmedLines.length; i++) {
    const line = trimmedLines[i]
    if (!line) continue

    const aMatch = line.match(formatAHeader)
    if (aMatch) {
      const trailing = trimmedLines.slice(i)
      const aCount = trailing.filter((l) => formatAHeader.test(l)).length
      const firstNum = Number.parseInt(aMatch[1], 10)
      if (aCount >= 2 || firstNum === 1) {
        return {
          questionText: rawLines.slice(0, i).join('\n'),
          answerSection: rawLines.slice(i).join('\n'),
          format: 'format_a',
        }
      }
    }

    if (formatBStart.test(line)) {
      const trailing = trimmedLines.slice(i)
      const hasFormatBAnswer = trailing.some((l) => formatBAnswer.test(l))
      if (hasFormatBAnswer) {
        return {
          questionText: rawLines.slice(0, i).join('\n'),
          answerSection: rawLines.slice(i).join('\n'),
          format: 'format_b',
        }
      }
    }
  }

  return { questionText: fullText, answerSection: '', format: 'none' }
}

/**
 * Heuristically detects whether a file's extracted lines look like a
 * question paper, an answer key, a combined Q+A text file, or unknown.
 */
export function detectFileKind(lines: string[]): DetectedFileKind {
  const split = splitQuestionAndAnswerSection(lines)
  if (split.answerSection.length > 0) {
    const qLines = split.questionText.split(/\r?\n/)
    if (parseQuestions(qLines).questions.length > 0) {
      return 'combined'
    }
  }

  const joined = lines.join('\n')

  const formatARe = new RegExp(
    QUIZ_PARSER_CONFIG.sectionMarkers.formatAHeaderGlobal.source,
    'g'
  )
  const formatACount = (joined.match(formatARe) ?? []).length
  const formatBCount = lines.filter((l) =>
    QUIZ_PARSER_CONFIG.sectionMarkers.formatBStart.test(l.trim())
  ).length
  const hasKeyHeader = lines.some((l) =>
    QUIZ_PARSER_CONFIG.sectionMarkers.keySectionHeader.test(l.trim())
  )
  const plainKeyCount = lines.filter((l) =>
    QUIZ_PARSER_CONFIG.sectionMarkers.plainAnswerLine.test(l.trim())
  ).length
  const hasInlineAnswer = lines.some((l) =>
    QUIZ_PARSER_CONFIG.sectionMarkers.inlineAnswerLine.test(l.trim())
  )

  const hasPaperStart = findPaperStartIndex(lines) !== -1
  const looksLikeKey =
    formatACount >= QUIZ_PARSER_CONFIG.formatAMinMatches ||
    formatBCount >= 2 ||
    (hasKeyHeader && plainKeyCount >= 1) ||
    (!hasPaperStart && plainKeyCount >= 3)

  if (hasPaperStart && (hasKeyHeader || hasInlineAnswer) && !formatACount && formatBCount === 0) {
    return 'combined'
  }
  if (looksLikeKey) {
    return 'answer_key'
  }
  if (hasPaperStart) {
    return 'question_paper'
  }
  if (plainKeyCount >= 1 || formatBCount >= 1 || formatACount >= 1) {
    return 'answer_key'
  }
  return 'unknown'
}

export interface QuizInputFile {
  name: string
  lines: string[]
}

/**
 * Merges question paper files and answer key files into a single quiz result.
 * - Detects files placed in the wrong box and emits clear warnings.
 * - Splits any trailing Format A / Format B answer section out of question files before question parsing.
 * - Prefers uploaded answer key files when present and notifies if embedded answers were used or ignored.
 * - Keeps questions even when no answer key matches, adding a "no answer key" warning per question.
 * - Never fails silently.
 */
export function buildQuiz(params: {
  questionFiles: QuizInputFile[]
  keyFiles: QuizInputFile[]
}): BuildQuizResult {
  const warnings: QuizWarning[] = []
  const mergedQuestions: QuizQuestion[] = []
  const uploadedAnswers: Record<number, AnswerLetter> = {}
  const uploadedExplanations: ParsedKeyResult['explanations'] = {}
  const embeddedAnswers: Record<number, AnswerLetter> = {}
  const embeddedExplanations: ParsedKeyResult['explanations'] = {}
  let uploadedKeyFormat: ParsedKeyResult['format'] = 'none'
  let embeddedKeyFormat: ParsedKeyResult['format'] = 'none'

  // 1. Inspect and parse Answer key files first so an uploaded key wins over embedded answers
  for (const file of params.keyFiles) {
    const kind = detectFileKind(file.lines)
    if (kind === 'question_paper') {
      warnings.push({
        code: 'WRONG_BOX_QP_IN_KEY',
        fileName: file.name,
        level: 'error',
        message: `"${file.name}" looks like a question paper, not an answer key. Move it to the Question paper box.`,
      })
      continue
    }

    const parsedKey = parseKeyText(file.lines)
    if (Object.keys(parsedKey.answers).length === 0) {
      warnings.push({
        code: 'GENERAL',
        fileName: file.name,
        level: 'warning',
        message: `No answers were found in "${file.name}".`,
      })
      continue
    }

    if (
      uploadedKeyFormat === 'none' ||
      parsedKey.format === 'format_a' ||
      parsedKey.format === 'format_b'
    ) {
      uploadedKeyFormat = parsedKey.format
    }

    for (const w of parsedKey.warnings) {
      warnings.push({
        code: 'GENERAL',
        fileName: file.name,
        level: 'warning',
        message: w,
      })
    }

    Object.assign(uploadedAnswers, parsedKey.answers)
    Object.assign(uploadedExplanations, parsedKey.explanations)
  }

  const hasUploadedKey = Object.keys(uploadedAnswers).length > 0

  // 2. Inspect and parse Question paper files
  for (const file of params.questionFiles) {
    const kind = detectFileKind(file.lines)
    if (kind === 'answer_key') {
      warnings.push({
        code: 'WRONG_BOX_KEY_IN_QP',
        fileName: file.name,
        level: 'error',
        message: `"${file.name}" looks like an answer key, not a question paper. Move it to the Answer key box.`,
      })
      continue
    }

    const split = splitQuestionAndAnswerSection(file.lines)
    const questionLines = split.answerSection
      ? split.questionText.split(/\r?\n/)
      : file.lines

    const parsed = parseQuestions(questionLines)
    if (parsed.questions.length === 0) {
      warnings.push({
        code: 'NO_QUESTIONS',
        fileName: file.name,
        level: 'warning',
        message: `No questions were found in "${file.name}".`,
      })
      continue
    }

    for (const w of parsed.warnings) {
      warnings.push({
        code: 'FEW_OPTIONS',
        fileName: file.name,
        level: 'warning',
        message: w,
      })
    }

    for (const q of parsed.questions) {
      mergedQuestions.push({
        number: q.number,
        text: q.text,
        options: q.options,
        answer: null,
        explanation: null,
        warnings: [...q.warnings],
      })
    }

    // Handle a separate Format A or Format B answer section inside the question file
    if (split.answerSection.trim().length > 0) {
      const parsedEmbedded = parseKeyText(split.answerSection, {
        minFormatAMatches: split.format === 'format_a' ? 1 : QUIZ_PARSER_CONFIG.formatAMinMatches,
      })
      const embeddedCount = Object.keys(parsedEmbedded.answers).length

      if (hasUploadedKey) {
        warnings.push({
          code: 'EMBEDDED_ANSWERS_IGNORED',
          fileName: file.name,
          level: 'info',
          message:
            'Answers inside the question file were ignored because an answer key was uploaded.',
        })
      } else if (embeddedCount > 0) {
        if (
          embeddedKeyFormat === 'none' ||
          parsedEmbedded.format === 'format_a' ||
          parsedEmbedded.format === 'format_b'
        ) {
          embeddedKeyFormat = parsedEmbedded.format
        }
        for (const w of parsedEmbedded.warnings) {
          warnings.push({
            code: 'GENERAL',
            fileName: file.name,
            level: 'warning',
            message: w,
          })
        }
        Object.assign(embeddedAnswers, parsedEmbedded.answers)
        Object.assign(embeddedExplanations, parsedEmbedded.explanations)
        warnings.push({
          code: 'EMBEDDED_ANSWERS_USED',
          fileName: file.name,
          level: 'info',
          message: 'Answers found inside this file and used.',
        })
      }
    } else if (kind === 'combined') {
      // Inline "Answer: (x)" or plain combined Q+A text file
      const inlineKey = parseKeyText(file.lines)
      if (Object.keys(inlineKey.answers).length > 0) {
        if (hasUploadedKey) {
          warnings.push({
            code: 'EMBEDDED_ANSWERS_IGNORED',
            fileName: file.name,
            level: 'info',
            message:
              'Answers inside the question file were ignored because an answer key was uploaded.',
          })
        } else {
          if (embeddedKeyFormat === 'none') embeddedKeyFormat = inlineKey.format
          Object.assign(embeddedAnswers, inlineKey.answers)
          Object.assign(embeddedExplanations, inlineKey.explanations)
        }
      }
    }
  }

  const mergedAnswers = hasUploadedKey ? uploadedAnswers : embeddedAnswers
  const mergedExplanations = hasUploadedKey ? uploadedExplanations : embeddedExplanations
  const detectedKeyFormat = hasUploadedKey ? uploadedKeyFormat : embeddedKeyFormat

  // 3. Match answers and explanations to questions
  const matchedQuestionNumbers = new Set<number>()
  const unmatchedQuestionNumbers: number[] = []

  for (const q of mergedQuestions) {
    const answer = mergedAnswers[q.number] ?? null
    const explanation = mergedExplanations[q.number] ?? null
    if (answer) {
      q.answer = answer
      q.explanation = explanation
      matchedQuestionNumbers.add(q.number)
    } else {
      const msg = `Question ${q.number}: no answer key.`
      q.warnings.push(msg)
      unmatchedQuestionNumbers.push(q.number)
      warnings.push({
        code: 'NO_ANSWER_KEY',
        questionNumber: q.number,
        level: 'warning',
        message: msg,
      })
    }
  }

  const unmatchedKeyNumbers = Object.keys(mergedAnswers)
    .map(Number)
    .filter((num) => !matchedQuestionNumbers.has(num))
    .sort((a, b) => a - b)

  if (unmatchedKeyNumbers.length > 0 && mergedQuestions.length > 0) {
    warnings.push({
      code: 'UNMATCHED_KEY_NUMBER',
      level: 'info',
      message: `${unmatchedKeyNumbers.length} answer key item(s) had no matching question: ${unmatchedKeyNumbers
        .slice(0, 15)
        .join(', ')}${unmatchedKeyNumbers.length > 15 ? '…' : ''}.`,
    })
  }

  return {
    questions: mergedQuestions,
    summary: {
      questionsFound: mergedQuestions.length,
      answersFound: Object.keys(mergedAnswers).length,
      answersMatched: matchedQuestionNumbers.size,
      unmatchedQuestionNumbers,
      unmatchedKeyNumbers,
      keyFormat: detectedKeyFormat,
    },
    warnings,
  }
}

/**
 * Classifies each question for review and calculates overall score.
 * "wrong" strictly means answered AND not matching the answer key.
 * Unanswered questions are NOT counted as wrong.
 */
export function buildReviewItems(
  questions: QuizQuestion[],
  userAnswers: Record<string, AnswerLetter | undefined>
): QuizReviewItem[] {
  return questions.map((question) => {
    const rawUserAns = userAnswers[String(question.number)] ?? null
    if (!question.answer) {
      return {
        question,
        userAnswer: rawUserAns,
        status: 'no_key',
      }
    }
    if (!rawUserAns) {
      return {
        question,
        userAnswer: null,
        status: 'unanswered',
      }
    }
    return {
      question,
      userAnswer: rawUserAns,
      status: rawUserAns.toUpperCase() === question.answer.toUpperCase() ? 'correct' : 'wrong',
    }
  })
}

export function filterReviewItems(
  items: QuizReviewItem[],
  filter: QuizReviewFilter
): QuizReviewItem[] {
  if (filter === 'wrong') {
    return items.filter((item) => item.status === 'wrong')
  }
  return items
}

/**
 * Returns the question numbers that were answered and are not correct,
 * preserving the original question order.
 * Unanswered questions and questions with no answer key are strictly excluded.
 */
export function wrongQuestionNumbers(
  questions: QuizQuestion[],
  userAnswers: Record<string, AnswerLetter | undefined>
): number[] {
  return buildReviewItems(questions, userAnswers)
    .filter((item) => item.status === 'wrong')
    .map((item) => item.question.number)
}

export function computeQuizScore(
  questions: QuizQuestion[],
  userAnswers: Record<string, AnswerLetter | undefined>
): QuizScoreSummary {
  const items = buildReviewItems(questions, userAnswers)
  const total = items.length
  const noKey = items.filter((i) => i.status === 'no_key').length
  const withKey = total - noKey
  const correct = items.filter((i) => i.status === 'correct').length
  const wrong = items.filter((i) => i.status === 'wrong').length
  const answered = items.filter((i) => i.userAnswer !== null).length
  const unanswered = total - answered
  const percentage = withKey > 0 ? Math.round((correct / withKey) * 100) : 0

  return {
    total,
    withKey,
    answered,
    unanswered,
    correct,
    wrong,
    noKey,
    percentage,
  }
}

/**
 * Formats an elapsed duration in seconds as mm:ss,
 * or h:mm:ss for durations of 60 minutes (3600 seconds) and over.
 */
export function formatElapsed(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const hours = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  const mm = String(mins).padStart(2, '0')
  const ss = String(secs).padStart(2, '0')
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`
  }
  return `${mm}:${ss}`
}
