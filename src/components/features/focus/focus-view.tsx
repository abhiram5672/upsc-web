'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  Timer,
  Play,
  Pause,
  Square,
  Clock,
  Trash2,
  BookOpen,
  PenTool,
  RotateCcw,
  Loader2,
  Check,
  Pencil,
  X,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { TimePicker } from '@/components/ui/time-picker'
import { useAppTheme } from '@/context/theme-context'
import { useFocusTimer, ACTIVITIES, type TimeSession } from '@/hooks/use-focus-timer'
import { useDashboardData } from '@/hooks/use-dashboard-data'
import { allocationFor } from '@/lib/allocation'
import { getActivityLabels } from '@/lib/settings'
import { showError } from '@/components/shared/error-message'
import { ShowAllList } from '@/components/shared/show-all-list'
import { cn } from '@/lib/utils'
import {
  recalculateDuration,
  calculateEndTimeFromDuration,
  validateTimeLogSession,
  dateToTimeString,
  updateDateWithTimeString,
} from '@/lib/focus/time-log-edit'
import { calculateElapsedSeconds } from '@/lib/focus/timer-logic'
import { requestTimerNotificationPermission } from '@/lib/focus/timer-notification'
import { useTimerNotificationSync } from '@/hooks/use-timer-notification'

function formatSeconds(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60

  const hh = String(h).padStart(2, '0')
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')

  return `${hh}:${mm}:${ss}`
}

function ActiveTimerClock({
  startTime,
  isPaused,
  pausedAt,
}: {
  startTime: Date
  isPaused?: boolean
  pausedAt?: Date | null
}) {
  const [elapsed, setElapsed] = useState(() =>
    calculateElapsedSeconds({ start: startTime, isPaused, pausedAt, now: new Date() })
  )

  useEffect(() => {
    if (isPaused) {
      return
    }

    const timer = setInterval(() => {
      setElapsed(
        calculateElapsedSeconds({
          start: startTime,
          isPaused: false,
          pausedAt: null,
          now: new Date(),
        })
      )
    }, 1000)

    return () => clearInterval(timer)
  }, [startTime, isPaused, pausedAt])

  return <>{formatSeconds(elapsed)}</>
}

