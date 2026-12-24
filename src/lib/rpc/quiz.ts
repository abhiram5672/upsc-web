import type { SupabaseClient } from '@supabase/supabase-js'
import { computeQuizScore } from '@/lib/quiz/build-quiz'
import {
  quizAnswerLetterSchema,
  quizExplanationSchema,
  quizOptionSchema,
  type AnswerLetter,
  type KeyFormat,
  type QuizAttemptScope,
  type QuizExplanation,
  type QuizOption,
  type QuizQuestion,
  type SavedQuizAttempt,
  type SavedQuizDetail,
  type SavedQuizSummary,
} from '@/lib/quiz/types'

function mapKeyFormat(raw: unknown): KeyFormat {
  if (raw === 'format_a' || raw === 'format_b' || raw === 'plain' || raw === 'none') {
    return raw
  }
  return 'none'
}

function mapAttemptRow(row: Record<string, unknown>): SavedQuizAttempt {
  const rawAnswers =
    row.answers && typeof row.answers === 'object' && !Array.isArray(row.answers)
      ? (row.answers as Record<string, unknown>)
      : {}
  const answers: Record<string, AnswerLetter> = {}
  for (const [k, v] of Object.entries(rawAnswers)) {
    const parsed = quizAnswerLetterSchema.safeParse(String(v).toUpperCase())
    if (parsed.success) {
      answers[k] = parsed.data
    }
  }

  const rawScope = String(row.scope ?? 'all')
  const scope: QuizAttemptScope = rawScope === 'wrong' ? 'wrong' : 'all'
  const questionNumbers = Array.isArray(row.question_numbers)
    ? row.question_numbers.map((n) => Number(n)).filter((n) => Number.isFinite(n))
    : null

  const rawSeconds = row.seconds_taken
  const secondsTaken =
    rawSeconds === null || rawSeconds === undefined
      ? null
      : Number.isFinite(Number(rawSeconds)) && Number(rawSeconds) >= 0
      ? Math.floor(Number(rawSeconds))
      : null

  return {
    id: String(row.id),
    quizId: String(row.quiz_id),
    userId: String(row.user_id),
    answers,
    totalQuestions: Number(row.total_questions ?? 0),
    withKeyCount: Number(row.with_key_count ?? 0),
    answeredCount: Number(row.answered_count ?? 0),
    correctCount: Number(row.correct_count ?? 0),
    wrongCount: Number(row.wrong_count ?? 0),
    scorePercent: Number(row.score_percent ?? 0),
    scope,
    questionNumbers,
    secondsTaken,
    completedAt: String(row.completed_at ?? row.created_at ?? ''),
    createdAt: String(row.created_at ?? ''),
  }
}

function mapQuestionRow(row: Record<string, unknown>): QuizQuestion {
  const rawOpts = Array.isArray(row.options) ? row.options : []
  const options: QuizOption[] = []
  for (const opt of rawOpts) {
    const parsed = quizOptionSchema.safeParse(opt)
    if (parsed.success) options.push(parsed.data)
  }

  let explanation: QuizExplanation | null = null
  if (row.explanation && typeof row.explanation === 'object') {
    const parsedExp = quizExplanationSchema.safeParse(row.explanation)
    if (parsedExp.success) {
      explanation = parsedExp.data
    }
  }

  const parsedAns =
    typeof row.correct_answer === 'string'
      ? quizAnswerLetterSchema.safeParse(row.correct_answer.toUpperCase())
      : null

  return {
    number: Number(row.question_number ?? 0),
    text: String(row.question_text ?? ''),
    options,
    answer: parsedAns?.success ? parsedAns.data : null,
    explanation,
    warnings: Array.isArray(row.warnings) ? row.warnings.map(String) : [],
  }
}

export async function listQuizzesRpc(
  supabase: SupabaseClient
): Promise<SavedQuizSummary[]> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    throw authError ?? new Error('Please sign in to view your saved quizzes.')
  }

  const { data: quizRows, error } = await supabase
    .from('quizzes')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) throw error
  if (!Array.isArray(quizRows) || quizRows.length === 0) return []

  const quizIds = quizRows.map((q) => String(q.id))
  const { data: attemptRows } = await supabase
    .from('quiz_attempts')
    .select('*')
    .eq('user_id', user.id)
    .in('quiz_id', quizIds)
    .order('completed_at', { ascending: false })

  const latestByQuiz = new Map<string, SavedQuizAttempt>()
  if (Array.isArray(attemptRows)) {
    for (const row of attemptRows) {
      const mapped = mapAttemptRow(row as Record<string, unknown>)
      if (!latestByQuiz.has(mapped.quizId)) {
        latestByQuiz.set(mapped.quizId, mapped)
      }
    }
  }

  return quizRows.map((row) => {
    const r = row as Record<string, unknown>
    const id = String(r.id)
    return {
      id,
      userId: String(r.user_id),
      title: String(r.title ?? 'Untitled Quiz'),
      questionCount: Number(r.question_count ?? 0),
      answeredKeyCount: Number(r.answered_key_count ?? 0),
      keyFormat: mapKeyFormat(r.key_format),
      warnings: Array.isArray(r.warnings) ? r.warnings.map(String) : [],
      sourceFiles: Array.isArray(r.source_files) ? r.source_files.map(String) : [],
      latestAttempt: latestByQuiz.get(id) ?? null,
      createdAt: String(r.created_at ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    }
  })
}

