'use client'

import React, { useMemo } from 'react'
import Link from 'next/link'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { ErrorMessage } from '@/components/shared/error-message'
import { useCurrentAffairsCatalog } from '@/hooks/use-current-affairs'
import { useCurrentAffairsUserData } from '@/hooks/use-current-affairs-progress'
import { useCaQuizAttempts } from '@/hooks/use-current-affairs-quiz'
import { useAppTheme } from '@/context/theme-context'
import { translateError } from '@/lib/errors/translate-error'
import { CA_MONTHS } from '@/lib/current-affairs/helpers'
import {
  CA_REVIEW_GRADES,
  addCaDays,
  dueQueue,
  formatCaReviewDate,
} from '@/lib/current-affairs/revision'
import {
  formatCaAccuracy,
  formatCaModeLabel,
  formatCaScore,
} from '@/lib/current-affairs/quiz'
import { getKolkataTodayString } from '@/lib/kolkata-date'

export function CaProgressView() {
  const { currentAccentColor } = useAppTheme()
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
  const {
    data: attemptsData,
    isLoading: attemptsLoading,
    isError: attemptsIsError,
    error: attemptsError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch: refetchAttempts,
  } = useCaQuizAttempts()

  const today = getKolkataTodayString()
  const topics = useMemo(() => catalog?.topics ?? [], [catalog])
  const subjects = useMemo(() => catalog?.subjects ?? [], [catalog])
  const progressMap = useMemo(() => userData?.progress ?? {}, [userData])
  const reviewsMap = useMemo(() => userData?.reviews ?? {}, [userData])
  const attempts = useMemo(
    () => attemptsData?.pages.flatMap((p) => p.attempts) ?? [],
    [attemptsData]
  )

  const stats = useMemo(() => {
    const total = topics.length || 1070
    let readCount = 0
    const readByMonth = new Map<number, number>()
    const totalByMonth = new Map<number, number>()
    const readBySubject = new Map<number, number>()
    const totalBySubject = new Map<number, number>()

    for (const topic of topics) {
      totalByMonth.set(topic.month, (totalByMonth.get(topic.month) ?? 0) + 1)
      totalBySubject.set(
        topic.subject_id,
        (totalBySubject.get(topic.subject_id) ?? 0) + 1
      )
      if (progressMap[topic.id]?.read_on) {
        readCount++
        readByMonth.set(topic.month, (readByMonth.get(topic.month) ?? 0) + 1)
        readBySubject.set(
          topic.subject_id,
          (readBySubject.get(topic.subject_id) ?? 0) + 1
        )
      }
    }

    const reviewRecords = Object.values(reviewsMap)
    const allEvents = reviewRecords.flatMap((r) => r.events)
    const due = dueQueue(reviewRecords, today)
    const overdueCount = due.filter((r) => r.due_on < today).length
    const revisedToday = allEvents.filter(([d]) => d === today).length
    const reviewedTopics = reviewRecords.filter(
      (r) => r.events.length > 0
    ).length
    const gradeCounts = CA_REVIEW_GRADES.map(
      (_, g) => allEvents.filter(([, grade]) => grade === g).length
    )
    const nextSevenDays = Array.from({ length: 7 }, (_, idx) => {
      const day = addCaDays(today, idx + 1)
      return {
        day,
        count: reviewRecords.filter((r) => r.due_on === day).length,
      }
    })

    const lastAttempt = attempts[0] ?? null

    return {
      total,
      readCount,
      pending: Math.max(0, total - readCount),
      coveragePct: total > 0 ? Math.round((readCount * 100) / total) : 0,
      readByMonth,
      totalByMonth,
      readBySubject,
      totalBySubject,
      reviewRecordsCount: reviewRecords.length,
      totalReviews: allEvents.length,
      revisedToday,
      dueCount: due.length,
      overdueCount,
      reviewedTopics,
      gradeCounts,
      nextSevenDays,
      lastAccuracyLabel: lastAttempt
        ? formatCaAccuracy(lastAttempt.accuracy_percent)
        : '—',
    }
  }, [topics, progressMap, reviewsMap, attempts, today])

  const isLoading = catalogLoading || userLoading || attemptsLoading
  const isError = catalogIsError || userIsError || attemptsIsError
  const translatedErr = isError
    ? translateError(
        catalogError ?? userError ?? attemptsError,
        'CurrentAffairsProgress'
      )
    : null

  return (
    <AppLayout>
      <div className="space-y-4 pt-1">
        {/* Page Header (.top pattern) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400 mb-1">
              Coverage & history
            </p>
            <h1 className="text-[clamp(26px,4vw,32px)] font-bold leading-tight tracking-[-0.02em] text-slate-900 dark:text-white">
              Current Affairs Progress
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/current-affairs/home"
              className="inline-flex items-center min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              Home
            </Link>
            <Link
              href="/current-affairs/quiz"
              className="inline-flex items-center min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              Mini Test
            </Link>
          </div>
        </div>

        {isLoading && (
          <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(min(195px,100%),1fr))] gap-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <GlassCard
                key={idx}
                className="rounded-[1.8rem] p-4 animate-pulse h-24"
              />
            ))}
          </div>
        )}

        {isError && translatedErr && (
          <ErrorMessage
            title={translatedErr.title}
            message={translatedErr.message}
            action={translatedErr.action}
            onRetry={() => {
              refetchCatalog()
              refetchUser()
              refetchAttempts()
            }}
          />
        )}

        {!isLoading && !isError && (
          <>
            {/* Top Summary Tiles (.tiles pattern) */}
            <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(min(195px,100%),1fr))] gap-3">
              <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Combined coverage
                </p>
                <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                  {stats.coveragePct}%
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {stats.readCount} of {stats.total} read
                </p>
              </GlassCard>

              <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pending
                </p>
                <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                  {stats.pending}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Jan–Nov topics
                </p>
              </GlassCard>

              <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Quiz attempts
                </p>
                <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                  {attempts.length}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {attempts.length > 0 ? 'Saved attempts' : 'No attempts yet'}
                </p>
              </GlassCard>

              <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Last accuracy
                </p>
                <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                  {stats.lastAccuracyLabel}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Latest mini test
                </p>
              </GlassCard>
            </div>

            {/* Review Stats */}
            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Revision
                </h2>
                <Link
                  href="/current-affairs/home"
                  className="text-sm font-semibold"
                  style={{ color: currentAccentColor }}
                >
                  Open revision queue
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(min(195px,100%),1fr))] gap-3">
                <GlassCardInner className="rounded-[1.8rem] p-3 sm:p-4 space-y-0.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Revised today
                  </p>
                  <p className="text-xl sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                    {stats.revisedToday}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {stats.totalReviews} total reviews
                  </p>
                </GlassCardInner>

                <GlassCardInner className="rounded-[1.8rem] p-3 sm:p-4 space-y-0.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Due now
                  </p>
                  <p className="text-xl sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                    {stats.dueCount}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {stats.overdueCount} overdue
                  </p>
                </GlassCardInner>

                <GlassCardInner className="rounded-[1.8rem] p-3 sm:p-4 space-y-0.5 col-span-2 sm:col-span-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Reviewed topics
                  </p>
                  <p className="text-xl sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                    {stats.reviewedTopics}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {Math.max(
                      0,
                      stats.reviewRecordsCount - stats.reviewedTopics
                    )}{' '}
                    never revised
                  </p>
                </GlassCardInner>
              </div>

              <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${
                      stats.reviewRecordsCount > 0
                        ? Math.round(
                            (stats.reviewedTopics * 100) /
                              stats.reviewRecordsCount
                          )
                        : 0
                    }%`,
                    backgroundColor: currentAccentColor,
                  }}
                />
              </div>

              <details className="text-sm text-slate-700 dark:text-slate-200">
                <summary
                  className="cursor-pointer font-semibold text-sm"
                  style={{ color: currentAccentColor }}
                >
                  Recall ratings and upcoming reviews
                </summary>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="divide-y divide-black/5 dark:divide-white/10">
                    {CA_REVIEW_GRADES.map((label, idx) => (
                      <div
                        key={label}
                        className="py-2 flex items-center justify-between text-xs sm:text-sm"
                      >
                        <span>{label}</span>
                        <span className="font-bold">
                          {stats.gradeCounts[idx]}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="divide-y divide-black/5 dark:divide-white/10">
                    <p className="pb-2 text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400">
                      Next seven days
                    </p>
                    {stats.nextSevenDays.map(({ day, count }) => (
                      <div
                        key={day}
                        className="py-2 flex items-center justify-between text-xs sm:text-sm"
                      >
                        <span>{formatCaReviewDate(day)}</span>
                        <span className="font-bold">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </details>
            </GlassCard>

            {/* Two-column Monthly & Subject Coverage */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-3">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Monthly coverage
                </h2>
                <div>
                  {CA_MONTHS.map((m) => {
                    const read = stats.readByMonth.get(m.month) ?? 0
                    const total = stats.totalByMonth.get(m.month) ?? 0
                    const pending = Math.max(0, total - read)
                    const pct =
                      total > 0 ? Math.round((read * 100) / total) : 0
                    return (
                      <div
                        key={m.month}
                        className="py-3 border-t border-black/5 dark:border-white/10 first:border-t-0 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {m.name}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {read} read · {pending} pending
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: currentAccentColor,
                            }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </GlassCard>

              <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-3">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Subject coverage
                </h2>
                <div>
                  {subjects.map((subject) => {
                    const read = stats.readBySubject.get(subject.id) ?? 0
                    const total = stats.totalBySubject.get(subject.id) ?? 0
                    const pending = Math.max(0, total - read)
                    const pct =
                      total > 0 ? Math.round((read * 100) / total) : 0
                    return (
                      <div
                        key={subject.id}
                        className="py-3 border-t border-black/5 dark:border-white/10 first:border-t-0 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {subject.name}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                            {read} read · {pending} pending
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: currentAccentColor,
                            }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </GlassCard>
            </div>

            {/* Attempt History */}
            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-3">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Attempt history
              </h2>
              {attempts.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No mini test attempts yet.
                </p>
              ) : (
                <div>
                  {attempts.map((attempt) => (
                    <div
                      key={attempt.id}
                      className="py-3 border-t border-black/5 dark:border-white/10 first:border-t-0 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {formatCaModeLabel(attempt.mode, attempt.month)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {attempt.finished_at
                            ? formatCaReviewDate(attempt.finished_at.slice(0, 10))
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 text-right">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {formatCaScore(attempt.score)} /{' '}
                          {attempt.question_count * 2}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 w-10">
                          {formatCaAccuracy(attempt.accuracy_percent)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {hasNextPage && (
                <button
                  type="button"
                  disabled={isFetchingNextPage}
                  onClick={() => fetchNextPage()}
                  className="min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  {isFetchingNextPage ? 'Loading…' : 'Load more'}
                </button>
              )}
            </GlassCard>
          </>
        )}
      </div>
    </AppLayout>
  )
}
