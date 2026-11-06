'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  Timer,
  Play,
  Square,
  Clock,
  Trash2,
  BookOpen,
  PenTool,
  RotateCcw,
  Loader2,
  Check,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { useFocusTimer, ACTIVITIES } from '@/hooks/use-focus-timer'
import { useDashboardData } from '@/hooks/use-dashboard-data'
import { allocationFor } from '@/lib/allocation'
import { showError } from '@/components/shared/error-message'
import { ShowAllList } from '@/components/shared/show-all-list'

function formatSeconds(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60

  const hh = String(h).padStart(2, '0')
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')

  return `${hh}:${mm}:${ss}`
}

function ActiveTimerClock({ startTime }: { startTime: Date }) {
  const [elapsed, setElapsed] = useState(() =>
    Math.max(0, Math.floor((Date.now() - startTime.getTime()) / 1000))
  )

  useEffect(() => {
    setElapsed(Math.max(0, Math.floor((Date.now() - startTime.getTime()) / 1000)))

    const timer = setInterval(() => {
      setElapsed(Math.max(0, Math.floor((Date.now() - startTime.getTime()) / 1000)))
    }, 1000)

    return () => clearInterval(timer)
  }, [startTime])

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

function formatMinutes(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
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
  activity: 'ca' | 'aw' | 'rev'
  title: string
  desc: string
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
  activity,
  title,
  desc,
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
        <h3 className="text-[20px] font-semibold text-slate-900 dark:text-white leading-snug mb-[8px]">
          {title}
        </h3>

        {/* Description */}
        <p className="text-[15px] font-normal text-slate-600 dark:text-slate-400 leading-relaxed mb-[16px]">
          {desc}
        </p>
      </div>

      {/* Button */}
      <div className="mt-auto">
        <button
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

export function FocusView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    running,
    sessions,
    todayMinutesByActivity,
    totalMinutesToday,
    todaySecondsByActivity,
    totalSecondsToday,
    startTimer,
    isStarting,
    stopTimer,
    isStopping,
    deleteSession,
  } = useFocusTimer()

  const { data: dashboardData } = useDashboardData()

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
    setStartingActivity(activity)
    try {
      await startTimer({ activity })
    } catch (err) {
      showError(err, 'Start focus timer')
    } finally {
      setStartingActivity(null)
    }
  }

  const handleStop = async () => {
    try {
      await stopTimer()
    } catch (err) {
      showError(err, 'Stop focus timer')
    }
  }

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
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
              Deep Work &amp; Pomodoro Engine
            </span>
            <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span
              className="text-[13px] font-medium px-2.5 py-0.5 rounded-full tabular-nums"
              style={{
                backgroundColor: `${currentAccentColor}1F`,
                color: currentAccentColor,
              }}
            >
              {formatSecondsDetailed(totalSecondsToday)} Logged Today
            </span>
          </div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
            Focus Timer
          </h1>
          <p className="text-[16px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
            Zero-distraction study sessions synced across devices
          </p>
        </div>

        {/* 1. RUNNING TIMER HERO CARD (WHEN ACTIVE) */}
        {running ? (
          <div className="mb-[24px]">
            <GlassCard className="p-[24px] sm:p-10 text-center relative overflow-hidden border-emerald-500/30 shadow-2xl">
              <div
                className="absolute -top-24 -left-24 size-72 rounded-full opacity-20 blur-3xl pointer-events-none"
                style={{ backgroundColor: currentAccentColor }}
              />

              <div className="relative z-10 flex flex-col items-center max-w-lg mx-auto space-y-6">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold tracking-[0.08em] uppercase">
                  <span className="size-2 rounded-full bg-emerald-500 animate-ping" />
                  <span>ACTIVE FOCUS SESSION</span>
                </div>

                <div className="space-y-1">
                  <h2 className="text-xl sm:text-[22px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
                    {ACTIVITIES[running.activity]?.fullLabel || running.subject}
                  </h2>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2 tabular-nums">
                    <Clock className="size-3.5" />
                    <span>
                      Started at{' '}
                      {running.start.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </p>
                </div>

                <div className="text-5xl sm:text-7xl font-bold tracking-tight text-slate-900 dark:text-white py-2 tabular-nums">
                  <ActiveTimerClock startTime={running.start} />
                </div>

                <button
                  type="button"
                  onClick={handleStop}
                  disabled={isStopping}
                  className="h-[48px] px-8 rounded-full inline-flex items-center justify-center gap-3 text-[16px] font-semibold bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {isStopping ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <Square className="size-5 fill-current" />
                  )}
                  <span>End &amp; Log Session</span>
                </button>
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-[12px] md:gap-[16px] lg:gap-[20px]">
              {/* Current Affairs Card */}
              <ActivityCard
                activity="ca"
                title="Current Affairs"
                desc={ACTIVITIES.ca.desc}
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
                title="Answer Writing"
                desc={ACTIVITIES.aw.desc}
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
                title="Revision"
                desc={ACTIVITIES.rev.desc}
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
        <GlassCard className="p-[24px] sm:p-8">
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
                <GlassCardInner
                  key={s.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                        {ACTIVITIES[s.activity]?.label || s.subject}
                      </span>
                      <span className="text-[16px] font-semibold tracking-[0.04em] px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400 uppercase">
                        {s.activity}
                      </span>
                    </div>
                    <p className="text-[14px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatTime(s.start_time)} - {formatTime(s.end_time)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className="text-[14px] font-semibold px-3 py-1 rounded-xl tabular-nums"
                      style={{
                        backgroundColor: `${currentAccentColor}1F`,
                        color: currentAccentColor,
                      }}
                    >
                      {formatSecondsDetailed(s.durationSeconds)}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDeleteSession(s.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                      title="Delete session"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </GlassCardInner>
              )}
            />
          )}
        </GlassCard>
      </div>
    </AppLayout>
  )
}
