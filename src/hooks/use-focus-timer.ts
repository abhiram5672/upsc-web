'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import {
  startTimerRpc,
  stopTimerRpc,
  pauseTimerRpc,
  resumeTimerRpc,
} from '@/lib/rpc/timer'
import {
  calculateElapsedSeconds,
  calculateResumedStartTime,
  calculateEffectiveSessionBounds,
} from '@/lib/focus/timer-logic'

export interface RunningTimer {
  activity: 'ca' | 'aw' | 'rev'
  subject: string
  topic: string
  start: Date
  isPaused?: boolean
  pausedAt?: Date | null
}

export interface TimeSession {
  id: string
  log_date: string
  subject: string
  topic: string
  activity: 'ca' | 'aw' | 'rev'
  start_time: string
  end_time: string
  durationMinutes: number
  durationSeconds: number
}

export const ACTIVITIES = {
  ca: { label: 'Current Affairs', fullLabel: 'Current Affairs & Newspaper', desc: 'The Hindu, Indian Express, Monthly Compilations' },
  aw: { label: 'Answer Writing', fullLabel: 'Answer Writing Practice', desc: 'Mains GS questions, Essay drafting, Model answers' },
  rev: { label: 'Revision', fullLabel: 'Spaced Syllabus Revision', desc: 'Micro-topic recall, NCERT review, Flashcards' },
} as const

const SESSIONS_CACHE_PREFIX = 'revizora_cached_time_sessions_'

function getCachedSessions(todayStr: string): TimeSession[] | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const raw = localStorage.getItem(SESSIONS_CACHE_PREFIX + todayStr)
    if (!raw) return undefined
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed
  } catch {
    // Ignore storage parse error
  }
  return undefined
}

