'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import {
  loadCaUserDataRpc,
  rateCaReviewRpc,
  recordCaLastViewedRpc,
  saveCaTopicNoteRpc,
  setCaTopicReadRpc,
  setCaTopicSavedRpc,
  type CaUserData,
} from '@/lib/rpc/current-affairs-progress'
import {
  DEFAULT_CA_SETTINGS,
  markRead,
  nextReviewAfterRating,
  type CaReviewGrade,
  type CaUserProgress,
  type CaUserReview,
} from '@/lib/current-affairs/revision'
import { getKolkataTodayString } from '@/lib/kolkata-date'

export const CA_USER_DATA_QUERY_KEY = ['current_affairs_user_data'] as const

function emptyProgress(topicId: number): CaUserProgress {
  return {
    topic_id: topicId,
    read_on: null,
    saved: false,
    note: '',
    last_viewed_at: null,
  }
}

export function useCurrentAffairsUserData() {
  const supabase = createClient()

  return useQuery<CaUserData, Error>({
    queryKey: CA_USER_DATA_QUERY_KEY,
    queryFn: () => loadCaUserDataRpc(supabase),
    staleTime: 60 * 1000,
    retry: 1,
  })
}

export function useCurrentAffairsMutations() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  const toggleRead = useMutation<
    void,
    Error,
    { topicId: number; read: boolean },
    { previous?: CaUserData }
  >({
    mutationFn: ({ topicId, read }) =>
      setCaTopicReadRpc(supabase, {
        topicId,
        read,
        today: getKolkataTodayString(),
      }),
    onMutate: async ({ topicId, read }) => {
      await queryClient.cancelQueries({ queryKey: CA_USER_DATA_QUERY_KEY })
      const previous = queryClient.getQueryData<CaUserData>(
        CA_USER_DATA_QUERY_KEY
      )
      const today = getKolkataTodayString()

      queryClient.setQueryData<CaUserData>(CA_USER_DATA_QUERY_KEY, (old) => {
        const base: CaUserData = old ?? {
          progress: {},
          reviews: {},
          settings: { ...DEFAULT_CA_SETTINGS },
        }
        const currentProgress = base.progress[topicId] ?? emptyProgress(topicId)
        const nextProgress = {
          ...base.progress,
          [topicId]: {
            ...currentProgress,
            read_on: read ? today : null,
          },
        }
        const nextReviews = { ...base.reviews }
        if (read) {
          const initial = markRead(today)
          nextReviews[topicId] = {
            topic_id: topicId,
            level: initial.level,
            due_on: initial.dueOn,
            events: initial.events,
          }
        } else {
          delete nextReviews[topicId]
        }
        return { ...base, progress: nextProgress, reviews: nextReviews }
      })

      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(CA_USER_DATA_QUERY_KEY, ctx.previous)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: CA_USER_DATA_QUERY_KEY })
    },
  })

  const toggleSave = useMutation<
    void,
    Error,
    { topicId: number; saved: boolean },
    { previous?: CaUserData }
  >({
    mutationFn: ({ topicId, saved }) =>
      setCaTopicSavedRpc(supabase, { topicId, saved }),
    onMutate: async ({ topicId, saved }) => {
      await queryClient.cancelQueries({ queryKey: CA_USER_DATA_QUERY_KEY })
      const previous = queryClient.getQueryData<CaUserData>(
        CA_USER_DATA_QUERY_KEY
      )

      queryClient.setQueryData<CaUserData>(CA_USER_DATA_QUERY_KEY, (old) => {
        const base: CaUserData = old ?? {
          progress: {},
          reviews: {},
          settings: { ...DEFAULT_CA_SETTINGS },
        }
        const currentProgress = base.progress[topicId] ?? emptyProgress(topicId)
        return {
          ...base,
          progress: {
            ...base.progress,
            [topicId]: { ...currentProgress, saved },
          },
        }
      })

      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(CA_USER_DATA_QUERY_KEY, ctx.previous)
      }
    },
  })

  const saveNote = useMutation<
    void,
    Error,
    { topicId: number; note: string },
    { previous?: CaUserData }
  >({
    mutationFn: ({ topicId, note }) =>
      saveCaTopicNoteRpc(supabase, { topicId, note }),
    onMutate: async ({ topicId, note }) => {
      await queryClient.cancelQueries({ queryKey: CA_USER_DATA_QUERY_KEY })
      const previous = queryClient.getQueryData<CaUserData>(
        CA_USER_DATA_QUERY_KEY
      )

      queryClient.setQueryData<CaUserData>(CA_USER_DATA_QUERY_KEY, (old) => {
        const base: CaUserData = old ?? {
          progress: {},
          reviews: {},
          settings: { ...DEFAULT_CA_SETTINGS },
        }
        const currentProgress = base.progress[topicId] ?? emptyProgress(topicId)
        return {
          ...base,
          progress: {
            ...base.progress,
            [topicId]: { ...currentProgress, note },
          },
        }
      })

      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(CA_USER_DATA_QUERY_KEY, ctx.previous)
      }
    },
  })

  const recordLastViewed = useMutation<void, Error, { topicId: number }>({
    mutationFn: ({ topicId }) => recordCaLastViewedRpc(supabase, { topicId }),
    onSuccess: (_data, { topicId }) => {
      queryClient.setQueryData<CaUserData>(CA_USER_DATA_QUERY_KEY, (old) => {
        if (!old) return old
        const currentProgress = old.progress[topicId] ?? emptyProgress(topicId)
        return {
          ...old,
          progress: {
            ...old.progress,
            [topicId]: {
              ...currentProgress,
              last_viewed_at: new Date().toISOString(),
            },
          },
          settings: {
            ...old.settings,
            last_topic_id: topicId,
          },
        }
      })
    },
  })

  const rateReview = useMutation<
    CaUserReview,
    Error,
    { topicId: number; currentReview: CaUserReview; grade: CaReviewGrade },
    { previous?: CaUserData }
  >({
    mutationFn: ({ topicId, currentReview, grade }) =>
      rateCaReviewRpc(supabase, {
        topicId,
        currentReview,
        grade,
        today: getKolkataTodayString(),
      }),
    onMutate: async ({ topicId, currentReview, grade }) => {
      await queryClient.cancelQueries({ queryKey: CA_USER_DATA_QUERY_KEY })
      const previous = queryClient.getQueryData<CaUserData>(
        CA_USER_DATA_QUERY_KEY
      )
      const today = getKolkataTodayString()
      const next = nextReviewAfterRating(currentReview.level, grade, today)

      queryClient.setQueryData<CaUserData>(CA_USER_DATA_QUERY_KEY, (old) => {
        const base: CaUserData = old ?? {
          progress: {},
          reviews: {},
          settings: { ...DEFAULT_CA_SETTINGS },
        }
        return {
          ...base,
          reviews: {
            ...base.reviews,
            [topicId]: {
              topic_id: topicId,
              level: next.level,
              due_on: next.dueOn,
              events: [...currentReview.events, [today, grade]],
            },
          },
        }
      })

      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(CA_USER_DATA_QUERY_KEY, ctx.previous)
      }
    },
  })

  return {
    toggleRead,
    toggleSave,
    saveNote,
    recordLastViewed,
    rateReview,
  }
}