export async function getQuizDetailRpc(
  supabase: SupabaseClient,
  quizId: string
): Promise<SavedQuizDetail> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    throw authError ?? new Error('Please sign in to open this quiz.')
  }

  const { data: quizRow, error: quizError } = await supabase
    .from('quizzes')
    .select('*')
    .eq('id', quizId)
    .eq('user_id', user.id)
    .single()

  if (quizError || !quizRow) {
    throw quizError ?? new Error('Quiz not found.')
  }

  const [{ data: questionRows, error: qError }, { data: attemptRows, error: aError }] =
    await Promise.all([
      supabase
        .from('quiz_questions')
        .select('*')
        .eq('quiz_id', quizId)
        .eq('user_id', user.id)
        .order('question_number', { ascending: true }),
      supabase
        .from('quiz_attempts')
        .select('*')
        .eq('quiz_id', quizId)
        .eq('user_id', user.id)
        .order('completed_at', { ascending: false }),
    ])

  if (qError) throw qError
  if (aError) throw aError

  const attempts = Array.isArray(attemptRows)
    ? attemptRows.map((a) => mapAttemptRow(a as Record<string, unknown>))
    : []
  const questions = Array.isArray(questionRows)
    ? questionRows.map((q) => mapQuestionRow(q as Record<string, unknown>))
    : []

  const r = quizRow as Record<string, unknown>
  return {
    id: String(r.id),
    userId: String(r.user_id),
    title: String(r.title ?? 'Untitled Quiz'),
    questionCount: Number(r.question_count ?? questions.length),
    answeredKeyCount: Number(r.answered_key_count ?? 0),
    keyFormat: mapKeyFormat(r.key_format),
    warnings: Array.isArray(r.warnings) ? r.warnings.map(String) : [],
    sourceFiles: Array.isArray(r.source_files) ? r.source_files.map(String) : [],
    latestAttempt: attempts[0] ?? null,
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    questions,
    attempts,
  }
}

export async function saveQuizRpc(
  supabase: SupabaseClient,
  params: {
    title: string
    questions: QuizQuestion[]
    keyFormat: KeyFormat
    sourceFiles: string[]
    warnings: string[]
  }
): Promise<SavedQuizDetail> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    throw authError ?? new Error('Please sign in to save this quiz.')
  }

  const trimmedTitle = params.title.trim() || 'Untitled Quiz'
  const answeredKeyCount = params.questions.filter((q) => Boolean(q.answer)).length

  const { data: quizRow, error: insertQuizError } = await supabase
    .from('quizzes')
    .insert({
      user_id: user.id,
      title: trimmedTitle,
      question_count: params.questions.length,
      answered_key_count: answeredKeyCount,
      key_format: params.keyFormat,
      source_files: params.sourceFiles,
      warnings: params.warnings,
    })
    .select('*')
    .single()

  if (insertQuizError || !quizRow) {
    throw insertQuizError ?? new Error('Failed to save quiz metadata.')
  }

  const quizId = String((quizRow as Record<string, unknown>).id)

  const questionPayloads = params.questions.map((q) => ({
    quiz_id: quizId,
    user_id: user.id,
    question_number: q.number,
    question_text: q.text,
    options: q.options,
    correct_answer: q.answer,
    explanation: q.explanation,
    warnings: q.warnings,
  }))

  // Batch insert in chunks of 50 to avoid large single-payload timeouts
  const chunkSize = 50
  for (let i = 0; i < questionPayloads.length; i += chunkSize) {
    const chunk = questionPayloads.slice(i, i + chunkSize)
    const { error: qErr } = await supabase.from('quiz_questions').insert(chunk)
    if (qErr) {
      // Clean up orphaned quiz header on question insert failure
      await supabase.from('quizzes').delete().eq('id', quizId).eq('user_id', user.id)
      throw qErr
    }
  }

  return getQuizDetailRpc(supabase, quizId)
}

export async function saveQuizAttemptRpc(
  supabase: SupabaseClient,
  params: {
    quizId: string
    questions: QuizQuestion[]
    answers: Record<string, AnswerLetter>
    scope?: QuizAttemptScope
    questionNumbers?: number[] | null
    secondsTaken?: number | null
  }
): Promise<SavedQuizAttempt> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    throw authError ?? new Error('Please sign in to save your attempt.')
  }

  const score = computeQuizScore(params.questions, params.answers)
  const completedAt = new Date().toISOString()
  const scope: QuizAttemptScope = params.scope === 'wrong' ? 'wrong' : 'all'
  const questionNumbers =
    scope === 'wrong' && Array.isArray(params.questionNumbers)
      ? params.questionNumbers
      : null
  const secondsTaken =
    params.secondsTaken === null || params.secondsTaken === undefined
      ? null
      : Number.isFinite(params.secondsTaken) && params.secondsTaken >= 0
      ? Math.floor(params.secondsTaken)
      : null

  const { data, error } = await supabase
    .from('quiz_attempts')
    .insert({
      quiz_id: params.quizId,
      user_id: user.id,
      answers: params.answers,
      total_questions: score.total,
      with_key_count: score.withKey,
      answered_count: score.answered,
      correct_count: score.correct,
      wrong_count: score.wrong,
      score_percent: score.percentage,
      scope,
      question_numbers: questionNumbers,
      seconds_taken: secondsTaken,
      completed_at: completedAt,
    })
    .select('*')
    .single()

  if (error || !data) {
    throw error ?? new Error('Failed to save quiz attempt.')
  }

  return mapAttemptRow(data as Record<string, unknown>)
}

export async function deleteQuizRpc(
  supabase: SupabaseClient,
  quizId: string
): Promise<void> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    throw authError ?? new Error('Please sign in to delete this quiz.')
  }

  const { error } = await supabase
    .from('quizzes')
    .delete()
    .eq('id', quizId)
    .eq('user_id', user.id)

  if (error) throw error
}