function formatSecondsDetailed(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0s'
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  if (h > 0) return `${h}h ${m}m ${s}s`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

function formatHoursToXhYm(hours: number): string {
  const totalMinutes = Math.round(hours * 60)
  if (totalMinutes <= 0) return '0m'
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  if (h > 0) {
    return `${h}h ${m}m`
  }
  return `0h ${m}m`
}

function formatHoursDec(h: number): string {
  if (h <= 0) return '0'
  const rounded = Math.round(h * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function formatTime(isoString: string): string {
  try {
    const d = new Date(isoString)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return isoString
  }
}

interface ActivityCardProps {
  buttonId?: string
  activity: 'ca' | 'aw' | 'rev'
  title: string
  desc?: string
  icon: React.ReactNode
  loggedMinutes: number
  loggedSeconds?: number
  targetHours: number
  onStart: (activity: 'ca' | 'aw' | 'rev') => void
  isStarting: boolean
  startingActivity: string | null
  currentAccentColor: string
  currentAccentForeground: string
}

function ActivityCard({
  buttonId,
  activity,
  title,
  icon,
  loggedMinutes,
  loggedSeconds = 0,
  targetHours,
  onStart,
  isStarting,
  startingActivity,
  currentAccentColor,
  currentAccentForeground,
}: ActivityCardProps) {
  const loggedHours = loggedMinutes / 60
  const isTargetMet = targetHours > 0 && loggedHours >= targetHours
  const progressPercent =
    targetHours > 0 ? Math.min(100, Math.round((loggedHours / targetHours) * 100)) : 0

  const loggedTimeStr = loggedSeconds > 0 ? formatSecondsDetailed(loggedSeconds) : formatHoursToXhYm(loggedHours)
  const targetTimeStr = formatHoursToXhYm(targetHours)

  return (
    <GlassCard className="p-[24px] flex flex-col justify-between hover:border-black/20 dark:hover:border-white/20 transition-all duration-200">
      <div className="flex flex-col">
        {/* Icon & Target Row */}
        <div className="flex items-start justify-between gap-2 mb-[12px]">
          <div
            className="size-11 rounded-2xl flex items-center justify-center shadow-xs shrink-0"
            style={{
              backgroundColor: `${currentAccentColor}1F`,
              color: currentAccentColor,
            }}
          >
            {icon}
          </div>

          <div className="text-right">
            <span className="text-[13px] sm:text-[14px] font-medium text-slate-600 dark:text-slate-300 tabular-nums block">
              Today: {loggedTimeStr} of {targetTimeStr}
            </span>
            {isTargetMet && (
              <div className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                <Check className="size-3.5 stroke-[2.5]" />
                <span>Target met</span>
              </div>
            )}
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div className="w-full h-1.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden mb-[16px]">
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${progressPercent}%`,
              backgroundColor: isTargetMet ? '#10B981' : currentAccentColor,
            }}
          />
        </div>

        {/* Title */}
        <h3 className="text-[20px] font-semibold text-slate-900 dark:text-white leading-snug mb-[16px]">
          {title}
        </h3>
      </div>

      {/* Button */}
      <div className="mt-auto">
        <button
          id={buttonId}
          type="button"
          onClick={() => onStart(activity)}
          disabled={isStarting}
          className="w-full h-[48px] rounded-full inline-flex items-center justify-center gap-2.5 text-[16px] font-semibold shadow-sm transition-all hover:opacity-95 active:scale-[0.98] cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: currentAccentColor,
            color: currentAccentForeground,
          }}
        >
          {startingActivity === activity ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Play className="size-4 fill-current" />
          )}
          <span>Start Session</span>
        </button>
      </div>
    </GlassCard>
  )
}

interface SessionLogItemProps {
  session: TimeSession
  allSessions: TimeSession[]
  currentAccentColor: string
  activityLabel: string
  onDelete: (id: string) => void
  onUpdate: (params: { id: string; startTime: string; endTime: string }) => Promise<void>
  isUpdating: boolean
}

function SessionLogItem({
  session,
  allSessions,
  currentAccentColor,
  activityLabel,
  onDelete,
  onUpdate,
  isUpdating,
}: SessionLogItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [startTimeStr, setStartTimeStr] = useState(() =>
    dateToTimeString(new Date(session.start_time))
  )
  const [endTimeStr, setEndTimeStr] = useState(() =>
    dateToTimeString(new Date(session.end_time))
  )
  const [durationMinutes, setDurationMinutes] = useState(session.durationMinutes)
  const [inlineError, setInlineError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const handleStartEdit = () => {
    setStartTimeStr(dateToTimeString(new Date(session.start_time)))
    setEndTimeStr(dateToTimeString(new Date(session.end_time)))
    setDurationMinutes(session.durationMinutes)
    setInlineError(null)
    setIsEditing(true)
  }

  const handleCancelEdit = () => {
    setIsEditing(false)
    setInlineError(null)
  }

  const handleStartTimeChange = (newTimeStr: string) => {
    setStartTimeStr(newTimeStr)
    const baseDate = new Date(session.start_time)
    const newStartDate = updateDateWithTimeString(baseDate, newTimeStr)
    const currentEndDate = updateDateWithTimeString(baseDate, endTimeStr)

    const { durationMinutes: newDur } = recalculateDuration(newStartDate, currentEndDate)
    setDurationMinutes(newDur)

    const validation = validateTimeLogSession({
      id: session.id,
      startTime: newStartDate,
      endTime: currentEndDate,
      otherSessions: allSessions,
    })
    setInlineError(validation.valid ? null : validation.error || null)
  }

  const handleEndTimeChange = (newTimeStr: string) => {
    setEndTimeStr(newTimeStr)
    const baseDate = new Date(session.start_time)
    const currentStartDate = updateDateWithTimeString(baseDate, startTimeStr)
    const newEndDate = updateDateWithTimeString(baseDate, newTimeStr)

    const { durationMinutes: newDur } = recalculateDuration(currentStartDate, newEndDate)
    setDurationMinutes(newDur)

    const validation = validateTimeLogSession({
      id: session.id,
      startTime: currentStartDate,
      endTime: newEndDate,
      otherSessions: allSessions,
    })
    setInlineError(validation.valid ? null : validation.error || null)
  }

  const handleDurationChange = (newMinutes: number) => {
    const dur = Math.max(0, newMinutes)
    setDurationMinutes(dur)
    const baseDate = new Date(session.start_time)
    const currentStartDate = updateDateWithTimeString(baseDate, startTimeStr)
    const newEndDate = calculateEndTimeFromDuration(currentStartDate, dur)
    setEndTimeStr(dateToTimeString(newEndDate))

    const validation = validateTimeLogSession({
      id: session.id,
      startTime: currentStartDate,
      endTime: newEndDate,
      otherSessions: allSessions,
    })
    setInlineError(validation.valid ? null : validation.error || null)
  }

  const handleSave = async () => {
    const baseDate = new Date(session.start_time)
    const finalStart = updateDateWithTimeString(baseDate, startTimeStr)
    const finalEnd = updateDateWithTimeString(baseDate, endTimeStr)

    const validation = validateTimeLogSession({
      id: session.id,
      startTime: finalStart,
      endTime: finalEnd,
      otherSessions: allSessions,
    })

    if (!validation.valid) {
      setInlineError(validation.error || 'Invalid session times.')
      return
    }

    setInlineError(null)
    setIsSaving(true)
    try {
      await onUpdate({
        id: session.id,
        startTime: finalStart.toISOString(),
        endTime: finalEnd.toISOString(),
      })
      setIsEditing(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save session update.'
      setInlineError(msg)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <GlassCardInner
      className="p-4 transition-all duration-200"
      data-testid={`session-log-card-${session.id}`}
    >
      {isEditing ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Edit Session &bull; {activityLabel}
            </span>
            <button
              type="button"
              onClick={handleCancelEdit}
              disabled={isSaving}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded cursor-pointer"
              aria-label="Close edit"
              data-testid={`cancel-session-button-${session.id}`}
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Start Time
              </label>
              <TimePicker
                value={startTimeStr}
                onChange={handleStartTimeChange}
                disabled={isSaving}
                id={`edit-session-start-${session.id}`}
                data-testid={`edit-session-start-${session.id}`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                End Time
              </label>
              <TimePicker
                value={endTimeStr}
                onChange={handleEndTimeChange}
                disabled={isSaving}
                align="right"
                id={`edit-session-end-${session.id}`}
                data-testid={`edit-session-end-${session.id}`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Duration (min)
              </label>
              <Input
                type="number"
                min={1}
                value={durationMinutes}
                onChange={(e) => handleDurationChange(parseInt(e.target.value, 10) || 0)}
                disabled={isSaving}
                className="h-[42px] rounded-xl text-sm tabular-nums"
                data-testid={`edit-session-duration-${session.id}`}
              />
            </div>
          </div>

          {inlineError && (
            <p
              className="text-xs text-red-500 font-medium"
              role="alert"
              data-testid={`session-edit-error-${session.id}`}
            >
              {inlineError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleCancelEdit}
              disabled={isSaving}
              className="px-3 h-8 rounded-lg text-xs font-semibold border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
              data-testid={`cancel-button-${session.id}`}
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isUpdating}
              className="px-3.5 h-8 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: currentAccentColor,
                color: '#ffffff',
              }}
              data-testid={`save-session-button-${session.id}`}
            >
              {isSaving || isUpdating ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Check className="size-3.5" />
              )}
              <span>Save</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                {activityLabel}
              </span>
              <span className="text-[16px] font-semibold tracking-[0.04em] px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400 uppercase">
                {session.activity}
              </span>
            </div>
            <p className="text-[14px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
              {formatTime(session.start_time)} - {formatTime(session.end_time)}
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span
              className="text-[14px] font-semibold px-3 py-1 rounded-xl tabular-nums"
              style={{
                backgroundColor: `${currentAccentColor}1F`,
                color: currentAccentColor,
              }}
            >
              {formatSecondsDetailed(session.durationSeconds)}
            </span>

            <button
              type="button"
              onClick={handleStartEdit}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title="Edit session"
              aria-label="Edit session"
              data-testid={`edit-session-button-${session.id}`}
            >
              <Pencil className="size-4" />
            </button>

            <button
              type="button"
              onClick={() => onDelete(session.id)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
              title="Delete session"
              aria-label="Delete session"
              data-testid={`delete-session-button-${session.id}`}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      )}
    </GlassCardInner>
  )
}

export function FocusView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    running,
    isLoading,
    sessions,
    todayMinutesByActivity,
    totalMinutesToday,
    todaySecondsByActivity,
    startTimer,
    isStarting,
    pauseTimer,
    isPausing,
    resumeTimer,
    isResuming,
    stopTimer,
    isStopping,
    deleteSession,
    updateSession,
    isUpdatingSession,
  } = useFocusTimer()

  const { data: dashboardData } = useDashboardData()

  const activityLabels = useMemo(
    () => getActivityLabels(dashboardData?.settings),
    [dashboardData?.settings]
  )

  const currentActivityLabel = running
    ? activityLabels[running.activity] || ACTIVITIES[running.activity]?.label || running.subject
    : undefined

  // Persistent Android & phone notification synchronization
  useTimerNotificationSync({
    running,
    activityLabel: currentActivityLabel,
  })

  const [startingActivity, setStartingActivity] = useState<string | null>(null)

  // Allocation & Class Hours logic matching Flutter allocation_logic.dart
  const classHours = dashboardData?.classHoursAttended ?? 0
  const rules = useMemo(
    () => dashboardData?.settings?.rules ?? [],
    [dashboardData?.settings?.rules]
  )
  const hasRules = rules.length > 0

  const allocation = useMemo(() => {
    return allocationFor(classHours, rules)
  }, [classHours, rules])

  const totalHoursStudied = totalMinutesToday / 60

  const handleStart = async (activity: 'ca' | 'aw' | 'rev') => {
    // Prompt for notification permission on first timer start without blocking
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      try {
        await requestTimerNotificationPermission()
      } catch {
        // Never block timer on notification permission
      }
    }

    setStartingActivity(activity)
    try {
      await startTimer({ activity })
    } catch (err) {
      showError(err, 'Start focus timer')
    } finally {
      setStartingActivity(null)
    }
  }

  const handlePause = async () => {
    try {
      await pauseTimer()
    } catch (err) {
      showError(err, 'Pause focus timer')
    }
  }

  const handleResume = async () => {
    try {
      await resumeTimer()
    } catch (err) {
      showError(err, 'Resume focus timer')
    }
  }

  const handleStop = async () => {
    try {
      await stopTimer()
    } catch (err) {
      showError(err, 'Stop focus timer')
    }
  }

  // Handle URL action parameters (?timer=pause, ?timer=stop, ?timer=resume) from notifications
  const searchParams = useSearchParams()
  const timerQueryAction = searchParams.get('timer')
  const handledActionRef = useRef<string | null>(null)

  useEffect(() => {
    if (!timerQueryAction || isLoading) return

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.delete('timer')
      window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''))
    }

    if (handledActionRef.current === timerQueryAction) return
    handledActionRef.current = timerQueryAction

    if (timerQueryAction === 'pause' && running && !running.isPaused) {
      handlePause()
    } else if (timerQueryAction === 'stop' && running) {
      handleStop()
    } else if (timerQueryAction === 'resume' && running && running.isPaused) {
      handleResume()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerQueryAction, running, isLoading])

  const handleDeleteSession = async (id: string) => {
    try {
      await deleteSession({ id })
    } catch (err) {
      showError(err, 'Delete focus session')
    }
  }

  return (
    <AppLayout contentClassName="max-w-[1200px] mx-auto px-6 lg:px-8 pt-3 sm:pt-4 pb-8 sm:pb-12">
      <div className="animate-in fade-in duration-300">
        {/* Header Block */}
        <div className="mb-[16px]">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
            Focus Timer
          </h1>
        </div>

        {/* 1. RUNNING TIMER HERO CARD (WHEN ACTIVE) */}
        {running ? (
          <div className="mb-[24px]">
            <GlassCard
              className={cn(
                'p-[24px] sm:p-10 text-center relative overflow-hidden shadow-2xl transition-all',
                running.isPaused
                  ? 'border-amber-500/40 shadow-amber-500/5'
                  : 'border-emerald-500/30 shadow-emerald-500/5'
              )}
            >
              <div
                className="absolute -top-24 -left-24 size-72 rounded-full opacity-20 blur-3xl pointer-events-none"
                style={{ backgroundColor: running.isPaused ? '#f59e0b' : currentAccentColor }}
              />

              <div className="relative z-10 flex flex-col items-center max-w-lg mx-auto space-y-6">
                {running.isPaused ? (
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-semibold tracking-[0.08em] uppercase">
                    <span className="size-2 rounded-full bg-amber-500" />
                    <span>SESSION PAUSED</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold tracking-[0.08em] uppercase">
                    <span className="size-2 rounded-full bg-emerald-500 animate-ping" />
                    <span>ACTIVE FOCUS SESSION</span>
                  </div>
                )}

                <div className="space-y-1">
                  <h2 className="text-xl sm:text-[22px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
                    {activityLabels[running.activity] ||
                      ACTIVITIES[running.activity]?.fullLabel ||
                      running.subject}
                  </h2>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2 tabular-nums">
                    <Clock className="size-3.5" />
                    <span>
                      {running.isPaused && running.pausedAt
                        ? `Paused at ${running.pausedAt.toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : `Started at ${running.start.toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`}
                    </span>
                  </p>
                </div>

                <div className="text-5xl sm:text-7xl font-bold tracking-tight text-slate-900 dark:text-white py-2 tabular-nums">
                  <ActiveTimerClock
                    key={`${running.start.toISOString()}-${Boolean(running.isPaused)}-${running.pausedAt?.toISOString() || ''}`}
                    startTime={running.start}
                    isPaused={running.isPaused}
                    pausedAt={running.pausedAt}
                  />
                </div>

                <div className="flex items-center justify-center gap-3 flex-wrap">
                  {running.isPaused ? (
                    <button
                      type="button"
                      onClick={handleResume}
                      disabled={isResuming || isStopping}
                      className="h-[48px] px-7 sm:px-8 rounded-full inline-flex items-center justify-center gap-2.5 text-[16px] font-semibold text-white shadow-lg transition-all hover:opacity-95 active:scale-95 cursor-pointer disabled:opacity-50"
                      style={{ backgroundColor: currentAccentColor }}
                      data-testid="resume-timer-button"
                      title="Resume session"
                    >
                      {isResuming ? (
                        <Loader2 className="size-5 animate-spin" />
                      ) : (
                        <Play className="size-5 fill-current" />
                      )}
                      <span>Resume</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handlePause}
                      disabled={isPausing || isStopping}
                      className="h-[48px] px-7 sm:px-8 rounded-full inline-flex items-center justify-center gap-2.5 text-[16px] font-semibold bg-amber-500 hover:bg-amber-600 text-white shadow-lg shadow-amber-500/25 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                      data-testid="pause-timer-button"
                      title="Pause session"
                    >
                      {isPausing ? (
                        <Loader2 className="size-5 animate-spin" />
                      ) : (
                        <Pause className="size-5 fill-current" />
                      )}
                      <span>Pause</span>
                    </button>
                  )}

                  <button
                    id="tour-focus-timer"
                    type="button"
                    onClick={handleStop}
                    disabled={isStopping || isPausing || isResuming}
                    className="h-[48px] px-7 sm:px-8 rounded-full inline-flex items-center justify-center gap-3 text-[16px] font-semibold bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                    data-testid="stop-timer-button"
                  >
                    {isStopping ? (
                      <Loader2 className="size-5 animate-spin" />
                    ) : (
                      <Square className="size-5 fill-current" />
                    )}
                    <span>End &amp; Log Session</span>
                  </button>
                </div>
              </div>
            </GlassCard>
          </div>
        ) : (
          /* 2. ACTIVITY LAUNCH CARDS (WHEN IDLE) */
          <div className="mb-[24px]">
            {/* Header / Summary Line above cards */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-[12px]">
              <h2 className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Select Focus Activity
              </h2>

              {hasRules ? (
                <p className="text-[13px] sm:text-[14px] font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                  Class hours today: <strong className="text-slate-900 dark:text-white font-semibold">{formatHoursDec(classHours)}h</strong>. Daily target: <strong className="text-slate-900 dark:text-white font-semibold">{formatHoursDec(allocation.total)}h</strong>. Studied so far: <strong className="text-slate-900 dark:text-white font-semibold">{formatHoursDec(totalHoursStudied)}h</strong>.
                </p>
              ) : (
                <p className="text-[13px] sm:text-[14px] font-medium text-amber-600 dark:text-amber-400">
                  No time rules set. Add them in Settings.
                </p>
              )}
            </div>

            <div id="tour-focus-activity" className="grid grid-cols-1 md:grid-cols-3 gap-[12px] md:gap-[16px] lg:gap-[20px]">
              {/* Current Affairs Card */}
              <ActivityCard
                buttonId="tour-focus-timer"
                activity="ca"
                title={activityLabels.ca}
                icon={<BookOpen className="size-5" />}
                loggedMinutes={todayMinutesByActivity.ca}
                loggedSeconds={todaySecondsByActivity.ca}
                targetHours={allocation.ca}
                onStart={handleStart}
                isStarting={isStarting}
                startingActivity={startingActivity}
                currentAccentColor={currentAccentColor}
                currentAccentForeground={currentAccentForeground}
              />

              {/* Answer Writing Card */}
              <ActivityCard
                activity="aw"
                title={activityLabels.aw}
                icon={<PenTool className="size-5" />}
                loggedMinutes={todayMinutesByActivity.aw}
                loggedSeconds={todaySecondsByActivity.aw}
                targetHours={allocation.aw}
                onStart={handleStart}
                isStarting={isStarting}
                startingActivity={startingActivity}
                currentAccentColor={currentAccentColor}
                currentAccentForeground={currentAccentForeground}
              />

              {/* Revision Card */}
              <ActivityCard
                activity="rev"
                title={activityLabels.rev}
                icon={<RotateCcw className="size-5" />}
                loggedMinutes={todayMinutesByActivity.rev}
                loggedSeconds={todaySecondsByActivity.rev}
                targetHours={allocation.rev}
                onStart={handleStart}
                isStarting={isStarting}
                startingActivity={startingActivity}
                currentAccentColor={currentAccentColor}
                currentAccentForeground={currentAccentForeground}
              />
            </div>
          </div>
        )}

        {/* 3. TODAY'S LOGGED FOCUS SESSIONS PANEL */}
        <GlassCard id="tour-focus-sessions" className="p-[24px] sm:p-8">
          <div className="flex items-center justify-between pb-4 mb-[16px] border-b border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <Clock className="size-5" style={{ color: currentAccentColor }} />
              <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                Today&apos;s Focus Sessions
              </h3>
            </div>
            <span className="text-[13px] font-medium text-slate-500 tabular-nums">
              {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                <Timer className="size-6" />
              </div>
              <p className="text-[15px] font-semibold text-slate-700 dark:text-slate-300">
                Nothing here yet
              </p>
              <p className="text-[14px] text-slate-400 max-w-sm mx-auto">
                Select an activity above to launch your timer and build your daily study momentum!
              </p>
            </div>
          ) : (
            <ShowAllList
              items={sessions}
              initialLimit={5}
              listClassName="space-y-[12px]"
              keyExtractor={(s) => s.id}
              renderItem={(s) => (
                <SessionLogItem
                  key={s.id}
                  session={s}
                  allSessions={sessions}
                  currentAccentColor={currentAccentColor}
                  activityLabel={
                    activityLabels[s.activity] || ACTIVITIES[s.activity]?.label || s.subject
                  }
                  onDelete={handleDeleteSession}
                  onUpdate={updateSession}
                  isUpdating={isUpdatingSession}
                />
              )}
            />
          )}
        </GlassCard>
      </div>
    </AppLayout>
  )
}
