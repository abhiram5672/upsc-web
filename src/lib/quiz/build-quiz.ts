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

/**
 * Heuristically detects whether a file's extracted lines look like a
 * question paper, an answer key, a combined Q+A text file, or unknown.
 */
export function detectFileKind(lines: string[]): DetectedFileKind {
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
  if (plainKeyCount >= 1 || formatBCount === 1) {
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
 * - Keeps questions even when no answer key matches, adding a "no answer key" warning per question.
 * - Never fails silently.
 */
export function buildQuiz(params: {
  questionFiles: QuizInputFile[]
  keyFiles: QuizInputFile[]
}): BuildQuizResult {
  const warnings: QuizWarning[] = []
  const mergedQuestions: QuizQuestion[] = []
  const mergedAnswers: Record<number, AnswerLetter> = {}
  const mergedExplanations: ParsedKeyResult['explanations'] = {}
  let detectedKeyFormat: ParsedKeyResult['format'] = 'none'

  // 1. Inspect and parse Question paper files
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

    const parsed = parseQuestions(file.lines)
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

    // If a combined TXT/PDF file also contains inline answers or a key section, pick them up
    if (kind === 'combined') {
      const inlineKey = parseKeyText(file.lines)
      if (Object.keys(inlineKey.answers).length > 0) {
        if (detectedKeyFormat === 'none') detectedKeyFormat = inlineKey.format
        Object.assign(mergedAnswers, inlineKey.answers)
        Object.assign(mergedExplanations, inlineKey.explanations)
      }
    }
  }

  // 2. Inspect and parse Answer key files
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

    if (detectedKeyFormat === 'none' || parsedKey.format === 'format_a' || parsedKey.format === 'format_b') {
      detectedKeyFormat = parsedKey.format
    }

    for (const w of parsedKey.warnings) {
      warnings.push({
        code: 'GENERAL',
        fileName: file.name,
        level: 'warning',
        message: w,
      })
    }

    Object.assign(mergedAnswers, parsedKey.answers)
    Object.assign(mergedExplanations, parsedKey.explanations)
  }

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
