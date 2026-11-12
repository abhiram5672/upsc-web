'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Clock,
  ArrowRight,
  RotateCcw,
  GraduationCap,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  Award,
  Undo2,
  MapPin,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { useDashboardData } from '@/hooks/use-dashboard-data'
import { usePtsDashboard, usePtsRevisionsDue, usePtsMutations } from '@/hooks/use-pts-data'
import { useRevisionsData } from '@/hooks/use-revisions-data'
import { useClassesData, type ClassStatus } from '@/hooks/use-classes-data'
import { CustomSelect, type SelectOption } from '@/components/ui/custom-select'
import { daysOverdue, type TopicItem } from '@/lib/revisions'
import { getActivityLabels, getStudySections } from '@/lib/settings'
import { cn } from '@/lib/utils'
import { formatKolkataDateLong } from '@/lib/kolkata-date'
import { translateError } from '@/lib/errors/translate-error'
import { ErrorMessage, showError } from '@/components/shared/error-message'
import { TodoCard } from '@/components/features/todos/todo-card'
import { ShowAllList } from '@/components/shared/show-all-list'
import {
  RevisionActionButton,
  getUtcTodayString,
  toUtcDatePart,
} from '@/components/features/revise/revision-action-button'

const STATUS_OPTIONS: ClassStatus[] = [
  'Pending',
  'Attended',
  'Missed',
  'Watch again',
  'Cancelled',
]

const STATUS_SELECT_OPTIONS: SelectOption[] = STATUS_OPTIONS.map((opt) => ({
  value: opt,
  label: opt,
}))

