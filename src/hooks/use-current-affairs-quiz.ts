'use client'

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import {
  CA_QUIZ_ATTEMPTS_PAGE_SIZE,
  listCaJanuaryQuizRpc,
  listCaQuizAttemptsRpc,
  saveCaQuizAttemptRpc,
  type SaveCaQuizAttemptInput,
} from '@/lib/rpc/current-affairs-quiz'
import type { CaQuizAttempt } from '@/lib/current-affairs/quiz'
import type { CaJanuaryQuizQuestion } from '@/lib/current-affairs/types'

export const CA_JANUARY_QUIZ_QUERY_KEY = ['current_affairs_jan_quiz'] as const
export const CA_QUIZ_ATTEMPTS_QUERY_KEY = [
  'current_affairs_quiz_attempts',
] as const

export function useCaJanuaryQuiz() {
  const supabase = createClient()

  return useQuery<CaJanuaryQuizQuestion[], Error>({
    queryKey: CA_JANUARY_QUIZ_QUERY_KEY,
    queryFn: () => listCaJanuaryQuizRpc(supabase),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  })
}

export function useCaQuizAttempts() {
  const supabase = createClient()

  return useInfiniteQuery<
    { attempts: CaQuizAttempt[]; hasMore: boolean },
    Error
  >({
    queryKey: CA_QUIZ_ATTEMPTS_QUERY_KEY,
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      listCaQuizAttemptsRpc(supabase, {
        offset: Number(pageParam ?? 0),
        limit: CA_QUIZ_ATTEMPTS_PAGE_SIZE,
      }),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage.hasMore) return undefined
      return allPages.reduce((sum, p) => sum + p.attempts.length, 0)
    },
    staleTime: 60 * 1000,
    retry: 1,
  })
}

export function useSaveCaQuizAttempt() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  return useMutation<CaQuizAttempt, Error, SaveCaQuizAttemptInput>({
    mutationFn: (input) => saveCaQuizAttemptRpc(supabase, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CA_QUIZ_ATTEMPTS_QUERY_KEY })
    },
  })
}
