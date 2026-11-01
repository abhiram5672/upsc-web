'use client'

import React from 'react'
import Link from 'next/link'
import {
  Calendar,
  Clock,
  RotateCcw,
  GraduationCap,
  AlertCircle,
  RefreshCw,
  BookOpen,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Flame,
  Award,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { ThemeSwitcher } from '@/components/theme-switcher'
import { useAppTheme } from '@/context/theme-context'
import { useDashboardData } from '@/hooks/use-dashboard-data'
import { usePtsDashboard } from '@/hooks/use-pts-data'
import { daysOverdue } from '@/lib/revisions'

function TodayContent() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { data, isLoading, isError, error, refetch, isFetching } =
    useDashboardData()
  const { data: ptsDashboard } = usePtsDashboard()

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
        {/* ========================================================= */}
        {/* Page Header                                               */}
        {/* ========================================================= */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xs font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Today in Asia/Kolkata
              </span>
              <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: `${currentAccentColor}1F`,
                  color: currentAccentColor,
                }}
              >
                {data?.todayDateStr || 'Loading...'}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Today&apos;s Schedule
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Civil Services Daily Target &amp; Spaced Repetition Tracker
            </p>
          </div>

          {/* Quick Refresh Button */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isLoading || isFetching}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`}
              />
              <span>{isFetching ? 'Syncing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* Loading Placeholder State                                 */}
        {/* ========================================================= */}
        {isLoading && (
          <div className="space-y-6 animate-pulse">
            <GlassCard className="p-8">
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/4 mb-4" />
              <div className="h-12 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-6" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="h-24 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                <div className="h-24 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                <div className="h-24 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
              </div>
            </GlassCard>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <GlassCard className="p-6">
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-4" />
                <div className="space-y-3">
                  <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded-xl" />
                  <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded-xl" />
                </div>
              </GlassCard>

              <GlassCard className="p-6">
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-4" />
                <div className="space-y-3">
                  <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded-xl" />
                  <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded-xl" />
                </div>
              </GlassCard>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* Error Message with Retry Button                           */}
        {/* ========================================================= */}
        {isError && (
          <GlassCard className="p-6 border-red-500/30 bg-red-50/40 dark:bg-red-950/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="size-10 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertCircle className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-red-900 dark:text-red-200">
                    Unable to load dashboard data
                  </h3>
                  <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">
                    {error?.message || 'Error communicating with Supabase database.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => refetch()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors shadow-sm cursor-pointer"
              >
                <RefreshCw className="size-3.5" />
                <span>Retry</span>
              </button>
            </div>
          </GlassCard>
        )}

        {/* ========================================================= */}
        {/* Main Dashboard Content (When Data Loaded)                 */}
        {/* ========================================================= */}
        {data && !isLoading && (
          <div className="space-y-6 sm:space-y-8">
            {/* ------------------------------------------------------- */}
            {/* CARD 1: TODAY'S ALLOCATION                              */}
            {/* ------------------------------------------------------- */}
            <GlassCard className="p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-black/5 dark:border-white/10">
                <div className="flex items-center gap-2.5">
                  <div
                    className="size-8 rounded-xl flex items-center justify-center shadow-sm"
                    style={{
                      backgroundColor: currentAccentColor,
                      color: currentAccentForeground,
                    }}
                  >
                    <Clock className="size-4" />
                  </div>
                  <div>
                    <h2 className="text-xs font-extrabold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                      Today&apos;s Allocation
                    </h2>
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                      Target:{' '}
                      <span style={{ color: currentAccentColor }}>
                        {data.allocation.total.toFixed(1)} h
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    TARGET FORMULA
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Attended Class: {data.classHoursAttended.toFixed(1)} h
                  </div>
                </div>
              </div>

              {/* Big Studied Stats & Breakdown */}
              <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
                <div className="space-y-1">
                  <div className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white">
                    {data.hoursStudiedToday.toFixed(1)}{' '}
                    <span className="text-xl font-bold text-slate-400">h</span>
                  </div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Studied so far today
                  </p>
                </div>

                {/* Breakdown Pills: CA, AW, Rev */}
                <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {/* Current Affairs */}
                  <GlassCardInner className="p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        Current Affairs
                      </span>
                      <span className="font-extrabold" style={{ color: currentAccentColor }}>
                        {data.allocation.ca.toFixed(1)} h
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            data.allocation.ca > 0
                              ? (data.hoursCaStudied / data.allocation.ca) * 100
                              : 0
                          )}%`,
                          backgroundColor: currentAccentColor,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Logged</span>
                      <span className="font-semibold">
                        {data.hoursCaStudied.toFixed(1)} h
                      </span>
                    </div>
                  </GlassCardInner>

                  {/* Answer Writing */}
                  <GlassCardInner className="p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        Answer Writing
                      </span>
                      <span className="font-extrabold" style={{ color: currentAccentColor }}>
                        {data.allocation.aw.toFixed(1)} h
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            data.allocation.aw > 0
                              ? (data.hoursAwStudied / data.allocation.aw) * 100
                              : 0
                          )}%`,
                          backgroundColor: currentAccentColor,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Logged</span>
                      <span className="font-semibold">
                        {data.hoursAwStudied.toFixed(1)} h
                      </span>
                    </div>
                  </GlassCardInner>

                  {/* Revision */}
                  <GlassCardInner className="p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        Revision
                      </span>
                      <span className="font-extrabold" style={{ color: currentAccentColor }}>
                        {data.allocation.rev.toFixed(1)} h
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            data.allocation.rev > 0
                              ? (data.hoursRevStudied / data.allocation.rev) * 100
                              : 0
                          )}%`,
                          backgroundColor: currentAccentColor,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Logged</span>
                      <span className="font-semibold">
                        {data.hoursRevStudied.toFixed(1)} h
                      </span>
                    </div>
                  </GlassCardInner>
                </div>
              </div>
            </GlassCard>

            {/* ------------------------------------------------------- */}
            {/* TWO COLUMNS: Classes Today & Revisions Due              */}
            {/* ------------------------------------------------------- */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* ----------------------------------------------------- */}
              {/* CARD 2: CLASSES TODAY                                 */}
              {/* ----------------------------------------------------- */}
              <GlassCard className="p-6 flex flex-col">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <GraduationCap
                      className="size-5"
                      style={{ color: currentAccentColor }}
                    />
                    <h3 className="font-extrabold text-sm tracking-wider uppercase text-slate-700 dark:text-slate-300">
                      Classes Today
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {data.todayClasses.length}{' '}
                    {data.todayClasses.length === 1 ? 'class' : 'classes'}
                  </span>
                </div>

                {data.todayClasses.length === 0 ? (
                  <div className="py-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
                    <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400">
                      <GraduationCap className="size-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                      No classes today.
                    </p>
                    <p className="text-xs text-slate-400 max-w-xs">
                      All your class hours are free for self-study and revisions.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 flex-1 overflow-y-auto">
                    {data.todayClasses.map((c) => {
                      const isAttended = c.status === 'Attended'
                      const isPending = c.status === 'Pending'
                      const isMissed = c.status === 'Missed'

                      return (
                        <GlassCardInner
                          key={c.id}
                          className="p-4 flex items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {c.subject}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {c.start_time} to {c.end_time}
                              {c.teacher ? ` · ${c.teacher}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-semibold text-slate-500">
                              {c.hours.toFixed(1)} h
                            </span>
                            <span
                              className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
                                isAttended
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : isPending
                                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                  : isMissed
                                  ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                  : 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {c.status}
                            </span>
                          </div>
                        </GlassCardInner>
                      )
                    })}
                  </div>
                )}
              </GlassCard>

              {/* ----------------------------------------------------- */}
              {/* CARD 3: REVISIONS DUE                                 */}
              {/* ----------------------------------------------------- */}
              <GlassCard className="p-6 flex flex-col">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <RotateCcw
                      className="size-5"
                      style={{ color: currentAccentColor }}
                    />
                    <h3 className="font-extrabold text-sm tracking-wider uppercase text-slate-700 dark:text-slate-300">
                      Revisions Due
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {data.revisionsDue.length}{' '}
                    {data.revisionsDue.length === 1 ? 'topic' : 'topics'}
                  </span>
                </div>

                {data.revisionsDue.length === 0 ? (
                  <div className="py-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
                    <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400">
                      <RotateCcw className="size-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                      Nothing due today.
                    </p>
                    <p className="text-xs text-slate-400 max-w-xs">
                      Great job staying on top of your spaced repetition schedules!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 flex-1 overflow-y-auto">
                    {data.revisionsDue.map((t) => {
                      const overdue = daysOverdue(t)
                      const isOverdue = overdue > 0

                      return (
                        <GlassCardInner
                          key={t.id}
                          className="p-4 flex items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {t.topic}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {t.paper} · {t.subject} · Revision {t.stage + 1}
                            </p>
                          </div>

                          <div className="shrink-0">
                            <span
                              className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
                                isOverdue
                                  ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {isOverdue ? `${overdue}d overdue` : 'Today'}
                            </span>
                          </div>
                        </GlassCardInner>
                      )
                    })}
                  </div>
                )}
              </GlassCard>
            </div>

            {/* ------------------------------------------------------- */}
            {/* CARD 3: PRELIMS TEST SERIES (PTS) CARD                  */}
            {/* ------------------------------------------------------- */}
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-black/5 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Award
                    className="size-5"
                    style={{ color: currentAccentColor }}
                  />
                  <h3 className="font-extrabold text-sm tracking-wider uppercase text-slate-700 dark:text-slate-300">
                    Prelims Test Series (PTS)
                  </h3>
                </div>
                <Link
                  href="/pts"
                  className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                >
                  <span>View All</span>
                  <ChevronRight className="size-3.5" />
                </Link>
              </div>

              {ptsDashboard?.nextTestNo ? (
                <Link
                  href="/pts"
                  className="block p-4 rounded-2xl bg-white/60 dark:bg-white/5 border border-black/5 dark:border-white/10 hover:border-blue-400/50 transition-all group"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
                        <Award className="size-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {ptsDashboard.nextTestNo} · {ptsDashboard.nextTestTitle}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Next test in {ptsDashboard.daysToNextTest ?? 0} days{' '}
                          {ptsDashboard.dueTodayCount > 0 &&
                            `(${ptsDashboard.dueTodayCount} revisions due today)`}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="size-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              ) : (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No upcoming tests scheduled.{' '}
                  <Link href="/pts" className="text-blue-500 font-semibold hover:underline">
                    Create a test
                  </Link>{' '}
                  to start tracking test syllabus and spaced revisions.
                </div>
              )}
            </GlassCard>

            {/* ------------------------------------------------------- */}
            {/* THEME & APPEARANCE CONTROLS                             */}
            {/* ------------------------------------------------------- */}
            <GlassCard className="p-6 sm:p-8">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles
                  className="size-5"
                  style={{ color: currentAccentColor }}
                />
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  Appearance &amp; Palette
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
                System, Light, and Dark modes with the 5 UPSC Flutter accent
                palettes.
              </p>
              <ThemeSwitcher />
            </GlassCard>
          </div>
        )}
      </div>
    </AppLayout>
  )
}

export default function TodayPage() {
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
      <TodayContent />
    </React.Suspense>
  )
}