export function TodayView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { data, isLoading, isError, error, refetch, isFetching } =
    useDashboardData()
  const activityLabels = getActivityLabels(data?.settings)
  const sections = getStudySections(data?.settings)
  const [showAllSections, setShowAllSections] = useState(false)
  const formattedToday = formatKolkataDateLong(data?.todayDateStr)
  const { setStatus } = useClassesData()
  const { data: ptsDashboard } = usePtsDashboard()
  const { completeRevision, undoRevision } = useRevisionsData()
  const { data: ptsRevisions = [] } = usePtsRevisionsDue()
  const { completeRevision: completePtsRevision } = usePtsMutations()

  const [activeActionId, setActiveActionId] = useState<string | null>(null)
  const [locallyLoggedIds, setLocallyLoggedIds] = useState<Set<string>>(new Set())

  const getEffectiveLog = (id: string, log: string[] = []) => {
    if (locallyLoggedIds.has(id)) {
      const todayUtc = getUtcTodayString()
      if (log.length === 0 || toUtcDatePart(log[log.length - 1]) !== todayUtc) {
        return [...log, todayUtc]
      }
    }
    return log
  }

  const handleCompleteSyllabus = async (t: TopicItem) => {
    setActiveActionId(t.id)
    try {
      await completeRevision({ topicId: t.topicId || t.id, subtopicId: t.subtopicId })
      setLocallyLoggedIds((prev) => new Set(prev).add(t.id))
    } catch (err) {
      showError(err, 'complete revision')
    } finally {
      setActiveActionId(null)
    }
  }

  const handleUndoSyllabus = async (t: TopicItem) => {
    setActiveActionId(t.id)
    try {
      await undoRevision({ topicId: t.topicId || t.id, subtopicId: t.subtopicId })
      setLocallyLoggedIds((prev) => {
        const next = new Set(prev)
        next.delete(t.id)
        return next
      })
    } catch (err) {
      showError(err, 'undo revision')
    } finally {
      setActiveActionId(null)
    }
  }

  const handleCompletePts = async (item: (typeof ptsRevisions)[number]) => {
    setActiveActionId(item.topicId)
    try {
      await completePtsRevision(item.topicId)
      setLocallyLoggedIds((prev) => new Set(prev).add(item.topicId))
    } catch (err) {
      showError(err, 'complete exam revision')
    } finally {
      setActiveActionId(null)
    }
  }

  const handleSetClassStatus = async (classId: string, status: ClassStatus) => {
    try {
      await setStatus({ id: classId, status })
    } catch (err) {
      showError(err, 'Update class status')
    }
  }

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
        {/* ========================================================= */}
        {/* Page Header                                               */}
        {/* ========================================================= */}
        <div id="tour-banner" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-[16px]">
          <div>
            <p className="text-[13px] sm:text-[14px] font-normal text-slate-500 dark:text-slate-400 mb-1">
              {formattedToday}
            </p>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              Today&apos;s Schedule
            </h1>
          </div>

          {/* Quick Refresh Button */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isLoading || isFetching}
              className="inline-flex items-center gap-2 h-[40px] px-4 rounded-xl text-[14px] font-semibold border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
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
            <GlassCard id="tour-targets" className="p-8">
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/4 mb-4" />
              <div className="h-12 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-6" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="h-24 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                <div className="h-24 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                <div id="tour-summary" className="h-24 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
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

              <GlassCard id="tour-todos" className="p-6">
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
          <ErrorMessage
            title="Couldn't load today's schedule"
            message={translateError(error, 'Today dashboard').message}
            action={translateError(error, 'Today dashboard').action}
            onRetry={() => refetch()}
            className="mb-6"
          />
        )}

        {/* ========================================================= */}
        {/* Main Dashboard Content (When Data Loaded)                 */}
        {/* ========================================================= */}
        {data && !isLoading && (
          <div className="space-y-[24px]">
            {/* ------------------------------------------------------- */}
            {/* CARD 1: TODAY'S ALLOCATION                              */}
            {/* ------------------------------------------------------- */}
            <GlassCard id="tour-targets" data-testid="today-top-card" className="p-[24px] sm:p-8">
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
                    <h2 className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                      Today&apos;s Allocation
                    </h2>
                    <div className="text-[20px] font-semibold text-slate-900 dark:text-white tabular-nums">
                      Target:{' '}
                      <span style={{ color: currentAccentColor }}>
                        {data.allocation.total.toFixed(1)} h
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    id="tour-allocation"
                    href="/settings#mandatory-time-rules"
                    prefetch={false}
                    className="inline-flex items-center gap-1.5 text-[13px] sm:text-[14px] font-semibold hover:underline transition-opacity group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] rounded"
                    style={{ color: currentAccentColor }}
                  >
                    <span>Set your time allocation</span>
                    <ArrowRight className="size-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>

                  <div className="flex items-center gap-2">
                    <div className="px-3 py-1 rounded-full text-[13px] font-semibold tracking-[0.08em] uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      TARGET FORMULA
                    </div>
                    <div className="text-[14px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      Attended Class: {data.classHoursAttended.toFixed(1)} h
                    </div>
                  </div>
                </div>
              </div>

              {/* Big Studied Stats & Breakdown */}
              <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
                <div className="space-y-1">
                  <div className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {data.hoursStudiedToday.toFixed(1)}{' '}
                    <span className="text-xl font-medium text-slate-400">h</span>
                  </div>
                  <p className="text-[14px] font-medium text-slate-500 dark:text-slate-400">
                    Studied so far today
                  </p>
                </div>

                {/* Breakdown Pills: all visible study sections in one even grid */}
                <div className="md:col-span-3 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {/* Current Affairs */}
                    <Link
                      href="/focus"
                      prefetch={false}
                      aria-label={`${activityLabels.ca} focus session`}
                      className="group block rounded-2xl border-[1.2px] border-black/5 dark:border-white/10 bg-white/45 dark:bg-white/[0.04] p-4 space-y-2 transition-all duration-200 motion-safe:hover:-translate-y-0.5 motion-reduce:transform-none hover:border-black/20 dark:hover:border-white/25 hover:shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 cursor-pointer"
                      style={{ borderWidth: '1.2px' }}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[16px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {activityLabels.ca}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[16px] font-semibold tabular-nums" style={{ color: currentAccentColor }}>
                            {data.allocation.ca.toFixed(1)} h
                          </span>
                          <ChevronRight className="size-4 text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform motion-safe:group-hover:translate-x-0.5" />
                        </div>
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
                      <div className="flex items-center justify-between text-[14px] font-medium text-slate-500 dark:text-slate-400">
                        <span>Logged</span>
                        <span className="font-semibold tabular-nums">
                          {data.hoursCaStudied.toFixed(1)} h
                        </span>
                      </div>
                    </Link>

                    {/* Answer Writing */}
                    <Link
                      href="/focus"
                      prefetch={false}
                      aria-label={`${activityLabels.aw} focus session`}
                      className="group block rounded-2xl border-[1.2px] border-black/5 dark:border-white/10 bg-white/45 dark:bg-white/[0.04] p-4 space-y-2 transition-all duration-200 motion-safe:hover:-translate-y-0.5 motion-reduce:transform-none hover:border-black/20 dark:hover:border-white/25 hover:shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 cursor-pointer"
                      style={{ borderWidth: '1.2px' }}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[16px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {activityLabels.aw}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[16px] font-semibold tabular-nums" style={{ color: currentAccentColor }}>
                            {data.allocation.aw.toFixed(1)} h
                          </span>
                          <ChevronRight className="size-4 text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform motion-safe:group-hover:translate-x-0.5" />
                        </div>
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
                      <div className="flex items-center justify-between text-[14px] font-medium text-slate-500 dark:text-slate-400">
                        <span>Logged</span>
                        <span className="font-semibold tabular-nums">
                          {data.hoursAwStudied.toFixed(1)} h
                        </span>
                      </div>
                    </Link>

                    {/* Revision */}
                    <Link
                      id="tour-summary"
                      href="/revise"
                      prefetch={false}
                      aria-label={`${activityLabels.rev} revisions`}
                      className="group block rounded-2xl border-[1.2px] border-black/5 dark:border-white/10 bg-white/45 dark:bg-white/[0.04] p-4 space-y-2 transition-all duration-200 motion-safe:hover:-translate-y-0.5 motion-reduce:transform-none hover:border-black/20 dark:hover:border-white/25 hover:shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 cursor-pointer"
                      style={{ borderWidth: '1.2px' }}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[16px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {activityLabels.rev}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[16px] font-semibold tabular-nums" style={{ color: currentAccentColor }}>
                            {data.allocation.rev.toFixed(1)} h
                          </span>
                          <ChevronRight className="size-4 text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform motion-safe:group-hover:translate-x-0.5" />
                        </div>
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
                      <div className="flex items-center justify-between text-[14px] font-medium text-slate-500 dark:text-slate-400">
                        <span>Logged</span>
                        <span className="font-semibold tabular-nums">
                          {data.hoursRevStudied.toFixed(1)} h
                        </span>
                      </div>
                    </Link>

                    {/* Additional Study Sections (Expanded inline below in the same grid!) */}
                    {sections.length > 3 &&
                      showAllSections &&
                      sections.slice(3).map((section) => {
                        const target = data.allocation.get(section.id)
                        const logged = data.hoursByActivity?.[section.id] ?? 0
                        const pct = target > 0 ? (logged / target) * 100 : 0
                        return (
                          <Link
                            key={section.id}
                            href="/focus"
                            prefetch={false}
                            aria-label={`${section.name} focus session`}
                            className="group block rounded-2xl border-[1.2px] border-black/5 dark:border-white/10 bg-white/45 dark:bg-white/[0.04] p-4 space-y-2 transition-all duration-200 motion-safe:hover:-translate-y-0.5 motion-reduce:transform-none hover:border-black/20 dark:hover:border-white/25 hover:shadow-md active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 cursor-pointer"
                            style={{ borderWidth: '1.2px' }}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="text-[16px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                                {section.name}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className="text-[16px] font-semibold tabular-nums"
                                  style={{ color: currentAccentColor }}
                                >
                                  {target.toFixed(1)} h
                                </span>
                                <ChevronRight className="size-4 text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform motion-safe:group-hover:translate-x-0.5" />
                              </div>
                            </div>
                            <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${Math.min(100, pct)}%`,
                                  backgroundColor: currentAccentColor,
                                }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[14px] font-medium text-slate-500 dark:text-slate-400">
                              <span>Logged</span>
                              <span className="font-semibold tabular-nums">
                                {logged.toFixed(1)} h
                              </span>
                            </div>
                          </Link>
                        )
                      })}
                  </div>

                  {/* Show more / Show less toggle button */}
                  {sections.length > 3 && (
                    <div className="flex justify-center pt-2">
                      <button
                        type="button"
                        onClick={() => setShowAllSections((prev) => !prev)}
                        className="w-full sm:w-[220px] mx-auto min-h-[44px] h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-black/10 dark:border-white/10 hover:border-black/20 dark:hover:border-white/20 bg-white/60 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10 text-[13px] font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shadow-xs transition-all duration-200 cursor-pointer"
                        aria-expanded={showAllSections}
                      >
                        <span>
                          {showAllSections
                            ? 'Show less'
                            : `Show ${sections.length - 3} more`}
                        </span>
                        <ChevronDown
                          className={cn(
                            'size-4 transition-transform duration-200',
                            showAllSections && 'rotate-180'
                          )}
                        />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </GlassCard>

            {/* ------------------------------------------------------- */}
            {/* TWO COLUMNS: Classes Today & To-Do Topics                */}
            {/* ------------------------------------------------------- */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-[20px]">
              {/* ----------------------------------------------------- */}
              {/* CARD 2: CLASSES TODAY                                 */}
              {/* ----------------------------------------------------- */}
              <GlassCard id="tour-classes" className="p-[24px] flex flex-col relative z-20">
                <Link
                  href="/classes"
                  prefetch={false}
                  aria-label="Classes today"
                  className="group flex items-center justify-between mb-4 pb-3 border-b border-black/5 dark:border-white/10 rounded-xl transition-all duration-200 motion-safe:hover:-translate-y-0.5 motion-reduce:transform-none hover:border-black/20 dark:hover:border-white/25 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <GraduationCap
                      className="size-5"
                      style={{ color: currentAccentColor }}
                    />
                    <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                      Classes Today
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {data.todayClasses.length}{' '}
                      {data.todayClasses.length === 1 ? 'class' : 'classes'}
                    </span>
                    <ChevronRight className="size-4 text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform motion-safe:group-hover:translate-x-0.5" />
                  </div>
                </Link>

                {data.todayClasses.length === 0 ? (
                  <div className="py-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
                    <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400">
                      <GraduationCap className="size-6" />
                    </div>
                    <p className="text-[15px] font-medium text-slate-600 dark:text-slate-400">
                      Nothing here yet
                    </p>
                    <p className="text-[14px] font-normal text-slate-400 max-w-xs">
                      All your class hours are free for self-study and revisions.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-[12px] flex-1 overflow-visible">
                    {data.todayClasses.map((c) => {
                      const getTriggerStyle = (status: string) => {
                        switch (status) {
                          case 'Attended':
                            return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:border-emerald-500/50'
                          case 'Pending':
                            return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:border-amber-500/50'
                          case 'Missed':
                            return 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 hover:border-red-500/50'
                          case 'Watch again':
                          case 'Cancelled':
                          default:
                            return 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/20 hover:border-slate-500/40'
                        }
                      }

                      return (
                        <GlassCardInner
                          key={c.id}
                          className="p-3.5 sm:p-4 flex items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5 min-w-0 flex-1">
                            <h4 className="text-[15px] sm:text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                              {c.subject}
                            </h4>
                            <div className="flex items-center gap-2 text-[12.5px] sm:text-[14px] font-normal text-slate-500 dark:text-slate-400 tabular-nums flex-wrap">
                              <span>
                                {c.start_time} - {c.end_time}
                                {c.teacher ? ` · ${c.teacher}` : ''}
                              </span>
                              {c.venue && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="size-3.5 shrink-0" />
                                  <span>{c.venue}</span>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                            <span className="text-[13px] sm:text-[14px] font-medium text-slate-500 tabular-nums shrink-0">
                              {c.hours.toFixed(1)} h
                            </span>

                            <CustomSelect
                              size="sm"
                              align="right"
                              direction="down"
                              className="w-[124px] sm:w-36 shrink-0"
                              triggerClassName={`min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl text-xs sm:text-[13px] font-semibold ${getTriggerStyle(
                                c.status
                              )}`}
                              value={c.status}
                              onChange={(val) =>
                                handleSetClassStatus(c.id, val as ClassStatus)
                              }
                              options={STATUS_SELECT_OPTIONS}
                            />
                          </div>
                        </GlassCardInner>
                      )
                    })}
                  </div>
                )}
              </GlassCard>

              {/* ----------------------------------------------------- */}
              {/* CARD 3: TO-DO TOPICS                                  */}
              {/* ----------------------------------------------------- */}
              <TodoCard id="tour-todos" />
            </div>

            {/* ------------------------------------------------------- */}
            {/* CARD 4: EXAM SERIES CARD                                */}
            {/* ------------------------------------------------------- */}
            <GlassCard className="p-[24px]">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-black/5 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Award
                    className="size-5"
                    style={{ color: currentAccentColor }}
                  />
                  <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                    Exam Series
                  </h3>
                </div>
                <Link
                  href="/pts"
                  className="text-[13px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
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
                        <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {ptsDashboard.nextTestNo} · {ptsDashboard.nextTestTitle}
                        </h4>
                        <p className="text-[14px] font-normal text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          Next exam in {ptsDashboard.daysToNextTest ?? 0} days{' '}
                          {ptsDashboard.dueTodayCount > 0 &&
                            `(${ptsDashboard.dueTodayCount} revisions due today)`}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="size-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              ) : (
                <div className="py-6 text-center text-[14px] font-normal text-slate-500 dark:text-slate-400">
                  Nothing here yet.{' '}
                  <Link href="/pts" className="text-blue-500 font-medium hover:underline">
                    Add an exam
                  </Link>{' '}
                  to start tracking exam syllabus and spaced revisions.
                </div>
              )}
            </GlassCard>

            {/* ------------------------------------------------------- */}
            {/* CARD 5: REVISIONS DUE                                   */}
            {/* ------------------------------------------------------- */}
            <GlassCard className="p-[24px] flex flex-col">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-black/5 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <RotateCcw
                    className="size-5"
                    style={{ color: currentAccentColor }}
                  />
                  <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                    Revisions Due
                  </h3>
                </div>
                <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  {data.revisionsDue.length + ptsRevisions.length}{' '}
                  {data.revisionsDue.length + ptsRevisions.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              {data.revisionsDue.length === 0 && ptsRevisions.length === 0 ? (
                <div className="py-10 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
                  <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400">
                    <RotateCcw className="size-6" />
                  </div>
                  <p className="text-[15px] font-medium text-slate-600 dark:text-slate-400">
                    Nothing here yet
                  </p>
                  <p className="text-[14px] font-normal text-slate-400 max-w-xs">
                    Great job staying on top of your spaced repetition schedules!
                  </p>
                </div>
              ) : (
                <ShowAllList
                  items={[
                    ...data.revisionsDue.map((t) => ({ kind: 'syllabus' as const, item: t })),
                    ...ptsRevisions.map((item) => ({ kind: 'pts' as const, item })),
                  ]}
                  initialLimit={5}
                  listClassName="space-y-[12px]"
                  keyExtractor={(rev) =>
                    rev.kind === 'syllabus' ? rev.item.id : `pts-${rev.item.topicId}`
                  }
                  renderItem={(rev) => {
                    if (rev.kind === 'syllabus') {
                      const t = rev.item
                      const overdue = daysOverdue(t)
                      const isOverdue = overdue > 0

                      return (
                        <GlassCardInner
                          key={t.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                                {t.title || t.topic}
                              </h4>
                              {t.isSubtopic && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                                  Subtopic
                                </span>
                              )}
                            </div>
                            <p className="text-[14px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                              {t.isSubtopic ? `${t.topic} · ` : ''}{t.paper} · {t.subject} · Rev {t.stage + 1} of {data.settings?.revisionGaps?.length || 3}
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 w-full sm:w-auto pt-1 sm:pt-0">
                            {isOverdue && (
                              <span className="text-[13px] font-semibold px-2.5 py-1 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 tabular-nums">
                                {overdue}d overdue
                              </span>
                            )}
                            <RevisionActionButton
                              nextDue={t.nextDue}
                              revisionLog={getEffectiveLog(t.id, t.revisionLog)}
                              isLoading={activeActionId === t.id}
                              onLog={() => handleCompleteSyllabus(t)}
                              currentAccentColor={currentAccentColor}
                              currentAccentForeground={currentAccentForeground}
                            />
                            {t.stage > 0 && (
                              <button
                                type="button"
                                onClick={() => handleUndoSyllabus(t)}
                                disabled={activeActionId === t.id}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                                title="Undo last revision"
                              >
                                <Undo2 className="size-4" />
                              </button>
                            )}
                          </div>
                        </GlassCardInner>
                      )
                    } else {
                      const item = rev.item
                      const isOverdue = item.bucket === 'overdue'

                      return (
                        <GlassCardInner
                          key={`pts-${item.topicId}`}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                                {item.topicLabel}
                              </h4>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                                PTS
                              </span>
                            </div>
                            <p className="text-[14px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                              {item.testNo} · {item.testTitle} · Rev {item.revisionStage} of{' '}
                              {item.totalRevisions}
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 w-full sm:w-auto pt-1 sm:pt-0">
                            {isOverdue && (
                              <span className="text-[13px] font-semibold px-2.5 py-1 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 tabular-nums">
                                {Math.abs(item.daysDiff)}d overdue
                              </span>
                            )}
                            <RevisionActionButton
                              nextDue={item.nextDue}
                              revisionLog={getEffectiveLog(item.topicId, item.revisionLog)}
                              isLoading={activeActionId === item.topicId}
                              onLog={() => handleCompletePts(item)}
                              currentAccentColor={currentAccentColor}
                              currentAccentForeground={currentAccentForeground}
                            />
                          </div>
                        </GlassCardInner>
                      )
                    }
                  }}
                />
              )}
            </GlassCard>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
