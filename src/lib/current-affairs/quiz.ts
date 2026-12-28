import { cleanCaText, formatCaMonthYear } from './helpers'
import type { CaJanuaryQuizQuestion, CaTopic } from './types'

export type CaQuizMode = 'january' | 'monthly' | 'mixed'

export const CA_SECONDS_PER_QUESTION = 72
export const CA_MONTHLY_QUESTION_COUNT = 6
export const CA_MIXED_QUESTION_COUNT = 11

export interface CaQuizQuestion {
  prompt: string
  options: string[]
  correct_index: number
  explanation: string
  item_id: number | null
}

export interface CaQuizAttemptQuestion extends CaQuizQuestion {
  chosen_index: number | null
  flagged: boolean
}

export interface CaQuizAttempt {
  id: string
  mode: CaQuizMode
  month: number | null
  question_count: number
  correct: number
  incorrect: number
  unanswered: number
  score: number
  accuracy_percent: number | null
  questions: CaQuizAttemptQuestion[]
  started_at: string
  finished_at: string
}

export interface CaQuizScoreSummary {
  questionCount: number
  correct: number
  incorrect: number
  unanswered: number
  score: number
  maxScore: number
  accuracyPercent: number | null
  accuracyLabel: string
}

export function caQuizDurationSeconds(questionCount: number): number {
  return Math.max(0, Math.trunc(questionCount)) * CA_SECONDS_PER_QUESTION
}

export function formatCaTimer(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds))
  const minutes = Math.floor(clamped / 60)
  const seconds = clamped % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function formatCaScore(score: number): string {
  return score.toFixed(2)
}

export function formatCaAccuracy(accuracyPercent: number | null): string {
  return accuracyPercent === null ? '—' : `${accuracyPercent}%`
}

export function formatCaModeLabel(mode: CaQuizMode, month: number | null): string {
  if (mode === 'january') return 'January'
  if (mode === 'mixed') return 'Mixed'
  if (month !== null) {
    return formatCaMonthYear(month, 2026).replace(/\s+2026$/, '')
  }
  return 'Monthly'
}

export function formatCaExplanation(prompt: string, answer: string): string {
  const cleanPrompt = cleanCaText(prompt).replace(/\s*…\s*$/, '')
  const cleanAnswer = cleanCaText(answer).replace(/\.+$/, '')
  if (!cleanPrompt) return `${cleanAnswer}.`
  if (!cleanAnswer) return cleanPrompt.endsWith('.') ? cleanPrompt : `${cleanPrompt}.`
  return `${cleanPrompt} ${cleanAnswer}.`
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = items[i]
    items[i] = items[j]
    items[j] = tmp
  }
  return items
}

export function buildQuizQuestionFromTopic(
  topic: Pick<CaTopic, 'id' | 'cue'>,
  rng: () => number = Math.random
): CaQuizQuestion {
  const answer = cleanCaText(topic.cue.answer)
  const distractors = topic.cue.distractors.slice(0, 3).map(cleanCaText)
  const options = [...distractors]
  const correctIndex = Math.floor(rng() * (options.length + 1))
  options.splice(correctIndex, 0, answer)

  return {
    prompt: `${cleanCaText(topic.cue.prompt)} …`,
    options,
    correct_index: correctIndex,
    explanation: formatCaExplanation(topic.cue.prompt, topic.cue.answer),
    item_id: topic.id,
  }
}

export function generateCaQuiz(params: {
  mode: CaQuizMode
  month: number | null
  topics: readonly CaTopic[]
  januaryQuiz: readonly CaJanuaryQuizQuestion[]
  rng?: () => number
}): CaQuizQuestion[] {
  const rng = params.rng ?? Math.random

  if (params.mode === 'january') {
    return params.januaryQuiz.map((q) => ({
      prompt: cleanCaText(q.prompt),
      options: q.options.map(cleanCaText),
      correct_index: q.correct_index,
      explanation: cleanCaText(q.explanation ?? ''),
      item_id: q.item_id ?? null,
    }))
  }

  if (params.mode === 'mixed') {
    const selected: CaTopic[] = []
    for (let month = 1; month <= 11; month++) {
      const monthPool = params.topics.filter((t) => t.month === month)
      if (monthPool.length > 0) {
        const pick = monthPool[Math.floor(rng() * monthPool.length)]
        selected.push(pick)
      }
    }
    return selected.map((topic) => buildQuizQuestionFromTopic(topic, rng))
  }

  // Monthly (February to November)
  const targetMonth = params.month ?? 2
  const pool = shuffleInPlace(
    params.topics.filter((t) => t.month === targetMonth),
    rng
  )
  return pool
    .slice(0, CA_MONTHLY_QUESTION_COUNT)
    .map((topic) => buildQuizQuestionFromTopic(topic, rng))
}

/**
 * Scoring rule matching Revizora_CA_v19.html lines 207 & 213:
 * Correct +2, Incorrect -2/3, Unanswered 0.
 * Accuracy = Math.round(100 * correct / answered), or null ("—") if none answered.
 */
export function scoreCaQuiz(
  questions: readonly Pick<CaQuizQuestion, 'correct_index'>[],
  chosenIndices: readonly (number | null | undefined)[]
): CaQuizScoreSummary {
  let correct = 0
  let incorrect = 0
  let unanswered = 0

  for (let i = 0; i < questions.length; i++) {
    const chosen = chosenIndices[i]
    if (typeof chosen !== 'number' || !Number.isInteger(chosen)) {
      unanswered++
    } else if (chosen === questions[i].correct_index) {
      correct++
    } else {
      incorrect++
    }
  }

  const answered = correct + incorrect
  const rawScore = correct * 2 - incorrect * (2 / 3)
  const score = Math.round(rawScore * 100) / 100
  const maxScore = questions.length * 2
  const accuracyPercent =
    answered > 0 ? Math.round((100 * correct) / answered) : null

  return {
    questionCount: questions.length,
    correct,
    incorrect,
    unanswered,
    score,
    maxScore,
    accuracyPercent,
    accuracyLabel: formatCaAccuracy(accuracyPercent),
  }
}
