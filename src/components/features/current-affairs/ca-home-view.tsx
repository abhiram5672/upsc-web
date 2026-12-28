'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { ErrorMessage } from '@/components/shared/error-message'
import { useCurrentAffairsCatalog } from '@/hooks/use-current-affairs'
import {
  useCurrentAffairsMutations,
  useCurrentAffairsUserData,
} from '@/hooks/use-current-affairs-progress'
import { useAppTheme } from '@/context/theme-context'
import { translateError } from '@/lib/errors/translate-error'
import {
  CA_MONTHS,
  cleanCaText,
  formatCaMonthYear,
} from '@/lib/current-affairs/helpers'
import {
  CA_REVIEW_GRADES,
  DEFAULT_CA_SETTINGS,
  dueQueue,
  formatCaReviewDate,
  getCaStatusDay,
  hasBeenRatedToday,
  nextReviewAfterRating,
  type CaReviewGrade,
} from '@/lib/current-affairs/revision'
import { getKolkataTodayString } from '@/lib/kolkata-date'

export function CaHomeView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    data: catalog,
    isLoading: catalogLoading,
    isError: catalogIsError,
    error: catalogError,
    refetch: refetchCatalog,
  } = useCurrentAffairsCatalog()
  const {
    data: userData,
    isLoading: userLoading,
    isError: userIsError,
    error: userError,
    refetch: refetchUser,
  } = useCurrentAffairsUserData()
  const { rateReview } = useCurrentAffairsMutations()

  const [revisingTopicId, setRevisingTopicId] = useState<number | null>(null)
  const [receiptDueOn, setReceiptDueOn] = useState<string | null>(null)
  const [actionError, setActionError] = useState<{
    title: string
    message: string
    action?: string
  } | null>(null)

  const today = getKolkataTodayString()
  const topics = useMemo(() => catalog?.topics ?? [], [catalog])
  const progressMap = useMemo(() => userData?.progress ?? {}, [userData])
  const reviewsMap = useMemo(() => userData?.reviews ?? {}, [userData])
  const settings = userData?.settings ?? DEFAULT_CA_SETTINGS

  const topicById = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  )

  const summary = useMemo(() => {
    let readCount = 0
    let readToday = 0
    let savedCount = 0
    const readByMonth = new Map<number, number>()
    const totalByMonth = new Map<number, number>()

    for (const topic of topics) {
      totalByMonth.set(topic.month, (totalByMonth.get(topic.month) ?? 0) + 1)
      const p = progressMap[topic.id]
      if (p?.read_on) {
        readCount++
        readByMonth.set(topic.month, (readByMonth.get(topic.month) ?? 0) + 1)
        if (p.read_on === today) readToday++
      }
      if (p?.saved) savedCount++
    }

    const status = getCaStatusDay({
      settings,
      totalTopics: topics.length,
      readCount,
      readToday,
      today,
    })

    const allReviews = Object.values(reviewsMap)
    const due = dueQueue(allReviews, today).filter(
      (r) => !hasBeenRatedToday(r, today)
    )
    const nextDueDate =
      allReviews
        .map((r) => r.due_on)
        .filter((d) => d > today)
        .sort()[0] ?? null

    return {
      readCount,
      savedCount,
      readByMonth,
      totalByMonth,
      status,
      due,
      nextDueDate,
    }
  }, [topics, progressMap, reviewsMap, settings, today])

  const isLoading = catalogLoading || userLoading
  const isError = catalogIsError || userIsError
  const translatedErr = isError
    ? translateError(catalogError ?? userError, 'CurrentAffairsHome')
    : null

  const revisingTopic =
    revisingTopicId !== null ? topicById.get(revisingTopicId) ?? null : null
  const revisingReview =
    revisingTopicId !== null ? reviewsMap[revisingTopicId] ?? null : null

  const startNextRevision = () => {
    setActionError(null)
    setReceiptDueOn(null)
    const nextItem = summary.due[0]
    setRevisingTopicId(nextItem ? nextItem.topic_id : null)
  }

  const handleRate = (grade: CaReviewGrade) => {
    if (!revisingTopic || !revisingReview) return
    if (receiptDueOn) return
    if (revisingReview.due_on > today) return
    if (hasBeenRatedToday(revisingReview, today)) return

    setActionError(null)
    const preview = nextReviewAfterRating(revisingReview.level, grade, today)
    setReceiptDueOn(preview.dueOn)

    rateReview.mutate(
      {
        topicId: revisingTopic.id,
        currentReview: revisingReview,
        grade,
      },
      {
        onError: (err) => {
          setReceiptDueOn(null)
          setActionError(translateError(err, 'RateCaReview'))
        },
      }
    )
  }

  const finishRevision = () => {
    setRevisingTopicId(null)
    setReceiptDueOn(null)
    setActionError(null)
  }

  const pct =
    summary.status.target > 0
      ? Math.min(100, Math.round((summary.status.readToday * 100) / summary.status.target))
      : 100

  return (
    <AppLayout>
      <div className="space-y-5 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Current Affairs Home
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/current-affairs"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              <ArrowLeft className="size-4" />
              <span>Browse topics</span>
            </Link>
            <Link
              href="/current-affairs/quiz"
              className="inline-flex items-center px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              Mini Test
            </Link>
            <Link
              href="/current-affairs/progress"
              className="inline-flex items-center px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              Progress
            </Link>
          </div>
        </div>

        {/* Action Error */}
        {actionError && (
          <ErrorMessage
            title={actionError.title}
            message={actionError.message}
            action={actionError.action}
          />
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <GlassCard className="p-6 animate-pulse h-36" />
            <GlassCard className="p-6 animate-pulse h-36" />
          </div>
        )}

        {/* Error State */}
        {isError && translatedErr && (
          <ErrorMessage
            title={translatedErr.title}
            message={translatedErr.message}
            action={translatedErr.action}
            onRetry={() => {
              refetchCatalog()
              refetchUser()
            }}
          />
        )}

        {/* Active Revision Session */}
        {!isLoading && !isError && revisingTopic && revisingReview ? (
          <GlassCard className="p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span
                  className="px-2.5 py-1 rounded-xl"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  Revision · {formatCaMonthYear(revisingTopic.month, revisingTopic.year)}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                  {revisingTopic.subject}
                </span>
              </div>
              <button
                type="button"
                onClick={finishRevision}
                className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Finish later
              </button>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white whitespace-pre-line break-words">
              {cleanCaText(revisingTopic.title)}
            </h2>

            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
              {revisingTopic.facts.map((fact, idx) => (
                <li key={idx} className="whitespace-pre-line break-words">
                  {cleanCaText(fact)}
                </li>
              ))}
            </ul>

            {revisingTopic.cue.prompt && (
              <div className="rounded-2xl p-4 bg-black/[0.03] dark:bg-white/[0.05] border border-black/5 dark:border-white/10 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Memory Cue
                </p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-pre-line">
                  {cleanCaText(revisingTopic.cue.prompt)}{' '}
                  <span className="font-bold text-slate-900 dark:text-white">
                    {cleanCaText(revisingTopic.cue.answer)}
                  </span>
                  .
                </p>
              </div>
            )}

            {receiptDueOn ? (
              <div className="space-y-4 pt-2 border-t border-black/5 dark:border-white/10">
                <div className="rounded-2xl p-4 bg-black/[0.03] dark:bg-white/[0.05] border border-black/5 dark:border-white/10">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Revision complete
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                    Next review · {formatCaReviewDate(receiptDueOn)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {summary.due.length > 0 ? (
                    <button
                      type="button"
                      onClick={startNextRevision}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold shadow-sm cursor-pointer"
                      style={{
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }}
                    >
                      <span>Next due topic</span>
                      <ArrowRight className="size-4" />
                    </button>
                  ) : (
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      You are caught up.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={finishRevision}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Back to Home
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-2 border-t border-black/5 dark:border-white/10">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  How much did you recall?
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {CA_REVIEW_GRADES.map((label, gradeIdx) => {
                    const grade = gradeIdx as CaReviewGrade
                    const preview = nextReviewAfterRating(
                      revisingReview.level,
                      grade,
                      today
                    )
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => handleRate(grade)}
                        className="rounded-2xl p-3.5 text-left border border-white/70 dark:border-white/10 bg-white/75 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/10 transition-all cursor-pointer active:scale-[0.98]"
                      >
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {formatCaReviewDate(preview.dueOn)}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </GlassCard>
        ) : (
          !isLoading &&
          !isError && (
            <>
              {/* Daily Target + Due Revision Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <GlassCard className="p-5 sm:p-6 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Daily target
                  </p>
                  <div className="text-3xl font-bold text-slate-900 dark:text-white">
                    {summary.status.readToday} / {summary.status.target}
                  </div>
                  <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: currentAccentColor,
                      }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {summary.status.remaining > 0
                      ? `${summary.status.remaining} left today`
                      : 'Goal reached'}{' '}
                    · {summary.status.unreadCount} unread
                  </p>
                </GlassCard>

                <GlassCard className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Revision queue
                    </p>
                    <div className="text-3xl font-bold text-slate-900 dark:text-white">
                      {summary.due.length} due
                    </div>
                  </div>

                  {summary.due.length > 0 ? (
                    <button
                      type="button"
                      onClick={startNextRevision}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold shadow-sm cursor-pointer transition-all active:scale-[0.98]"
                      style={{
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }}
                    >
                      <RotateCcw className="size-4" />
                      <span>Start revision</span>
                    </button>
                  ) : (
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      You are caught up.
                      {summary.nextDueDate
                        ? ` Next due · ${formatCaReviewDate(summary.nextDueDate)}`
                        : ''}
                    </p>
                  )}
                </GlassCard>
              </div>

              {/* Progress Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <GlassCard className="p-5 sm:p-6 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total read
                  </p>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white">
                    {summary.readCount} / {topics.length || 1070}
                  </div>
                </GlassCard>

                <GlassCard className="p-5 sm:p-6 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Saved topics
                  </p>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white">
                    {summary.savedCount}
                  </div>
                </GlassCard>
              </div>

              {/* Read by Month */}
              <GlassCard className="p-5 sm:p-6 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Read by month
                </h2>
                <div className="divide-y divide-black/5 dark:divide-white/10">
                  {CA_MONTHS.map((m) => {
                    const read = summary.readByMonth.get(m.month) ?? 0
                    const total = summary.totalByMonth.get(m.month) ?? 0
                    return (
                      <div
                        key={m.month}
                        className="py-2 flex items-center justify-between text-sm"
                      >
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {m.name} 2026
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {read} / {total}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </GlassCard>
            </>
          )
        )}
      </div>
    </AppLayout>
  )
}
