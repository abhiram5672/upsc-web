'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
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
      ? Math.min(
          100,
          Math.round((summary.status.readToday * 100) / summary.status.target)
        )
      : 100

  return (
    <AppLayout>
      <div className="space-y-4 pt-1">
        {/* Page Header (.top pattern) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400 mb-1">
              Daily plan
            </p>
            <h1 className="text-[clamp(26px,4vw,32px)] font-bold leading-tight tracking-[-0.02em] text-slate-900 dark:text-white">
              Current Affairs Home
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/current-affairs"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              <ArrowLeft className="size-4" />
              <span>Browse topics</span>
            </Link>
            <Link
              href="/current-affairs/quiz"
              className="inline-flex items-center min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              Mini Test
            </Link>
            <Link
              href="/current-affairs/progress"
              className="inline-flex items-center min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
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
            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 animate-pulse h-40" />
            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 animate-pulse h-40" />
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
          <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-5 max-w-4xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400">
                  Revision · {revisingTopic.subject} ·{' '}
                  {formatCaMonthYear(revisingTopic.month, revisingTopic.year)}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white whitespace-pre-line break-words">
                  {cleanCaText(revisingTopic.title)}
                </h2>
              </div>
              <button
                type="button"
                onClick={finishRevision}
                className="text-sm font-medium cursor-pointer"
                style={{ color: currentAccentColor }}
              >
                Finish later
              </button>
            </div>

            <ul className="list-disc pl-5 space-y-2.5 text-sm sm:text-base leading-[1.75] text-slate-800 dark:text-slate-200">
              {revisingTopic.facts.map((fact, idx) => (
                <li key={idx} className="whitespace-pre-line break-words">
                  {cleanCaText(fact)}
                </li>
              ))}
            </ul>

            {revisingTopic.cue.prompt && (
              <GlassCardInner className="rounded-[1.8rem] p-4 space-y-1">
                <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400">
                  Memory Cue
                </p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100 whitespace-pre-line">
                  {cleanCaText(revisingTopic.cue.prompt)}{' '}
                  <span className="font-bold text-slate-900 dark:text-white">
                    {cleanCaText(revisingTopic.cue.answer)}
                  </span>
                  .
                </p>
              </GlassCardInner>
            )}

            {receiptDueOn ? (
              <div className="space-y-4 pt-3 border-t border-black/5 dark:border-white/10">
                <GlassCardInner className="rounded-[1.8rem] p-4">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Revision complete
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                    Next review · {formatCaReviewDate(receiptDueOn)}
                  </p>
                </GlassCardInner>

                <div className="flex flex-wrap items-center gap-2.5">
                  {summary.due.length > 0 ? (
                    <button
                      type="button"
                      onClick={startNextRevision}
                      className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm cursor-pointer"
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
                    className="min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Back to Home
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-3 border-t border-black/5 dark:border-white/10">
                <div className="space-y-0.5">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    How much did you recall?
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Choose a rating to schedule your next review.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                        className="text-left cursor-pointer rounded-[1.8rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]"
                      >
                        <GlassCardInner className="rounded-[1.8rem] p-3 sm:p-4 hover:bg-white/75 dark:hover:bg-white/[0.08] transition-colors">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {label}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {formatCaReviewDate(preview.dueOn)}
                          </div>
                        </GlassCardInner>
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
              {/* Two-column Goal & Revision Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-3">
                  <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400">
                    Daily target
                  </p>
                  <div className="text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                    {summary.status.readToday} / {summary.status.target}
                  </div>
                  <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden my-2">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: currentAccentColor,
                      }}
                    />
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {summary.status.remaining > 0
                      ? `${summary.status.remaining} left today`
                      : 'Goal reached'}{' '}
                    · {summary.status.unreadCount} unread · {pct}%
                  </p>
                </GlassCard>

                <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400">
                      Revision queue
                    </p>
                    <div className="text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                      {summary.due.length} due
                    </div>
                  </div>

                  {summary.due.length > 0 ? (
                    <button
                      type="button"
                      onClick={startNextRevision}
                      className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm cursor-pointer transition-all active:scale-[0.98]"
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

              {/* Summary Stat Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(min(195px,100%),1fr))] gap-3">
                <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Total read
                  </p>
                  <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                    {summary.readCount} / {topics.length || 1070}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Jan–Nov topics
                  </p>
                </GlassCard>

                <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Saved topics
                  </p>
                  <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                    {summary.savedCount}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Bookmarked for review
                  </p>
                </GlassCard>
              </div>

              {/* Read by Month */}
              <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-3">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                  Read by month
                </h2>
                <div>
                  {CA_MONTHS.map((m) => {
                    const read = summary.readByMonth.get(m.month) ?? 0
                    const total = summary.totalByMonth.get(m.month) ?? 0
                    const mPct = total > 0 ? Math.round((read * 100) / total) : 0
                    return (
                      <div
                        key={m.month}
                        className="py-3 border-t border-black/5 dark:border-white/10 first:border-t-0 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs sm:text-sm">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {m.name} 2026
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {read} / {total}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${mPct}%`,
                              backgroundColor: currentAccentColor,
                            }}
                          />
                        </div>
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
