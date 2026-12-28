'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { ErrorMessage } from '@/components/shared/error-message'
import { useCurrentAffairsCatalog } from '@/hooks/use-current-affairs'
import { useAppTheme } from '@/context/theme-context'
import { translateError } from '@/lib/errors/translate-error'
import {
  buildCueOptions,
  cleanCaText,
  formatCaMonthYear,
  getAdjacentTopicsInSubject,
} from '@/lib/current-affairs/helpers'
import { cn } from '@/lib/utils'

export interface CaReaderViewProps {
  topicId: number
}

export function CaReaderView({ topicId }: CaReaderViewProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { data, isLoading, isError, error, refetch } = useCurrentAffairsCatalog()
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(
    null
  )

  const topics = useMemo(() => data?.topics ?? [], [data])
  const topic = useMemo(
    () => topics.find((t) => t.id === topicId) ?? null,
    [topics, topicId]
  )

  const { prev, next } = useMemo(
    () => getAdjacentTopicsInSubject(topics, topicId),
    [topics, topicId]
  )

  const cueOptions = useMemo(() => {
    if (!topic) return []
    return buildCueOptions(topic.cue, topic.id)
  }, [topic])

  const revealed = selectedOptionIndex !== null
  const translatedErr = isError
    ? translateError(error, 'CurrentAffairsReader')
    : null

  return (
    <AppLayout>
      <div className="space-y-5 max-w-3xl mx-auto">
        <div>
          <Link
            href="/current-affairs"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
          >
            <ArrowLeft className="size-4" />
            <span>Back to Current Affairs</span>
          </Link>
        </div>

        {/* Loading State */}
        {isLoading && (
          <GlassCard className="p-5 sm:p-7 space-y-4 animate-pulse">
            <div className="h-4 w-40 rounded bg-slate-300/60 dark:bg-white/10" />
            <div className="h-7 w-3/4 rounded bg-slate-300/60 dark:bg-white/10" />
            <div className="space-y-2 pt-2">
              <div className="h-3.5 w-full rounded bg-slate-200/60 dark:bg-white/5" />
              <div className="h-3.5 w-5/6 rounded bg-slate-200/60 dark:bg-white/5" />
              <div className="h-3.5 w-4/5 rounded bg-slate-200/60 dark:bg-white/5" />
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

        {/* Not Found */}
        {!isLoading && !isError && !topic && (
          <GlassCard className="p-6 sm:p-8 text-center space-y-3">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Topic not found
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              We could not find that current affairs topic.
            </p>
            <Link
              href="/current-affairs"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold shadow-sm"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              Browse Current Affairs
            </Link>
          </GlassCard>
        )}

        {/* Topic Content */}
        {!isLoading && !isError && topic && (
          <>
            <GlassCard className="p-5 sm:p-7 space-y-5">
              {/* Meta badges */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span
                  className="px-2.5 py-1 rounded-xl"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  {formatCaMonthYear(topic.month, topic.year)}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                  {topic.subject}
                </span>
                {topic.source_page !== null && (
                  <span className="text-slate-500 dark:text-slate-400 font-medium">
                    Source page p. {topic.source_page}
                  </span>
                )}
              </div>

              {/* Title */}
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-pre-line break-words">
                {cleanCaText(topic.title)}
              </h1>

              {/* Facts */}
              <div className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Key Facts
                </h2>
                <ul className="list-disc pl-5 space-y-2 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                  {topic.facts.map((fact, idx) => (
                    <li key={idx} className="whitespace-pre-line break-words">
                      {cleanCaText(fact)}
                    </li>
                  ))}
                </ul>
              </div>
            </GlassCard>

            {/* Cue Question Card (unscored in Phase 1) */}
            {topic.cue.prompt && (
              <GlassCard className="p-5 sm:p-7 space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Quick Check
                </h2>
                <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white whitespace-pre-line break-words">
                  {cleanCaText(topic.cue.prompt)}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {cueOptions.map((option) => {
                    const isSelected = selectedOptionIndex === option.index
                    const showCorrect = revealed && option.isCorrect
                    const showWrong = revealed && isSelected && !option.isCorrect

                    return (
                      <button
                        key={option.index}
                        type="button"
                        onClick={() => setSelectedOptionIndex(option.index)}
                        className={cn(
                          'w-full text-left px-4 py-3 rounded-2xl border text-sm font-medium transition-all flex items-center justify-between gap-2 cursor-pointer',
                          !revealed &&
                            'border-white/70 dark:border-white/10 bg-white/70 dark:bg-white/[0.05] text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-white/10 active:scale-[0.99]',
                          showCorrect &&
                            'border-emerald-500/70 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold',
                          showWrong &&
                            'border-red-500/70 bg-red-50/90 dark:bg-red-950/40 text-red-900 dark:text-red-200',
                          revealed &&
                            !showCorrect &&
                            !showWrong &&
                            'border-white/50 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400'
                        )}
                      >
                        <span className="whitespace-pre-line break-words">
                          {cleanCaText(option.text)}
                        </span>
                        {showCorrect && (
                          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        )}
                        {showWrong && (
                          <XCircle className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                        )}
                      </button>
                    )
                  })}
                </div>

                {revealed && (
                  <div className="rounded-2xl p-4 bg-black/[0.03] dark:bg-white/[0.05] border border-black/5 dark:border-white/10 text-sm text-slate-700 dark:text-slate-200 space-y-1">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Answer: {cleanCaText(topic.cue.answer)}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                      {cleanCaText(topic.cue.prompt)}{' '}
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {cleanCaText(topic.cue.answer)}
                      </span>
                      .
                    </p>
                  </div>
                )}
              </GlassCard>
            )}

            {/* Previous / Next within the same subject */}
            <div className="flex items-center justify-between gap-3">
              {prev ? (
                <Link
                  href={`/current-affairs/${prev.id}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold bg-white/80 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-white/10 transition-all max-w-[48%] min-w-0"
                >
                  <ArrowLeft className="size-4 shrink-0" />
                  <span className="truncate">Previous</span>
                </Link>
              ) : (
                <span />
              )}

              {next ? (
                <Link
                  href={`/current-affairs/${next.id}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold shadow-sm transition-all max-w-[48%] min-w-0"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  <span className="truncate">Next</span>
                  <ArrowRight className="size-4 shrink-0" />
                </Link>
              ) : (
                <span />
              )}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  )
}
