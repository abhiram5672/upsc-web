'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  RotateCcw,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Undo2,
  Clock,
  Award,
  ChevronRight,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { useRevisionsData } from '@/hooks/use-revisions-data'
import { usePtsRevisionsDue, usePtsMutations } from '@/hooks/use-pts-data'
import { daysOverdue, type TopicItem } from '@/lib/revisions'
import { ErrorMessage, showError } from '@/components/shared/error-message'
import { translateError } from '@/lib/errors/translate-error'
import { TodoCard } from '@/components/features/todos/todo-card'
import { ShowAllList } from '@/components/shared/show-all-list'
import { scheduleRevisionNotification } from '@/lib/firebase/notifications'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { addDaysToDateString } from '@/lib/pts'
import {
  RevisionActionButton,
  getUtcTodayString,
  toUtcDatePart,
} from '@/components/features/revise/revision-action-button'

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '-'
  try {
    const d = new Date(dateStr)
    const day = String(d.getDate()).padStart(2, '0')
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const year = d.getFullYear()
    return `${day}/${month}/${year}`
  } catch {
    return dateStr
  }
}

export function ReviseView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    buckets,
    allCompletedCount,
    gapsCount,
    isLoading,
    isError,
    error,
    refetch,
    completeRevision,
    undoRevision,
  } = useRevisionsData()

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

  const handleComplete = async (t: TopicItem) => {
    setActiveActionId(t.id)
    try {
      await completeRevision({ topicId: t.topicId || t.id, subtopicId: t.subtopicId })
      setLocallyLoggedIds((prev) => new Set(prev).add(t.id))
      const todayStr = getKolkataTodayString()
      const nextStage = t.stage + 1
      const defaultGaps = [1, 7, 30]
      if (nextStage < gapsCount) {
        const gapDays = defaultGaps[nextStage] ?? 7
        const nextDueDate = addDaysToDateString(todayStr, gapDays)
        scheduleRevisionNotification({
          topicTitle: t.title || t.topic,
          nextDueDate,
          stage: nextStage + 1,
          totalStages: gapsCount,
          paper: t.paper,
          subject: t.subject,
        })
      } else {
        scheduleRevisionNotification({
          topicTitle: t.title || t.topic,
          stage: gapsCount,
          totalStages: gapsCount,
          paper: t.paper,
          subject: t.subject,
        })
      }
    } catch (err) {
      showError(err, 'complete revision')
    } finally {
      setActiveActionId(null)
    }
  }

  const handleUndo = async (t: TopicItem) => {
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
      const todayStr = getKolkataTodayString()
      const nextStage = item.revisionStage + 1
      const defaultPtsGaps = [1, 2, 4, 7]
      if (nextStage < item.totalRevisions) {
        const gapDays = defaultPtsGaps[nextStage] ?? 2
        const nextDueDate = addDaysToDateString(todayStr, gapDays)
        scheduleRevisionNotification({
          topicTitle: `${item.topicLabel} (${item.testNo})`,
          nextDueDate,
          stage: nextStage,
          totalStages: item.totalRevisions,
          isExam: true,
        })
      } else {
        scheduleRevisionNotification({
          topicTitle: `${item.topicLabel} (${item.testNo})`,
          stage: item.totalRevisions,
          totalStages: item.totalRevisions,
          isExam: true,
        })
      }
    } catch (err) {
      showError(err, 'complete exam revision')
    } finally {
      setActiveActionId(null)
    }
  }

  const overdueList = buckets.overdue
  const dueTodayList = buckets.dueToday
  const upcomingList = buckets.upcoming

  const firstRevisionId =
    ptsRevisions.length > 0
      ? ptsRevisions[0].topicId
      : overdueList.length > 0
      ? overdueList[0].id
      : dueTodayList.length > 0
      ? dueTodayList[0].id
      : upcomingList.length > 0
      ? upcomingList[0].id
      : null

  return (
    <AppLayout>
      <div className="animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-[16px]">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              Revision Queues
            </h1>
          </div>
          <div>
            <Link
              id="tour-revise-gaps"
              href="/settings#revision-gaps"
              prefetch={false}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] font-semibold shadow-sm hover:opacity-95 hover:brightness-95 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <RotateCcw className="size-3.5 shrink-0" />
              <span>Change revision gaps in Settings</span>
            </Link>
          </div>
        </div>

        {/* 1. TOP 4 SUMMARY METRIC CARDS */}
        <div id="tour-revise-queues" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[16px] lg:gap-[20px] mb-[24px]">
          {/* Overdue */}
          <Link
            href="#revise-overdue"
            prefetch={false}
            aria-label={`Overdue, ${overdueList.length} items. Go to overdue section`}
            className="group block h-full rounded-3xl motion-safe:hover:-translate-y-0.5 active:scale-[0.98] transition-all focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900"
            style={{ ['--tw-ring-color' as string]: currentAccentColor, outlineColor: currentAccentColor }}
          >
            <GlassCard className="p-5 h-full min-h-[140px] flex items-center justify-between group-hover:border-black/20 dark:group-hover:border-white/30 group-hover:shadow-md transition-all">
              <div className="space-y-1 min-w-0 pr-2">
                <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                  Overdue
                </span>
                <div className="text-3xl font-bold text-red-600 dark:text-red-400 tabular-nums">
                  {overdueList.length}
                </div>
                <p className="text-[13px] font-medium text-slate-400">Requires immediate review</p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="size-11 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center">
                  <AlertTriangle className="size-5" />
                </div>
                <ChevronRight className="size-5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
              </div>
            </GlassCard>
          </Link>

          {/* Due Today */}
          <Link
            href="#revise-due-today"
            prefetch={false}
            aria-label={`Due Today, ${dueTodayList.length} items. Go to due today section`}
            className="group block h-full rounded-3xl motion-safe:hover:-translate-y-0.5 active:scale-[0.98] transition-all focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900"
            style={{ ['--tw-ring-color' as string]: currentAccentColor, outlineColor: currentAccentColor }}
          >
            <GlassCard className="p-5 h-full min-h-[140px] flex items-center justify-between group-hover:border-black/20 dark:group-hover:border-white/30 group-hover:shadow-md transition-all">
              <div className="space-y-1 min-w-0 pr-2">
                <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                  Due Today
                </span>
                <div
                  className="text-3xl font-bold tabular-nums"
                  style={{ color: currentAccentColor }}
                >
                  {dueTodayList.length}
                </div>
                <p className="text-[13px] font-medium text-slate-400">Scheduled for today</p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <div
                  className="size-11 rounded-2xl flex items-center justify-center"
                  style={{
                    backgroundColor: `${currentAccentColor}1A`,
                    color: currentAccentColor,
                  }}
                >
                  <Calendar className="size-5" />
                </div>
                <ChevronRight className="size-5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
              </div>
            </GlassCard>
          </Link>

          {/* Next 7 Days */}
          <Link
            href="#revise-next-7-days"
            prefetch={false}
            aria-label={`Next 7 Days, ${upcomingList.length} items. Go to next 7 days section`}
            className="group block h-full rounded-3xl motion-safe:hover:-translate-y-0.5 active:scale-[0.98] transition-all focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900"
            style={{ ['--tw-ring-color' as string]: currentAccentColor, outlineColor: currentAccentColor }}
          >
            <GlassCard className="p-5 h-full min-h-[140px] flex items-center justify-between group-hover:border-black/20 dark:group-hover:border-white/30 group-hover:shadow-md transition-all">
              <div className="space-y-1 min-w-0 pr-2">
                <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                  Next 7 Days
                </span>
                <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  {upcomingList.length}
                </div>
                <p className="text-[13px] font-medium text-slate-400">Upcoming this week</p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="size-11 rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Clock className="size-5" />
                </div>
                <ChevronRight className="size-5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
              </div>
            </GlassCard>
          </Link>

          {/* Mastered */}
          <GlassCard className="p-5 h-full min-h-[140px] flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Completed Topics
              </span>
              <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {allCompletedCount}
              </div>
              <p className="text-[13px] font-medium text-slate-400">In spaced rotation</p>
            </div>
            <div className="size-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="size-5" />
            </div>
          </GlassCard>
        </div>

        {/* Error state */}
        {isError && (
          <div className="mb-6">
            <ErrorMessage
              title="Couldn't load revisions"
              message={translateError(error, 'revisions').message}
              action="Check your connection or try again."
              onRetry={() => refetch()}
              retryLabel="Try again"
            />
          </div>
        )}

        {/* Loading placeholder */}
        {isLoading && (
          <div className="space-y-4 animate-pulse">
            <GlassCard className="p-6 h-32" />
            <GlassCard className="p-6 h-32" />
          </div>
        )}

        {/* 2. REVISION LIST SECTIONS */}
        {!isLoading && (
          <div className="space-y-[24px]">
            {/* Dedicated To-Do Topics Card */}
            <TodoCard title="To-Do Topics" />

            {/* Empty queue card when no revisions are due */}
            {!firstRevisionId && (
              <GlassCard className="p-[20px] sm:p-6 border border-black/10 dark:border-white/10">
                <div
                  id="tour-revise-log"
                  className="p-4 rounded-2xl border border-dashed border-black/15 dark:border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-black/[0.02] dark:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="size-5" />
                    </div>
                    <div>
                      <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white">
                        Nothing due right now
                      </h4>
                      <p className="text-[14px] text-slate-500 dark:text-slate-400">
                        {allCompletedCount === 0
                          ? 'Complete topics in the Syllabus tab to start tracking spaced revisions.'
                          : 'No revisions are due right now. Mark completed topics in Syllabus as you study.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    <span className="text-[13px] font-medium text-slate-400 dark:text-slate-500 px-3 py-1.5 rounded-lg border border-black/5 dark:border-white/10 bg-black/5 dark:bg-white/5">
                      Log revision
                    </span>
                  </div>
                </div>
              </GlassCard>
            )}

            {/* PRELIMS TEST SERIES (PTS) REVISIONS SECTION */}
            {ptsRevisions.length > 0 && (
              <GlassCard className="p-[24px] sm:p-7 border-indigo-500/20">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <Award className="size-5 text-indigo-600 dark:text-indigo-400" />
                    <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-indigo-700 dark:text-indigo-300">
                      Exam Revisions ({ptsRevisions.length})
                    </h3>
                  </div>
                  <Link
                    href="/pts"
                    className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <span>View All Exams</span>
                    <ChevronRight className="size-3.5" />
                  </Link>
                </div>

                <div className="space-y-[12px]">
                  {ptsRevisions.map((item) => {
                    const isOverdue = item.bucket === 'overdue'
                    const isLoadingThis = activeActionId === item.topicId

                    return (
                      <GlassCardInner
                        key={item.topicId}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                            {item.topicLabel}
                          </h4>
                          <p className="text-[14px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.testNo} · {item.testTitle} · Rev {item.revisionStage} of{' '}
                            {item.totalRevisions}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                          <span
                            className={`text-[13px] font-semibold px-2.5 py-1 rounded-full tabular-nums ${
                              isOverdue
                                ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                : 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            {isOverdue ? `${Math.abs(item.daysDiff)}d overdue` : 'Today'}
                          </span>

                          <RevisionActionButton
                            id={firstRevisionId === item.topicId ? 'tour-revise-log' : undefined}
                            nextDue={item.nextDue}
                            revisionLog={getEffectiveLog(item.topicId, item.revisionLog)}
                            isLoading={isLoadingThis}
                            onLog={() => handleCompletePts(item)}
                            currentAccentColor={currentAccentColor}
                            currentAccentForeground={currentAccentForeground}
                          />
                        </div>
                      </GlassCardInner>
                    )
                  })}
                </div>
              </GlassCard>
            )}

            {/* OVERDUE SECTION */}
            <div id="revise-overdue" className="scroll-mt-24">
              {overdueList.length > 0 && (
                <GlassCard className="p-[24px] sm:p-7 border-red-500/20">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="size-5 text-red-500" />
                    <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-red-600 dark:text-red-400">
                      Overdue Revisions ({overdueList.length})
                    </h3>
                  </div>
                </div>

                <ShowAllList
                  items={overdueList}
                  initialLimit={5}
                  listClassName="space-y-[12px]"
                  keyExtractor={(t) => t.id}
                  renderItem={(t) => {
                    const overdue = daysOverdue(t)
                    const isLoadingThis = activeActionId === t.id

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
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-500/10 text-red-700 dark:text-red-300">
                                Subtopic
                              </span>
                            )}
                          </div>
                          <p className="text-[14px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                            {t.isSubtopic ? `${t.topic} · ` : ''}{t.paper} · {t.subject} · Rev {t.stage + 1} of {gapsCount}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                          <span className="text-[13px] font-semibold px-2.5 py-1 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 tabular-nums">
                            {overdue}d overdue
                          </span>

                          <RevisionActionButton
                            id={firstRevisionId === t.id ? 'tour-revise-log' : undefined}
                            nextDue={t.nextDue}
                            revisionLog={getEffectiveLog(t.id, t.revisionLog)}
                            isLoading={isLoadingThis}
                            onLog={() => handleComplete(t)}
                            currentAccentColor={currentAccentColor}
                            currentAccentForeground={currentAccentForeground}
                          />

                          {t.stage > 0 && (
                            <button
                              type="button"
                              onClick={() => handleUndo(t)}
                              disabled={isLoadingThis}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                              title="Undo last revision"
                            >
                              <Undo2 className="size-4" />
                            </button>
                          )}
                        </div>
                      </GlassCardInner>
                    )
}}
                />
              </GlassCard>
            )}
            </div>

            {/* DUE TODAY SECTION */}
            <div id="revise-due-today" className="scroll-mt-24">
              {dueTodayList.length > 0 && (
                <GlassCard className="p-[24px] sm:p-7">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <Calendar className="size-5" style={{ color: currentAccentColor }} />
                    <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                      Due Today ({dueTodayList.length})
                    </h3>
                  </div>
                </div>

                <ShowAllList
                  items={dueTodayList}
                  initialLimit={5}
                  listClassName="space-y-[12px]"
                  keyExtractor={(t) => t.id}
                  renderItem={(t) => {
                    const isLoadingThis = activeActionId === t.id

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
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-500/10 text-red-700 dark:text-red-300">
                                Subtopic
                              </span>
                            )}
                          </div>
                          <p className="text-[14px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                            {t.isSubtopic ? `${t.topic} · ` : ''}{t.paper} · {t.subject} · Rev {t.stage + 1} of {gapsCount}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                          <span
                            className="text-[13px] font-semibold px-2.5 py-1 rounded-full"
                            style={{
                              backgroundColor: `${currentAccentColor}1A`,
                              color: currentAccentColor,
                            }}
                          >
                            Due Today
                          </span>

                          <RevisionActionButton
                            id={firstRevisionId === t.id ? 'tour-revise-log' : undefined}
                            nextDue={t.nextDue}
                            revisionLog={getEffectiveLog(t.id, t.revisionLog)}
                            isLoading={isLoadingThis}
                            onLog={() => handleComplete(t)}
                            currentAccentColor={currentAccentColor}
                            currentAccentForeground={currentAccentForeground}
                          />

                          {t.stage > 0 && (
                            <button
                              type="button"
                              onClick={() => handleUndo(t)}
                              disabled={isLoadingThis}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                              title="Undo last revision"
                            >
                              <Undo2 className="size-4" />
                            </button>
                          )}
                        </div>
                      </GlassCardInner>
                    )
}}
                />
              </GlassCard>
            )}
            </div>

            {/* UPCOMING NEXT 7 DAYS SECTION */}
            <div id="revise-next-7-days" className="scroll-mt-24">
              {upcomingList.length > 0 && (
                <GlassCard className="p-[24px] sm:p-7">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <Clock className="size-5 text-blue-500" />
                    <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                      Next 7 Days ({upcomingList.length})
                    </h3>
                  </div>
                </div>

                <ShowAllList
                  items={upcomingList}
                  initialLimit={5}
                  listClassName="space-y-[12px]"
                  keyExtractor={(t) => t.id}
                  renderItem={(t) => (
                    <GlassCardInner
                      key={t.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                            {t.title || t.topic}
                          </h4>
                          {t.isSubtopic && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300">
                              Subtopic
                            </span>
                          )}
                        </div>
                        <p className="text-[14px] font-normal text-slate-500 dark:text-slate-400">
                          {t.isSubtopic ? `${t.topic} · ` : ''}{t.paper} · {t.subject} · Rev {t.stage + 1} of {gapsCount} · Scheduled for {formatDate(t.nextDue)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <RevisionActionButton
                          id={firstRevisionId === t.id ? 'tour-revise-log' : undefined}
                          nextDue={t.nextDue}
                          revisionLog={getEffectiveLog(t.id, t.revisionLog)}
                          isLoading={activeActionId === t.id}
                          onLog={() => handleComplete(t)}
                          currentAccentColor={currentAccentColor}
                          currentAccentForeground={currentAccentForeground}
                        />
                      </div>
                    </GlassCardInner>
)}
                />
              </GlassCard>
            )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
