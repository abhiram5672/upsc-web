'use client'

import { useState, useEffect } from 'react'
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
  calculateResumedStartTime,
  calculateEffectiveSessionBounds,
} from '@/lib/focus/timer-logic'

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
        activity: String(data.activity || 'ca'),
        subject: data.subject,
        topic: data.topic || '',
        start: new Date(data.start_time),
        isPaused,
        pausedAt,
      }
    },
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

      return data.map((row) => {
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
    },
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
      queryClient.setQueryData<RunningTimer | null>(['active_timer'], () => ({
        activity,
        subject:
          subject ||
          (ACTIVITIES as Record<string, { fullLabel: string }>)[activity]?.fullLabel ||
          activity,
        topic: topic || '',
        start: new Date(),
      }))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 5. Mutation: Stop timer
  const stopTimerMutation = useMutation<void, Error, void>({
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
      queryClient.setQueryData<RunningTimer | null>(['active_timer'], null)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
      queryClient.invalidateQueries({ queryKey: ['time_sessions'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 6. Mutation: Pause timer
  const pauseTimerMutation = useMutation<void, Error, void>({
    mutationFn: async () => {
      if (!running || running.isPaused) return
      const { error } = await pauseTimerRpc(supabase)
      if (error) throw error
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['active_timer'] })
      const pauseDate = new Date()
      queryClient.setQueryData<RunningTimer | null>(['active_timer'], (old) => {
        if (!old) return null
        return {
          ...old,
          isPaused: true,
          pausedAt: pauseDate,
        }
      })
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
    },
  })

  // 7. Mutation: Resume timer
  const resumeTimerMutation = useMutation<void, Error, void>({
    mutationFn: async () => {
      if (!running || !running.isPaused) return
      const { error } = await resumeTimerRpc(supabase, {
        start: running.start,
        pausedAt: running.pausedAt || new Date(),
      })
      if (error) throw error
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['active_timer'] })
      queryClient.setQueryData<RunningTimer | null>(['active_timer'], (old) => {
        if (!old) return null
        const newStart = calculateResumedStartTime({
          start: old.start,
          pausedAt: old.pausedAt || new Date(),
          resumeTime: new Date(),
        })
        return {
          ...old,
          start: newStart,
          isPaused: false,
          pausedAt: null,
        }
      })
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['active_timer'] })
    },
  })

  // 8. Mutation: Delete logged session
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
