'use client'

import React, { useState } from 'react'
import {
  Timer,
  Play,
  Square,
  Clock,
  Flame,
  CheckCircle2,
  Trash2,
  Sparkles,
  BookOpen,
  PenTool,
  RotateCcw,
  Loader2,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { useFocusTimer, ACTIVITIES } from '@/hooks/use-focus-timer'

function formatSeconds(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60

  const hh = String(h).padStart(2, '0')
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')

  return `${hh}:${mm}:${ss}`
}

function formatMinutes(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function formatTime(isoString: string): string {
  try {
    const d = new Date(isoString)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return isoString
  }
}

function FocusContent() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    running,
    elapsedSeconds,
    isLoading,
    sessions,
    todayMinutesByActivity,
    totalMinutesToday,
    startTimer,
    isStarting,
    stopTimer,
    isStopping,
    deleteSession,
  } = useFocusTimer()

  const [startingActivity, setStartingActivity] = useState<string | null>(null)

  const handleStart = async (activity: 'ca' | 'aw' | 'rev') => {
    setStartingActivity(activity)
    try {
      await startTimer({ activity })
    } finally {
      setStartingActivity(null)
    }
  }

  const handleStop = async () => {
    await stopTimer()
  }

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xs font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Deep Work &amp; Pomodoro Engine
              </span>
              <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: `${currentAccentColor}1F`,
                  color: currentAccentColor,
                }}
              >
                {formatMinutes(totalMinutesToday)} Logged Today
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Focus Timer
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Zero-distraction study sessions synced across devices
            </p>
          </div>
        </div>

        {/* ========================================================= */}
        {/* 1. RUNNING TIMER HERO CARD (WHEN ACTIVE)                 */}
        {/* ========================================================= */}
        {running ? (
          <GlassCard className="p-8 sm:p-12 text-center relative overflow-hidden border-emerald-500/30 shadow-2xl">
            {/* Ambient Pulse Glow */}
            <div
              className="absolute -top-24 -left-24 size-72 rounded-full opacity-20 blur-3xl pointer-events-none"
              style={{ backgroundColor: currentAccentColor }}
            />

            <div className="relative z-10 flex flex-col items-center max-w-lg mx-auto space-y-6">
              {/* Live Status Tag */}
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-extrabold tracking-wider uppercase">
                <span className="size-2 rounded-full bg-emerald-500 animate-ping" />
                <span>ACTIVE FOCUS SESSION</span>
              </div>

              {/* Activity Label */}
              <div className="space-y-1">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  {ACTIVITIES[running.activity]?.fullLabel || running.subject}
                </h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                  <Clock className="size-3.5" />
                  <span>Started at {running.start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </p>
              </div>

              {/* Big Digital Clock Display */}
              <div className="font-mono text-5xl sm:text-7xl font-black tracking-tight text-slate-900 dark:text-white py-2">
                {formatSeconds(elapsedSeconds)}
              </div>

              {/* Stop Session Button */}
              <button
                type="button"
                onClick={handleStop}
                disabled={isStopping}
                className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-2xl text-base font-extrabold bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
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
        ) : (
          /* ========================================================= */
          /* 2. ACTIVITY LAUNCH CARDS (WHEN IDLE)                     */
          /* ========================================================= */
          <div className="space-y-4">
            <h2 className="text-xs font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
              Select Focus Activity
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              {/* Current Affairs Card */}
              <GlassCard className="p-6 flex flex-col justify-between hover:border-black/20 dark:hover:border-white/20 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className="size-10 rounded-2xl flex items-center justify-center shadow-xs"
                      style={{
                        backgroundColor: `${currentAccentColor}1F`,
                        color: currentAccentColor,
                      }}
                    >
                      <BookOpen className="size-5" />
                    </div>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Today: {formatMinutes(todayMinutesByActivity.ca)}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Current Affairs
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {ACTIVITIES.ca.desc}
                    </p>
                  </div>
                </div>

                <div className="pt-6">
                  <button
                    type="button"
                    onClick={() => handleStart('ca')}
                    disabled={isStarting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-bold shadow-sm transition-all hover:opacity-90 active:scale-95 cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: currentAccentColor,
                      color: currentAccentForeground,
                    }}
                  >
                    {startingActivity === 'ca' ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Play className="size-4 fill-current" />
                    )}
                    <span>Start Session</span>
                  </button>
                </div>
              </GlassCard>

              {/* Answer Writing Card */}
              <GlassCard className="p-6 flex flex-col justify-between hover:border-black/20 dark:hover:border-white/20 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className="size-10 rounded-2xl flex items-center justify-center shadow-xs"
                      style={{
                        backgroundColor: `${currentAccentColor}1F`,
                        color: currentAccentColor,
                      }}
                    >
                      <PenTool className="size-5" />
                    </div>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Today: {formatMinutes(todayMinutesByActivity.aw)}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Answer Writing
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {ACTIVITIES.aw.desc}
                    </p>
                  </div>
                </div>

                <div className="pt-6">
                  <button
                    type="button"
                    onClick={() => handleStart('aw')}
                    disabled={isStarting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-bold shadow-sm transition-all hover:opacity-90 active:scale-95 cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: currentAccentColor,
                      color: currentAccentForeground,
                    }}
                  >
                    {startingActivity === 'aw' ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Play className="size-4 fill-current" />
                    )}
                    <span>Start Session</span>
                  </button>
                </div>
              </GlassCard>

              {/* Revision Card */}
              <GlassCard className="p-6 flex flex-col justify-between hover:border-black/20 dark:hover:border-white/20 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className="size-10 rounded-2xl flex items-center justify-center shadow-xs"
                      style={{
                        backgroundColor: `${currentAccentColor}1F`,
                        color: currentAccentColor,
                      }}
                    >
                      <RotateCcw className="size-5" />
                    </div>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      Today: {formatMinutes(todayMinutesByActivity.rev)}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Revision
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {ACTIVITIES.rev.desc}
                    </p>
                  </div>
                </div>

                <div className="pt-6">
                  <button
                    type="button"
                    onClick={() => handleStart('rev')}
                    disabled={isStarting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-bold shadow-sm transition-all hover:opacity-90 active:scale-95 cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: currentAccentColor,
                      color: currentAccentForeground,
                    }}
                  >
                    {startingActivity === 'rev' ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Play className="size-4 fill-current" />
                    )}
                    <span>Start Session</span>
                  </button>
                </div>
              </GlassCard>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. TODAY'S LOGGED FOCUS SESSIONS                          */}
        {/* ========================================================= */}
        <GlassCard className="p-6 sm:p-8">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Clock className="size-5" style={{ color: currentAccentColor }} />
              <h3 className="font-extrabold text-sm tracking-wider uppercase text-slate-700 dark:text-slate-300">
                Today&apos;s Focus Sessions
              </h3>
            </div>
            <span className="text-xs font-bold text-slate-500">
              {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                <Timer className="size-6" />
              </div>
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                No focus sessions logged today yet.
              </p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Select an activity above to launch your timer and build your daily study momentum!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sessions.map((s) => (
                <GlassCardInner
                  key={s.id}
                  className="p-4 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {ACTIVITIES[s.activity]?.label || s.subject}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400 uppercase">
                        {s.activity}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatTime(s.start_time)} - {formatTime(s.end_time)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className="text-xs font-black px-2.5 py-1 rounded-xl"
                      style={{
                        backgroundColor: `${currentAccentColor}1F`,
                        color: currentAccentColor,
                      }}
                    >
                      {formatMinutes(s.durationMinutes)}
                    </span>

                    <button
                      type="button"
                      onClick={() => deleteSession({ id: s.id })}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                      title="Delete session"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </GlassCardInner>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </AppLayout>
  )
}

export default function FocusPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#E6ECF5] dark:bg-[#0B1220] flex items-center justify-center p-6">
          <div className="w-full max-w-5xl space-y-4 animate-pulse">
            <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
            <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-3xl" />
          </div>
        </div>
      }
    >
      <FocusContent />
    </React.Suspense>
  )
}
