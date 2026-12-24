'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import {
  deleteQuizRpc,
  getQuizDetailRpc,
  listQuizzesRpc,
  saveQuizAttemptRpc,
  saveQuizRpc,
} from '@/lib/rpc/quiz'
import type {
  AnswerLetter,
  KeyFormat,
  QuizAttemptScope,
  QuizQuestion,
  SavedQuizAttempt,
  SavedQuizDetail,
  SavedQuizSummary,
} from '@/lib/quiz/types'

export const QUIZZES_QUERY_KEY = ['quizzes'] as const

export function quizDetailQueryKey(quizId: string) {
  return ['quiz_detail', quizId] as const
}

export function useQuizzes() {
  const supabase = createClient()

  return useQuery<SavedQuizSummary[], Error>({
    queryKey: QUIZZES_QUERY_KEY,
    queryFn: () => listQuizzesRpc(supabase),
    staleTime: 30 * 1000,
    retry: 1,
  })
}

export function useQuizDetail(quizId: string | null) {
  const supabase = createClient()

  return useQuery<SavedQuizDetail, Error>({
    queryKey: quizId ? quizDetailQueryKey(quizId) : ['quiz_detail', 'none'],
    queryFn: () => {
      if (!quizId) throw new Error('Quiz ID is required.')
      return getQuizDetailRpc(supabase, quizId)
    },
    enabled: Boolean(quizId),
    staleTime: 30 * 1000,
    retry: 1,
  })
}

export function useQuizMutations() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  const saveQuiz = useMutation<
    SavedQuizDetail,
    Error,
    {
      title: string
      questions: QuizQuestion[]
      keyFormat: KeyFormat
      sourceFiles: string[]
      warnings: string[]
    }
  >({
    mutationFn: (vars) => saveQuizRpc(supabase, vars),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: QUIZZES_QUERY_KEY })
      queryClient.setQueryData(quizDetailQueryKey(saved.id), saved)
    },
  })

  const saveAttempt = useMutation<
    SavedQuizAttempt,
    Error,
    {
      quizId: string
      questions: QuizQuestion[]
      answers: Record<string, AnswerLetter>
      scope?: QuizAttemptScope
      questionNumbers?: number[] | null
      secondsTaken?: number | null
    }
  >({
    mutationFn: (vars) => saveQuizAttemptRpc(supabase, vars),
    onSuccess: (_attempt, vars) => {
      queryClient.invalidateQueries({ queryKey: QUIZZES_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: quizDetailQueryKey(vars.quizId) })
    },
  })

  const deleteQuiz = useMutation<void, Error, string>({
    mutationFn: (quizId) => deleteQuizRpc(supabase, quizId),
    onSuccess: (_data, quizId) => {
      queryClient.invalidateQueries({ queryKey: QUIZZES_QUERY_KEY })
      queryClient.removeQueries({ queryKey: quizDetailQueryKey(quizId) })
    },
  })

  return {
    saveQuiz,
    saveAttempt,
    deleteQuiz,
  }
}
