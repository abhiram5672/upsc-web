'use client'

import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import {
  startTimerRpc,
  stopTimerRpc,
  pauseTimerRpc,
  resumeTimerRpc,
  updateTimeLogRpc,
} from '@/lib/rpc/timer'
import {
  calculateEffectiveSessionBounds,
  createOptimisticSession,
  applyOptimisticDelete,
  applyOptimisticPause,
  applyOptimisticResume,
} from '@/lib/focus/timer-logic'
import {
  saveTimerToCache,
  loadTimerFromCache,
  saveSessionsToCache,
  loadSessionsFromCache,
  getCurrentUserId,
} from '@/lib/focus/timer-cache'

export interface RunningTimer {
  activity: string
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
  activity: string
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

export function useFocusTimer() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const todayStr = getKolkataTodayString()
  const cachedUserId = getCurrentUserId()
  const userRef = useRef<string | null>(cachedUserId)

  // Fetch current authenticated user ID at page load
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.id) {
        userRef.current = user.id
      }
    })
  }, [supabase])

  // Load cached state from localStorage so the screen can render instantly on
  // return without waiting for a network round-trip.  The cache is refreshed
  // from the server in the background — these are only used as `initialData`.
  const [cachedTimer] = useState(() => loadTimerFromCache(cachedUserId))
  const [cachedSessions] = useState(() => loadSessionsFromCache<TimeSession>(todayStr, cachedUserId))

  // 1. Fetch currently running timer from active_timer
  const runningQuery = useQuery<RunningTimer | null>({
    queryKey: ['active_timer'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        saveTimerToCache(null, cachedUserId)
        return null
      }

      const { data, error } = await supabase
        .from('active_timer')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()

      if (error) throw error
      if (!data) {
        saveTimerToCache(null, user.id)
        return null
      }

      const isPaused = Boolean(data.paused_at)
      const pausedAt = data.paused_at ? new Date(data.paused_at) : null

      const result: RunningTimer = {
        activity: String(data.activity || 'ca'),
        subject: data.subject,
        topic: data.topic || '',
        start: new Date(data.start_time),
        isPaused,
        pausedAt,
      }
      saveTimerToCache(result, user.id)
      return result
    },
    // Show last-known timer state immediately; server fetch updates it in the
    // background.  This prevents blank/skeleton screens on page return.
    initialData: cachedTimer?.data !== undefined ? cachedTimer.data : undefined,
    initialDataUpdatedAt: cachedTimer?.updatedAt,
    refetchInterval: 5000,
  })

  // 2. Fetch logged study sessions for today from time_log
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

      const sessions = data.map((row) => {
        const start = new Date(row.start_time).getTime()
        const end = new Date(row.end_time).getTime()
        const durationSeconds = Math.max(0, Math.round((end - start) / 1000))
        const durationMinutes = Math.max(0, Math.round((end - start) / 60000))

        return {
          id: row.id,
          log_date: row.log_date,
          subject: row.subject,
          topic: row.topic || '',
          activity: String(row.activity || 'ca'),
          start_time: row.start_time,
          end_time: row.end_time,
          durationMinutes,
          durationSeconds,
        }
      })
      saveSessionsToCache(sessions, todayStr, user.id)
      return sessions
    },
    initialData: cachedSessions?.data,
    initialDataUpdatedAt: cachedSessions?.updatedAt,
  })

  const running = runningQuery.data
  const [elapsedSeconds, setElapsedSeconds] = useState(0)

  useEffect(() => {
    if (!running) {
      return
    }
    const update = () => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - running.start.getTime()) / 1000))
      )
    }
    update()
    const interval = setInterval(update, 1000)
    return () => clearInterval(interval)
  }, [running])

  // 4. Mutation: Start timer
  const startTimerMutation = useMutation<
    void,
    Error,
    { activity: string; subject?: string; topic?: string }
  >({
    mutationFn: async ({ activity, subject, topic }) => {
      const startTime = new Date()
      const subj =
        subject ||
        (ACTIVITIES as Record<string, { fullLabel: string }>)[activity]?.fullLabel ||
        activity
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
      const actionUserId = userRef.current || getCurrentUserId() || null
      const optimistic: RunningTimer = {
        activity,
        subject:
          subject ||
          (ACTIVITIES as Record<string, { fullLabel: string }>)[activity]?.fullLabel ||
          activity,
        topic: topic || '',
        start: new Date(),
      }
      queryClient.setQueryData<RunningTimer | null>(['active_timer'], () => optimistic)
      if (actionUserId) {
        saveTimerToCache(optimistic, actionUserId)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 5. Mutation: Stop timer — optimistically adds the new session to the list
  //    so the UI updates instantly. Rolls back both the timer and the session
  //    list if the server write fails.
  const stopTimerMutation = useMutation<
    void,
    Error,
    void,
    {
      previousTimer: RunningTimer | null | undefined
      previousSessions: TimeSession[] | undefined
      actionUserId: string | null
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

      // Snapshot previous values and user ID from the moment of the action
      const actionUserId = userRef.current || getCurrentUserId() || null
      const previousTimer = queryClient.getQueryData<RunningTimer | null>(['active_timer'])
      const previousSessions = queryClient.getQueryData<TimeSession[]>(['time_sessions', todayStr])

      // Build optimistic session from the running timer using pure helper
      if (previousTimer) {
        const optimisticSession = createOptimisticSession({
          timer: previousTimer,
          todayStr,
        })

        queryClient.setQueryData<TimeSession[]>(['time_sessions', todayStr], (old) => [
          optimisticSession,
          ...(old || []),
        ])
      }

      // Clear the timer
      queryClient.setQueryData<RunningTimer | null>(['active_timer'], null)
      if (actionUserId) {
        saveTimerToCache(null, actionUserId)
      }

      return { previousTimer, previousSessions, actionUserId }
    },
    onError: (_err, _vars, context) => {
      // Roll back — restore the timer and session list to their previous state
      if (context) {
        if (context.previousTimer !== undefined) {
          queryClient.setQueryData(['active_timer'], context.previousTimer)
          // When stopping fails, use the user ID from the moment of the action.
          // If it's missing, skip the cache write.
          if (context.actionUserId) {
            saveTimerToCache(context.previousTimer, context.actionUserId)
          }
        }
        if (context.previousSessions !== undefined) {
          queryClient.setQueryData(['time_sessions', todayStr], context.previousSessions)
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
      queryClient.invalidateQueries({ queryKey: ['time_sessions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 6. Mutation: Pause timer — snapshots previous timer, optimistically pauses,
  //    and rolls back with error if the server write fails.
  const pauseTimerMutation = useMutation<
    void,
    Error,
    void,
    {
      previousTimer: RunningTimer | null | undefined
      actionUserId: string | null
    }
  >({
    mutationFn: async () => {
      if (!running || running.isPaused) return
      const { error } = await pauseTimerRpc(supabase)
      if (error) throw new Error('Could not save. Please try again.')
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['active_timer'] })
      const actionUserId = userRef.current || getCurrentUserId() || null
      const previousTimer = queryClient.getQueryData<RunningTimer | null>(['active_timer'])
      const pauseDate = new Date()
      queryClient.setQueryData<RunningTimer | null>(['active_timer'], (old) => {
        if (!old) return null
        const updated = applyOptimisticPause(old, pauseDate)
        if (actionUserId) {
          saveTimerToCache(updated, actionUserId)
        }
        return updated
      })
      return { previousTimer, actionUserId }
    },
    onError: (_err, _vars, context) => {
      if (context && context.previousTimer !== undefined) {
        queryClient.setQueryData(['active_timer'], context.previousTimer)
        if (context.actionUserId) {
          saveTimerToCache(context.previousTimer, context.actionUserId)
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
    },
  })

  // 7. Mutation: Resume timer — snapshots previous timer, optimistically resumes,
  //    and rolls back with error if the server write fails.
  const resumeTimerMutation = useMutation<
    void,
    Error,
    void,
    {
      previousTimer: RunningTimer | null | undefined
      actionUserId: string | null
    }
  >({
    mutationFn: async () => {
      if (!running || !running.isPaused) return
      const { error } = await resumeTimerRpc(supabase, {
        start: running.start,
        pausedAt: running.pausedAt || new Date(),
      })
      if (error) throw new Error('Could not save. Please try again.')
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['active_timer'] })
      const actionUserId = userRef.current || getCurrentUserId() || null
      const previousTimer = queryClient.getQueryData<RunningTimer | null>(['active_timer'])
      const resumeDate = new Date()
      queryClient.setQueryData<RunningTimer | null>(['active_timer'], (old) => {
        if (!old) return null
        const updated = applyOptimisticResume(old, resumeDate)
        if (actionUserId) {
          saveTimerToCache(updated, actionUserId)
        }
        return updated
      })
      return { previousTimer, actionUserId }
    },
    onError: (_err, _vars, context) => {
      if (context && context.previousTimer !== undefined) {
        queryClient.setQueryData(['active_timer'], context.previousTimer)
        if (context.actionUserId) {
          saveTimerToCache(context.previousTimer, context.actionUserId)
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
    },
  })

  // 8. Mutation: Delete logged session — optimistically removes from the list;
  //    rolls back if the delete fails.
  const deleteSessionMutation = useMutation<
    void,
    Error,
    { id: string },
    { previousSessions: TimeSession[] | undefined }
  >({
    mutationFn: async ({ id }) => {
      const { error } = await supabase.from('time_log').delete().eq('id', id)
      if (error) throw error
    },
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: ['time_sessions', todayStr] })
      const previousSessions = queryClient.getQueryData<TimeSession[]>(['time_sessions', todayStr])

      queryClient.setQueryData<TimeSession[]>(['time_sessions', todayStr], (old) =>
        applyOptimisticDelete(old, id)
      )

      return { previousSessions }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousSessions !== undefined) {
        queryClient.setQueryData(['time_sessions', todayStr], context.previousSessions)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['time_sessions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 9. Mutation: Update logged session
  const updateSessionMutation = useMutation<
    void,
    Error,
    { id: string; startTime: string; endTime: string }
  >({
    mutationFn: async ({ id, startTime, endTime }) => {
      const { error } = await updateTimeLogRpc(supabase, {
        p_id: id,
        p_start: startTime,
        p_end: endTime,
      })
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['time_sessions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // Calculations for today's accumulated duration per activity
  const sessions = sessionsQuery.data || []
  const todayMinutesByActivity: Record<string, number> = {
    ca: sessions.filter((s) => s.activity === 'ca').reduce((sum, s) => sum + s.durationMinutes, 0),
    aw: sessions.filter((s) => s.activity === 'aw').reduce((sum, s) => sum + s.durationMinutes, 0),
    rev: sessions.filter((s) => s.activity === 'rev').reduce((sum, s) => sum + s.durationMinutes, 0),
  }

  const todaySecondsByActivity: Record<string, number> = {
    ca: sessions.filter((s) => s.activity === 'ca').reduce((sum, s) => sum + s.durationSeconds, 0),
    aw: sessions.filter((s) => s.activity === 'aw').reduce((sum, s) => sum + s.durationSeconds, 0),
    rev: sessions.filter((s) => s.activity === 'rev').reduce((sum, s) => sum + s.durationSeconds, 0),
  }

  for (const s of sessions) {
    if (s.activity !== 'ca' && s.activity !== 'aw' && s.activity !== 'rev') {
      todayMinutesByActivity[s.activity] = (todayMinutesByActivity[s.activity] || 0) + s.durationMinutes
      todaySecondsByActivity[s.activity] = (todaySecondsByActivity[s.activity] || 0) + s.durationSeconds
    }
  }

  const totalMinutesToday = Object.values(todayMinutesByActivity).reduce((sum, m) => sum + m, 0)
  const totalSecondsToday = Object.values(todaySecondsByActivity).reduce((sum, s) => sum + s, 0)

  return {
    running,
    elapsedSeconds,
    isLoading: runningQuery.isLoading || sessionsQuery.isLoading,
    sessions,
    todayMinutesByActivity,
    totalMinutesToday,
    todaySecondsByActivity,
    totalSecondsToday,
    startTimer: startTimerMutation.mutateAsync,
    isStarting: startTimerMutation.isPending,
    stopTimer: stopTimerMutation.mutateAsync,
    isStopping: stopTimerMutation.isPending,
    pauseTimer: pauseTimerMutation.mutateAsync,
    isPausing: pauseTimerMutation.isPending,
    resumeTimer: resumeTimerMutation.mutateAsync,
    isResuming: resumeTimerMutation.isPending,
    deleteSession: deleteSessionMutation.mutateAsync,
    updateSession: updateSessionMutation.mutateAsync,
    isUpdatingSession: updateSessionMutation.isPending,
    refetch: () => {
      runningQuery.refetch()
      sessionsQuery.refetch()
    },
  }
}
