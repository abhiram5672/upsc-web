import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  CaQuizAttempt,
  CaQuizAttemptQuestion,
  CaQuizMode,
} from '@/lib/current-affairs/quiz'
import type { CaJanuaryQuizQuestion } from '@/lib/current-affairs/types'

export const CA_QUIZ_ATTEMPTS_PAGE_SIZE = 50

function mapAttemptRow(row: Record<string, unknown>): CaQuizAttempt {
  const modeRaw = String(row.mode ?? 'monthly')
  const mode: CaQuizMode =
    modeRaw === 'january' || modeRaw === 'mixed' ? modeRaw : 'monthly'

  const questions: CaQuizAttemptQuestion[] = Array.isArray(row.questions)
    ? row.questions.map((raw) => {
        const q = (raw ?? {}) as Record<string, unknown>
        return {
          prompt: String(q.prompt ?? ''),
          options: Array.isArray(q.options) ? q.options.map(String) : [],
          correct_index: Number(q.correct_index ?? 0),
          chosen_index:
            q.chosen_index === null || q.chosen_index === undefined
              ? null
              : Number(q.chosen_index),
          flagged: Boolean(q.flagged),
          explanation: String(q.explanation ?? ''),
          item_id:
            q.item_id === null || q.item_id === undefined
              ? null
              : Number(q.item_id),
        }
      })
    : []

  return {
    id: String(row.id),
    mode,
    month:
      row.month === null || row.month === undefined ? null : Number(row.month),
    question_count: Number(row.question_count ?? questions.length),
    correct: Number(row.correct ?? 0),
    incorrect: Number(row.incorrect ?? 0),
    unanswered: Number(row.unanswered ?? 0),
    score: Number(row.score ?? 0),
    accuracy_percent:
      row.accuracy_percent === null || row.accuracy_percent === undefined
        ? null
        : Number(row.accuracy_percent),
    questions,
    started_at: String(row.started_at ?? ''),
    finished_at: String(row.finished_at ?? ''),
  }
}

async function requireUserId(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    throw new Error('Please sign in to save your quiz attempt.')
  }
  return data.user.id
}

export async function listCaJanuaryQuizRpc(
  supabase: SupabaseClient
): Promise<CaJanuaryQuizQuestion[]> {
  const { data, error } = await supabase
    .from('ca_january_quiz')
    .select('id, prompt, options, correct_index, explanation, item_id')
    .order('id', { ascending: true })

  if (error) throw error

  return (data ?? []).map((row) => ({
    id: Number(row.id),
    prompt: String(row.prompt ?? ''),
    options: Array.isArray(row.options) ? row.options.map(String) : [],
    correct_index: Number(row.correct_index ?? 0),
    explanation:
      row.explanation === null || row.explanation === undefined
        ? null
        : String(row.explanation),
    item_id:
      row.item_id === null || row.item_id === undefined
        ? null
        : Number(row.item_id),
  }))
}

export async function listCaQuizAttemptsRpc(
  supabase: SupabaseClient,
  params: { offset?: number; limit?: number } = {}
): Promise<{ attempts: CaQuizAttempt[]; hasMore: boolean }> {
  const userId = await requireUserId(supabase)
  const offset = params.offset ?? 0
  const limit = params.limit ?? CA_QUIZ_ATTEMPTS_PAGE_SIZE

  const { data, error } = await supabase
    .from('ca_quiz_attempts')
    .select(
      'id, mode, month, question_count, correct, incorrect, unanswered, score, accuracy_percent, questions, started_at, finished_at'
    )
    .eq('user_id', userId)
    .order('finished_at', { ascending: false })
    .range(offset, offset + limit)

  if (error) throw error

  const rows = data ?? []
  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows

  return {
    attempts: page.map((r) => mapAttemptRow(r as Record<string, unknown>)),
    hasMore,
  }
}

export interface SaveCaQuizAttemptInput {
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

export async function saveCaQuizAttemptRpc(
  supabase: SupabaseClient,
  input: SaveCaQuizAttemptInput
): Promise<CaQuizAttempt> {
  const userId = await requireUserId(supabase)

  const { data, error } = await supabase
    .from('ca_quiz_attempts')
    .insert({
      user_id: userId,
      mode: input.mode,
      month: input.month,
      question_count: input.question_count,
      correct: input.correct,
      incorrect: input.incorrect,
      unanswered: input.unanswered,
      score: input.score,
      accuracy_percent: input.accuracy_percent,
      questions: input.questions,
      started_at: input.started_at,
      finished_at: input.finished_at,
    })
    .select(
      'id, mode, month, question_count, correct, incorrect, unanswered, score, accuracy_percent, questions, started_at, finished_at'
    )
    .single()

  if (error) throw error

  return mapAttemptRow(data as Record<string, unknown>)
}
