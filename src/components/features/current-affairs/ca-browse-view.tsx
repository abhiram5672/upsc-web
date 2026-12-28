'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Search,
  X,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { ErrorMessage } from '@/components/shared/error-message'
import { useCurrentAffairsCatalog } from '@/hooks/use-current-affairs'
import { useCurrentAffairsUserData } from '@/hooks/use-current-affairs-progress'
import { useAppTheme } from '@/context/theme-context'
import { translateError } from '@/lib/errors/translate-error'
import {
  CA_MONTHS,
  cleanCaText,
  formatCaMonthYear,
  searchCaTopics,
} from '@/lib/current-affairs/helpers'
import type { CaTopic } from '@/lib/current-affairs/types'

export function CaBrowseView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { data, isLoading, isError, error, refetch } = useCurrentAffairsCatalog()
  const { data: userData } = useCurrentAffairsUserData()

  const [selectedMonth, setSelectedMonth] = useState<number | null>(null)
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const topics = useMemo(() => data?.topics ?? [], [data])
  const subjects = useMemo(() => data?.subjects ?? [], [data])
  const progressMap = useMemo(() => userData?.progress ?? {}, [userData])

  const trimmedQuery = searchQuery.trim()
  const isSearching = trimmedQuery.length > 0

  const searchResults = useMemo(() => {
    if (!isSearching) return []
    return searchCaTopics(topics, searchQuery)
  }, [topics, searchQuery, isSearching])

  const monthCounts = useMemo(() => {
    const counts = new Map<number, number>()
    const readCounts = new Map<number, number>()
    for (const topic of topics) {
      counts.set(topic.month, (counts.get(topic.month) ?? 0) + 1)
      if (progressMap[topic.id]?.read_on) {
        readCounts.set(topic.month, (readCounts.get(topic.month) ?? 0) + 1)
      }
    }
    return { total: counts, read: readCounts }
  }, [topics, progressMap])

  const totalRead = useMemo(
    () => topics.filter((t) => Boolean(progressMap[t.id]?.read_on)).length,
    [topics, progressMap]
  )

  const subjectCardsForMonth = useMemo(() => {
    if (selectedMonth === null) return []
    const counts = new Map<number, number>()
    const readCounts = new Map<number, number>()
    for (const topic of topics) {
      if (topic.month === selectedMonth) {
        counts.set(topic.subject_id, (counts.get(topic.subject_id) ?? 0) + 1)
        if (progressMap[topic.id]?.read_on) {
          readCounts.set(
            topic.subject_id,
            (readCounts.get(topic.subject_id) ?? 0) + 1
          )
        }
      }
    }
    return subjects
      .filter((s) => (counts.get(s.id) ?? 0) > 0)
      .map((s) => ({
        subject: s,
        count: counts.get(s.id) ?? 0,
        readCount: readCounts.get(s.id) ?? 0,
      }))
  }, [topics, subjects, selectedMonth, progressMap])

  const topicsForSelection = useMemo<CaTopic[]>(() => {
    if (selectedMonth === null || selectedSubjectId === null) return []
    return topics
      .filter(
        (t) => t.month === selectedMonth && t.subject_id === selectedSubjectId
      )
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
  }, [topics, selectedMonth, selectedSubjectId])

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId]
  )

  const handleSelectMonth = (month: number) => {
    setSelectedMonth(month)
    setSelectedSubjectId(null)
  }

  const handleBackToMonths = () => {
    setSelectedMonth(null)
    setSelectedSubjectId(null)
  }

  const handleBackToSubjects = () => {
    setSelectedSubjectId(null)
  }

  const translatedErr = isError
    ? translateError(error, 'CurrentAffairsCatalog')
    : null

  const renderTopicRow = (topic: CaTopic) => {
    const p = progressMap[topic.id]
    const isRead = Boolean(p?.read_on)
    const isSaved = Boolean(p?.saved)

    return (
      <Link
        key={topic.id}
        href={`/current-affairs/${topic.id}`}
        className="flex items-center gap-3 py-3.5 px-1.5 border-t border-black/5 dark:border-white/10 first:border-t-0 hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors group"
      >
        <span
          className="size-8 sm:size-10 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold"
          style={{
            backgroundColor: `${currentAccentColor}1A`,
            color: currentAccentColor,
          }}
        >
          {isRead ? <Check className="size-4" /> : topic.sort_order}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white whitespace-pre-line break-words">
            {cleanCaText(topic.title)}
          </span>
          <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {topic.subject} · {formatCaMonthYear(topic.month, topic.year)}
            {topic.source_page !== null ? ` · p. ${topic.source_page}` : ''}
          </span>
        </span>

        <span className="shrink-0 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white">
          {isSaved && (
            <Bookmark
              className="size-3.5 fill-current"
              style={{ color: currentAccentColor }}
            />
          )}
          <span>{isRead ? 'Read' : 'Open'}</span>
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
    )
  }

  return (
    <AppLayout>
      <div className="space-y-4">
        {/* Page Header (.top pattern) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400 mb-1">
              2026 · Prelims Precise
            </p>
            <h1 className="text-[clamp(26px,4vw,32px)] font-bold leading-tight tracking-[-0.02em] text-slate-900 dark:text-white">
              Current Affairs
            </h1>
          </div>

          <div className="relative w-full sm:max-w-[300px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or subject…"
              aria-label="Search current affairs by title or subject"
              className="w-full min-h-[42px] pl-10 pr-10 py-2 rounded-2xl text-sm bg-white/80 dark:bg-white/[0.06] border-[1.2px] border-white/70 dark:border-white/14 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>

        {/* Sub-page links */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/current-affairs/home"
            className="inline-flex items-center justify-center min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm transition-all active:scale-[0.98]"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            Home
          </Link>
          <Link
            href="/current-affairs/quiz"
            className="inline-flex items-center justify-center min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
          >
            Mini Test
          </Link>
          <Link
            href="/current-affairs/progress"
            className="inline-flex items-center justify-center min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
          >
            Progress
          </Link>
        </div>

        {/* Loading State */}
        {isLoading && (
          <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6">
            <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(min(195px,100%),1fr))] gap-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <GlassCardInner
                  key={idx}
                  className="rounded-[1.8rem] p-3 sm:p-4 animate-pulse h-28"
                />
              ))}
            </div>
          </GlassCard>
        )}

        {/* Error State */}
        {isError && translatedErr && (
          <ErrorMessage
            title={translatedErr.title}
            message={translatedErr.message}
            action={translatedErr.action}
            onRetry={() => refetch()}
          />
        )}

        {/* Main Content */}
        {!isLoading && !isError && (
          <>
            {isSearching ? (
              <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
                    Search results · {searchResults.length}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-sm font-medium cursor-pointer"
                    style={{ color: currentAccentColor }}
                  >
                    Clear search
                  </button>
                </div>

                {searchResults.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                    No matching topics. Try another keyword from a topic title or subject name.
                  </p>
                ) : (
                  <div>{searchResults.map(renderTopicRow)}</div>
                )}
              </GlassCard>
            ) : selectedMonth === null ? (
              /* Level 1: Month Cards Grid */
              <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: `${currentAccentColor}14`,
                      color: currentAccentColor,
                    }}
                  >
                    <Calendar className="size-3.5" />
                    Jan–Nov 2026
                  </span>
                  <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {totalRead} of {topics.length} read · {Math.max(0, topics.length - totalRead)} pending
                  </span>
                </div>

                <div>
                  <h2 className="text-lg sm:text-[22px] font-semibold text-slate-900 dark:text-white">
                    Choose a month
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Choose a month to see its subjects.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(min(195px,100%),1fr))] gap-3">
                  {CA_MONTHS.map((m) => {
                    const count = monthCounts.total.get(m.month) ?? 0
                    const readCount = monthCounts.read.get(m.month) ?? 0
                    const pct =
                      count > 0 ? Math.round((readCount * 100) / count) : 0
                    const pending = Math.max(0, count - readCount)

                    return (
                      <button
                        key={m.month}
                        type="button"
                        onClick={() => handleSelectMonth(m.month)}
                        className="text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] rounded-[1.8rem] group"
                      >
                        <GlassCardInner className="rounded-[1.8rem] p-3 sm:p-4 h-full hover:bg-white/75 dark:hover:bg-white/[0.08] transition-colors">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="size-9 sm:size-10 rounded-full flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: `${currentAccentColor}1A`,
                                color: currentAccentColor,
                              }}
                            >
                              <Calendar className="size-4 sm:size-5" />
                            </span>
                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              {pct}%
                            </span>
                          </div>

                          <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white mt-3">
                            {m.name} 2026
                          </h3>

                          <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden my-2.5">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: currentAccentColor,
                              }}
                            />
                          </div>

                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {readCount} / {count} read ·{' '}
                            {pending === 0 ? 'Complete' : `${pending} pending`}
                          </p>
                        </GlassCardInner>
                      </button>
                    )
                  })}
                </div>
              </GlassCard>
            ) : selectedSubjectId === null ? (
              /* Level 2: Subject Rows inside Selected Month */
              <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleBackToMonths}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
                    style={{ color: currentAccentColor }}
                  >
                    <ArrowLeft className="size-4" />
                    <span>All months</span>
                  </button>
                  <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {monthCounts.read.get(selectedMonth) ?? 0} of{' '}
                    {monthCounts.total.get(selectedMonth) ?? 0} read
                  </span>
                </div>

                <div>
                  <h2 className="text-lg sm:text-[22px] font-semibold text-slate-900 dark:text-white">
                    {formatCaMonthYear(selectedMonth, 2026)}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Choose a subject to browse its topics.
                  </p>
                </div>

                <div>
                  {subjectCardsForMonth.map(({ subject, count, readCount }) => {
                    const pct =
                      count > 0 ? Math.round((readCount * 100) / count) : 0
                    const pending = Math.max(0, count - readCount)

                    return (
                      <button
                        key={subject.id}
                        type="button"
                        onClick={() => setSelectedSubjectId(subject.id)}
                        className="w-full text-left flex items-center gap-3 py-3.5 px-1.5 border-t border-black/5 dark:border-white/10 first:border-t-0 hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors cursor-pointer group"
                      >
                        <span
                          className="size-8 sm:size-10 rounded-full flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${currentAccentColor}1A`,
                            color: currentAccentColor,
                          }}
                        >
                          <BookOpen className="size-4 sm:size-5" />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white break-words">
                            {subject.name}
                          </span>
                          <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {readCount} / {count} read ·{' '}
                            {pending === 0 ? 'Complete' : `${pending} pending`}
                          </span>
                          <span className="block h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden mt-2 max-w-[260px]">
                            <span
                              className="block h-full rounded-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: currentAccentColor,
                              }}
                            />
                          </span>
                        </span>

                        <span className="shrink-0 flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white">
                          <span>{pct}%</span>
                          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </GlassCard>
            ) : (
              /* Level 3: Topic Rows inside Selected Month + Subject */
              <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleBackToSubjects}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
                    style={{ color: currentAccentColor }}
                  >
                    <ArrowLeft className="size-4" />
                    <span>{formatCaMonthYear(selectedMonth, 2026)}</span>
                  </button>
                  <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {topicsForSelection.length}{' '}
                    {topicsForSelection.length === 1 ? 'topic' : 'topics'}
                  </span>
                </div>

                {selectedSubject && (
                  <h2 className="text-lg sm:text-[22px] font-semibold text-slate-900 dark:text-white">
                    {selectedSubject.name}
                  </h2>
                )}

                <div>{topicsForSelection.map(renderTopicRow)}</div>
              </GlassCard>
            )}
          </>
        )}
      </div>
    </AppLayout>
  )
}