export function useFocusTimer() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const todayStr = getKolkataTodayString()

  // 1. Fetch currently running timer from active_timer
  const runningQuery = useQuery<RunningTimer | null>({
    queryKey: ['active_timer'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return null

      const { data, error } = await supabase
        .from('active_timer')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()

      if (error) throw error
      if (!data) return null

      const isPaused = Boolean(data.paused_at)
      const pausedAt = data.paused_at ? new Date(data.paused_at) : null

      return {
        activity: data.activity as 'ca' | 'aw' | 'rev',
        subject: data.subject,
        topic: data.topic || '',
        start: new Date(data.start_time),
        isPaused,
        pausedAt,
      }
    },
    refetchInterval: 5000,
  })

  // 2. Fetch logged study sessions for today from time_log (cache-first straight away, refresh in background)
  const sessionsQuery = useQuery<TimeSession[]>({
    queryKey: ['time_sessions', todayStr],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return []

      const { data, error } = await supabase
        .from('time_log')
        .select('*')
        .eq('user_id', user.id)
        .gte('log_date', todayStr)
        .order('start_time', { ascending: false })

      if (error) throw error
      if (!data) return []

      const mapped: TimeSession[] = data.map((row) => {
        const start = new Date(row.start_time).getTime()
        const end = new Date(row.end_time).getTime()
        const durationSeconds = Math.max(0, Math.round((end - start) / 1000))
        const durationMinutes = Math.max(0, Math.round((end - start) / 60000))

        return {
          id: row.id,
          log_date: row.log_date,
          subject: row.subject,
          topic: row.topic || '',
          activity: row.activity as 'ca' | 'aw' | 'rev',
          start_time: row.start_time,
          end_time: row.end_time,
          durationMinutes,
          durationSeconds,
        }
      })

      // Store in localStorage cache straight away for subsequent instant loads
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(SESSIONS_CACHE_PREFIX + todayStr, JSON.stringify(mapped))
          localStorage.setItem(SESSIONS_CACHE_PREFIX + todayStr + '_ts', String(Date.now()))
        } catch {
          // Ignore storage errors
        }
      }

      return mapped
    },
    initialData: () => getCachedSessions(todayStr),
    initialDataUpdatedAt: () => {
      if (typeof window === 'undefined') return 0
      const ts = localStorage.getItem(SESSIONS_CACHE_PREFIX + todayStr + '_ts')
      return ts ? Number(ts) : 0
    },
    staleTime: 1000 * 15, // 15s stale window allows instant cache reuse while background refreshing
  })

  const running = runningQuery.data
  const elapsedSeconds = running
    ? calculateElapsedSeconds({
        start: running.start,
        isPaused: running.isPaused,
        pausedAt: running.pausedAt,
      })
    : 0

  // 4. Mutation: Start timer (optimistic UI update first, background DB sync)
  const startTimerMutation = useMutation<
    void,
    Error,
    { activity: 'ca' | 'aw' | 'rev'; subject?: string; topic?: string },
    { previousActive: RunningTimer | null | undefined }
  >({
    mutationFn: async ({ activity, subject, topic }) => {
      const startTime = new Date()
      const subj = subject || ACTIVITIES[activity].fullLabel
      const top = topic || ''

      const { error } = await startTimerRpc(supabase, {
        p_activity: activity,
        p_subject: subj,
        p_topic: top,
        p_start: startTime.toISOString(),
      })

      if (error) throw error
    },
    onMutate: async ({ activity, subject, topic }) => {
      await queryClient.cancelQueries({ queryKey: ['active_timer'] })
      const previousActive = queryClient.getQueryData<RunningTimer | null>(['active_timer'])

      queryClient.setQueryData<RunningTimer | null>(['active_timer'], () => ({
        activity,
        subject: subject || ACTIVITIES[activity].fullLabel,
        topic: topic || '',
        start: new Date(),
        isPaused: false,
        pausedAt: null,
      }))

      return { previousActive }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousActive !== undefined) {
        queryClient.setQueryData(['active_timer'], context.previousActive)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 5. Mutation: Pause timer (optimistic UI update first, background DB sync)
  const pauseTimerMutation = useMutation<
    void,
    Error,
    void,
    { previousActive: RunningTimer | null | undefined }
  >({
    mutationFn: async () => {
      const { error } = await pauseTimerRpc(supabase)
      if (error) throw error
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['active_timer'] })
      const previousActive = queryClient.getQueryData<RunningTimer | null>(['active_timer'])

      queryClient.setQueryData<RunningTimer | null>(['active_timer'], (prev) =>
        prev
          ? {
              ...prev,
              isPaused: true,
              pausedAt: new Date(),
            }
          : null
      )

      return { previousActive }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousActive !== undefined) {
        queryClient.setQueryData(['active_timer'], context.previousActive)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 6. Mutation: Resume timer (optimistic UI update first, background DB sync)
  const resumeTimerMutation = useMutation<
    void,
    Error,
    void,
    { previousActive: RunningTimer | null | undefined }
  >({
    mutationFn: async () => {
      const active = queryClient.getQueryData<RunningTimer | null>(['active_timer'])
      const { error } = await resumeTimerRpc(
        supabase,
        active?.pausedAt
          ? {
              start: active.start,
              pausedAt: active.pausedAt,
            }
          : undefined
      )
      if (error) throw error
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['active_timer'] })
      const previousActive = queryClient.getQueryData<RunningTimer | null>(['active_timer'])

      queryClient.setQueryData<RunningTimer | null>(['active_timer'], (prev) => {
        if (!prev) return null
        const newStart = prev.pausedAt
          ? calculateResumedStartTime({
              start: prev.start,
              pausedAt: prev.pausedAt,
              resumeTime: new Date(),
            })
          : prev.start
        return {
          ...prev,
          start: newStart,
          isPaused: false,
          pausedAt: null,
        }
      })

      return { previousActive }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousActive !== undefined) {
        queryClient.setQueryData(['active_timer'], context.previousActive)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 7. Mutation: Stop timer (optimistic UI update & session log update first, background DB sync)
  const stopTimerMutation = useMutation<
    void,
    Error,
    void,
    {
      previousActive: RunningTimer | null | undefined
      previousSessions: TimeSession[] | undefined
    }
  >({
    mutationFn: async () => {
      if (!running) return
      const bounds = calculateEffectiveSessionBounds({
        start: running.start,
        isPaused: running.isPaused,
        pausedAt: running.pausedAt,
        stopTime: new Date(),
      })

      const { error } = await stopTimerRpc(supabase, {
        p_log_date: todayStr,
        p_start: bounds.startTime.toISOString(),
        p_end: bounds.endTime.toISOString(),
      })

      if (error) throw error
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['active_timer'] })
      await queryClient.cancelQueries({ queryKey: ['time_sessions', todayStr] })

      const previousActive = queryClient.getQueryData<RunningTimer | null>(['active_timer'])
      const previousSessions = queryClient.getQueryData<TimeSession[]>(['time_sessions', todayStr])

      // Optimistically add the new completed session to the session log straight away
      if (previousActive) {
        const bounds = calculateEffectiveSessionBounds({
          start: previousActive.start,
          isPaused: previousActive.isPaused,
          pausedAt: previousActive.pausedAt,
          stopTime: new Date(),
        })

        const optimisticSession: TimeSession = {
          id: `opt-${Date.now()}`,
          log_date: todayStr,
          subject: previousActive.subject,
          topic: previousActive.topic || '',
          activity: previousActive.activity,
          start_time: bounds.startTime.toISOString(),
          end_time: bounds.endTime.toISOString(),
          durationMinutes: bounds.durationMinutes,
          durationSeconds: bounds.durationSeconds,
        }

        const updatedSessions = [optimisticSession, ...(previousSessions || [])]
        queryClient.setQueryData<TimeSession[]>(['time_sessions', todayStr], updatedSessions)

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(
              SESSIONS_CACHE_PREFIX + todayStr,
              JSON.stringify(updatedSessions)
            )
          } catch {
            // Ignore storage errors
          }
        }
      }

      // Immediately clear active timer
      queryClient.setQueryData<RunningTimer | null>(['active_timer'], null)

      return { previousActive, previousSessions }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousActive !== undefined) {
        queryClient.setQueryData(['active_timer'], context.previousActive)
      }
      if (context?.previousSessions !== undefined) {
        queryClient.setQueryData(['time_sessions', todayStr], context.previousSessions)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
      queryClient.invalidateQueries({ queryKey: ['time_sessions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 6. Mutation: Delete logged session
  const deleteSessionMutation = useMutation<void, Error, { id: string }>({
    mutationFn: async ({ id }) => {
      const { error } = await supabase.from('time_log').delete().eq('id', id)
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['time_sessions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // Calculations for today's accumulated duration per activity
  const sessions = sessionsQuery.data || []
  const todayMinutesByActivity = {
    ca: sessions.filter((s) => s.activity === 'ca').reduce((sum, s) => sum + s.durationMinutes, 0),
    aw: sessions.filter((s) => s.activity === 'aw').reduce((sum, s) => sum + s.durationMinutes, 0),
    rev: sessions.filter((s) => s.activity === 'rev').reduce((sum, s) => sum + s.durationMinutes, 0),
  }

  const todaySecondsByActivity = {
    ca: sessions.filter((s) => s.activity === 'ca').reduce((sum, s) => sum + s.durationSeconds, 0),
    aw: sessions.filter((s) => s.activity === 'aw').reduce((sum, s) => sum + s.durationSeconds, 0),
    rev: sessions.filter((s) => s.activity === 'rev').reduce((sum, s) => sum + s.durationSeconds, 0),
  }

  const totalMinutesToday =
    todayMinutesByActivity.ca + todayMinutesByActivity.aw + todayMinutesByActivity.rev

  const totalSecondsToday =
    todaySecondsByActivity.ca + todaySecondsByActivity.aw + todaySecondsByActivity.rev

  return {
    running,
    elapsedSeconds,
    isLoading: runningQuery.isLoading || sessionsQuery.isLoading,
    sessions,
    todayMinutesByActivity,
    totalMinutesToday,
    todaySecondsByActivity,
    totalSecondsToday,
    startTimer: async (args: { activity: 'ca' | 'aw' | 'rev'; subject?: string; topic?: string }) => {
      startTimerMutation.mutate(args)
    },
    isStarting: startTimerMutation.isPending,
    pauseTimer: async () => {
      pauseTimerMutation.mutate()
    },
    isPausing: pauseTimerMutation.isPending,
    resumeTimer: async () => {
      resumeTimerMutation.mutate()
    },
    isResuming: resumeTimerMutation.isPending,
    stopTimer: async () => {
      stopTimerMutation.mutate()
    },
    isStopping: stopTimerMutation.isPending,
    deleteSession: deleteSessionMutation.mutateAsync,
    refetch: () => {
      runningQuery.refetch()
      sessionsQuery.refetch()
    },
  }
}
