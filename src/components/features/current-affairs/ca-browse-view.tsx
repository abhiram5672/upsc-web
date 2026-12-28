'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ChevronRight,
  Search,
  X,
  Calendar,
  BookOpen,
  FileText,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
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

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* Page Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Current Affairs
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isLoading && !isError && (
              <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mr-1">
                {topics.length} topics · Jan–Nov 2026
              </span>
            )}
            <Link
              href="/current-affairs/home"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition-all"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              Home
            </Link>
            <Link
              href="/current-affairs/quiz"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              Mini Test
            </Link>
            <Link
              href="/current-affairs/progress"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              Progress
            </Link>
          </div>
        </div>

        {/* Search Box */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title or subject..."
            aria-label="Search current affairs by title or subject"
            className="w-full pl-10 pr-10 py-2.5 rounded-2xl text-sm bg-white/80 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)] backdrop-blur-md transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <GlassCard
                key={idx}
                className="p-4 sm:p-5 animate-pulse"
              >
                <div className="h-4 w-24 rounded bg-slate-300/60 dark:bg-white/10 mb-3" />
                <div className="h-3 w-16 rounded bg-slate-200/60 dark:bg-white/5" />
              </GlassCard>
            ))}
          </div>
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

        {/* Content */}
        {!isLoading && !isError && (
          <>
            {isSearching ? (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                  {searchResults.length}{' '}
                  {searchResults.length === 1 ? 'result' : 'results'} for &ldquo;
                  {trimmedQuery}&rdquo;
                </p>

                {searchResults.length === 0 ? (
                  <GlassCard className="p-8 text-center">
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      No matching topics found.
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Try another keyword from a topic title or subject name.
                    </p>
                  </GlassCard>
                ) : (
                  <div className="space-y-2.5">
                    {searchResults.map((topic) => (
                      <Link
                        key={topic.id}
                        href={`/current-affairs/${topic.id}`}
                        className="block group"
                      >
                        <GlassCard className="p-4 flex items-center justify-between gap-3 transition-all hover:bg-white/90 dark:hover:bg-white/[0.09] active:scale-[0.99]">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white whitespace-pre-line break-words">
                              {cleanCaText(topic.title)}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span>{formatCaMonthYear(topic.month, topic.year)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{topic.subject}</span>
                            </div>
                          </div>
                          <ChevronRight className="size-4 shrink-0 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
                        </GlassCard>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : selectedMonth === null ? (
              /* Level 1: Month Cards */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {CA_MONTHS.map((m) => {
                  const count = monthCounts.total.get(m.month) ?? 0
                  const readCount = monthCounts.read.get(m.month) ?? 0
                  return (
                    <button
                      key={m.month}
                      type="button"
                      onClick={() => handleSelectMonth(m.month)}
                      className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] rounded-3xl"
                    >
                      <GlassCard className="p-4 sm:p-5 h-full flex items-center justify-between gap-3 transition-all hover:bg-white/90 dark:hover:bg-white/[0.09] active:scale-[0.98]">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className="size-10 rounded-2xl flex items-center justify-center shrink-0 shadow-xs"
                            style={{
                              backgroundColor: `${currentAccentColor}1A`,
                              color: currentAccentColor,
                            }}
                          >
                            <Calendar className="size-5" />
                          </div>
                          <div className="min-w-0">
                            <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                              {m.name} 2026
                            </h2>
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                              {readCount} / {count} read
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
                      </GlassCard>
                    </button>
                  )
                })}
              </div>
            ) : selectedSubjectId === null ? (
              /* Level 2: Subject Cards inside Selected Month */
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleBackToMonths}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all cursor-pointer"
                  >
                    <ArrowLeft className="size-4" />
                    <span>All months</span>
                  </button>
                  <span
                    className="text-xs sm:text-sm font-bold px-2.5 py-1 rounded-xl"
                    style={{
                      backgroundColor: currentAccentColor,
                      color: currentAccentForeground,
                    }}
                  >
                    {formatCaMonthYear(selectedMonth, 2026)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {subjectCardsForMonth.map(({ subject, count, readCount }) => (
                    <button
                      key={subject.id}
                      type="button"
                      onClick={() => setSelectedSubjectId(subject.id)}
                      className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] rounded-3xl"
                    >
                      <GlassCard className="p-4 sm:p-5 h-full flex items-center justify-between gap-3 transition-all hover:bg-white/90 dark:hover:bg-white/[0.09] active:scale-[0.98]">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className="size-10 rounded-2xl flex items-center justify-center shrink-0 shadow-xs"
                            style={{
                              backgroundColor: `${currentAccentColor}1A`,
                              color: currentAccentColor,
                            }}
                          >
                            <BookOpen className="size-5" />
                          </div>
                          <div className="min-w-0">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white break-words">
                              {subject.name}
                            </h2>
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                              {readCount} / {count} read
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
                      </GlassCard>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Level 3: Topic List inside Selected Month + Subject */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBackToSubjects}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all cursor-pointer"
                  >
                    <ArrowLeft className="size-4" />
                    <span>{formatCaMonthYear(selectedMonth, 2026)}</span>
                  </button>
                  {selectedSubject && (
                    <span
                      className="text-xs sm:text-sm font-bold px-2.5 py-1 rounded-xl"
                      style={{
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }}
                    >
                      {selectedSubject.name}
                    </span>
                  )}
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    ({topicsForSelection.length})
                  </span>
                </div>

                <div className="space-y-2.5">
                  {topicsForSelection.map((topic) => (
                    <Link
                      key={topic.id}
                      href={`/current-affairs/${topic.id}`}
                      className="block group"
                    >
                      <GlassCard className="p-4 flex items-center justify-between gap-3 transition-all hover:bg-white/90 dark:hover:bg-white/[0.09] active:scale-[0.99]">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div
                            className="size-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                            style={{
                              backgroundColor: `${currentAccentColor}1A`,
                              color: currentAccentColor,
                            }}
                          >
                            <FileText className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white whitespace-pre-line break-words">
                              {cleanCaText(topic.title)}
                            </p>
                            {topic.source_page !== null && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Source page p. {topic.source_page}
                              </p>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform group-hover:translate-x-0.5" />
                      </GlassCard>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  )
}
