import { z } from 'zod'

export type OptionLetter = 'a' | 'b' | 'c' | 'd' | 'e'
export type AnswerLetter = 'A' | 'B' | 'C' | 'D' | 'E'

export interface QuizOption {
  key: OptionLetter
  text: string
}

export interface ExplanationVerdict {
  label: string
  correct: boolean | null
  verdict: string
  text: string
}

export interface QuizExplanation {
  headline: string
  topic: string
  pyq: string
  strategy: string
  background: string
  verdicts: ExplanationVerdict[]
  sources: string
}

export interface QuizQuestion {
  number: number
  text: string
  options: QuizOption[]
  answer: AnswerLetter | null
  explanation: QuizExplanation | null
  warnings: string[]
}

export interface ParsedQuestion {
  number: number
  text: string
  options: QuizOption[]
  warnings: string[]
}

export type KeyFormat = 'format_a' | 'format_b' | 'plain' | 'none'

export interface ParsedKeyEntry {
  number: number
  answer: AnswerLetter
  explanation: QuizExplanation | null
}

export interface ParsedKeyResult {
  format: KeyFormat
  answers: Record<number, AnswerLetter>
  explanations: Record<number, QuizExplanation>
  entries: ParsedKeyEntry[]
  warnings: string[]
}

export type QuizWarningLevel = 'info' | 'warning' | 'error'

export interface QuizWarning {
  code:
    | 'FEW_OPTIONS'
    | 'NO_ANSWER_KEY'
    | 'UNMATCHED_KEY_NUMBER'
    | 'EMBEDDED_ANSWERS_USED'
    | 'EMBEDDED_ANSWERS_IGNORED'
    | 'WRONG_BOX_KEY_IN_QP'
    | 'WRONG_BOX_QP_IN_KEY'
    | 'DUPLICATE_FILE'
    | 'FILE_TOO_LARGE'
    | 'UNSUPPORTED_FILE'
    | 'EMPTY_FILE'
    | 'PARSE_ERROR'
    | 'NO_QUESTIONS'
    | 'GENERAL'
  message: string
  questionNumber?: number
  fileName?: string
  level: QuizWarningLevel
}

export interface QuizSummary {
  questionsFound: number
  answersFound: number
  answersMatched: number
  unmatchedQuestionNumbers: number[]
  unmatchedKeyNumbers: number[]
  keyFormat: KeyFormat
}

export interface BuildQuizResult {
  questions: QuizQuestion[]
  summary: QuizSummary
  warnings: QuizWarning[]
}

export interface ParseProgress {
  fileName: string
  currentPage: number
  totalPages: number
  message: string
}

export type DetectedFileKind = 'question_paper' | 'answer_key' | 'combined' | 'unknown'

export interface QuizReviewItem {
  question: QuizQuestion
  userAnswer: AnswerLetter | null
  status: 'correct' | 'wrong' | 'unanswered' | 'no_key'
}

export type QuizReviewFilter = 'all' | 'wrong'

export type QuizAttemptScope = 'all' | 'wrong'

export interface QuizScoreSummary {
  total: number
  withKey: number
  answered: number
  unanswered: number
  correct: number
  wrong: number
  noKey: number
  percentage: number
}

export interface SavedQuizSummary {
  id: string
  userId: string
  title: string
  questionCount: number
  answeredKeyCount: number
  keyFormat: KeyFormat
  warnings: string[]
  sourceFiles: string[]
  latestAttempt: SavedQuizAttempt | null
  createdAt: string
  updatedAt: string
}

export interface SavedQuizAttempt {
  id: string
  quizId: string
  userId: string
  answers: Record<string, AnswerLetter>
  totalQuestions: number
  withKeyCount: number
  answeredCount: number
  correctCount: number
  wrongCount: number
  scorePercent: number
  scope: QuizAttemptScope
  questionNumbers: number[] | null
  secondsTaken: number | null
  completedAt: string
  createdAt: string
}

export interface SavedQuizDetail extends SavedQuizSummary {
  questions: QuizQuestion[]
  attempts: SavedQuizAttempt[]
}

// ============================================================
// Zod Validation Schemas (for safe serialization / DB reads)
// ============================================================

export const explanationVerdictSchema = z.object({
  label: z.string(),
  correct: z.boolean().nullable(),
  verdict: z.string(),
  text: z.string(),
})

export const quizExplanationSchema = z.object({
  headline: z.string().default(''),
  topic: z.string().default(''),
  pyq: z.string().default(''),
  strategy: z.string().default(''),
  background: z.string().default(''),
  verdicts: z.array(explanationVerdictSchema).default([]),
  sources: z.string().default(''),
})

export const quizOptionSchema = z.object({
  key: z.enum(['a', 'b', 'c', 'd', 'e']),
  text: z.string(),
})

export const quizAnswerLetterSchema = z.enum(['A', 'B', 'C', 'D', 'E'])

export const quizQuestionSchema = z.object({
  number: z.number().int().positive(),
  text: z.string(),
  options: z.array(quizOptionSchema).min(0).max(5),
  answer: quizAnswerLetterSchema.nullable(),
  explanation: quizExplanationSchema.nullable(),
  warnings: z.array(z.string()).default([]),
})
