'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  HelpCircle,
  Link2,
  Lightbulb,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import {
  buildReviewItems,
  filterReviewItems,
  formatElapsed,
  wrongQuestionNumbers,
} from '@/lib/quiz/build-quiz'
import type { AnswerLetter, QuizQuestion, QuizReviewFilter } from '@/lib/quiz/types'
import { cn } from '@/lib/utils'

export interface QuizReviewProps {
  title: string
  questions: QuizQuestion[]
  userAnswers: Record<string, AnswerLetter>
  secondsTaken?: number | null
  onBack: () => void
  onRetake: () => void
  onRedoWrong: (wrongNums: number[]) => void
}

export function QuizReview({
  title,
  questions,
  userAnswers,
  secondsTaken = null,
  onBack,
  onRetake,
  onRedoWrong,
}: QuizReviewProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [filter, setFilter] = useState<QuizReviewFilter>('all')
  const [currentIndex, setCurrentIndex] = useState(0)

  const allItems = useMemo(
    () => buildReviewItems(questions, userAnswers),
    [questions, userAnswers]
  )
  const hasAnyKey = useMemo(
    () => questions.some((q) => q.answer !== null),
    [questions]
  )
  const counts = useMemo(() => {
    const answered = allItems.filter((i) => i.userAnswer !== null).length
    const correct = allItems.filter((i) => i.status === 'correct').length
    const unanswered = hasAnyKey
      ? allItems.filter((i) => i.status === 'unanswered').length
      : allItems.filter((i) => i.userAnswer === null).length
    const noKey = allItems.filter((i) => i.status === 'no_key').length
    return { answered, correct, unanswered, noKey }
  }, [allItems, hasAnyKey])
  const wrongNums = useMemo(
    () => wrongQuestionNumbers(questions, userAnswers),
    [questions, userAnswers]
  )
  const visibleItems = useMemo(
    () => filterReviewItems(allItems, filter),
    [allItems, filter]
  )

  const safeIndex =
    visibleItems.length === 0 ? 0 : Math.min(currentIndex, visibleItems.length - 1)
  const currentItem = visibleItems[safeIndex] ?? null

  const handleFilterChange = (next: QuizReviewFilter) => {
    setFilter(next)
    setCurrentIndex(0)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setCurrentIndex((i) => Math.max(0, i - 1))
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        setCurrentIndex((i) => Math.min(Math.max(0, visibleItems.length - 1), i + 1))
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [visibleItems.length])

  const explanation = currentItem?.question.explanation ?? null
  const showNoKey = hasAnyKey && counts.noKey > 0

  return (
    <div className="space-y-[24px] min-w-0 w-full overflow-x-clip">
      {/* Header: single row on desktop (title left, actions right); actions wrap below title under 640px */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
        <div className="min-w-0 flex-1">
          <h2 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight truncate sm:whitespace-normal sm:line-clamp-2 break-words">
            {title}
          </h2>
          <p className="text-[13px] font-normal text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
            {hasAnyKey
              ? 'Review each question and explanation.'
              : 'Review your responses.'}
            {secondsTaken !== null ? ` · Time taken: ${formatElapsed(secondsTaken)}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {wrongNums.length > 0 && (
            <button
              type="button"
              onClick={() => onRedoWrong(wrongNums)}
              className="h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 hover:bg-red-500/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="size-3.5 shrink-0" />
              <span>Redo wrong only · {wrongNums.length}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRetake}
            className="h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            <RotateCcw className="size-3.5 shrink-0" />
            <span>Redo all</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="size-3.5 shrink-0" />
            <span>Back to Try Again</span>
          </button>
        </div>
      </div>

      {/* Summary strip: single GlassCard, counts only (no score percentage) */}
      <GlassCard className="px-4 py-4 sm:px-6 sm:py-5 min-w-0">
        <div
          className={cn(
            'grid gap-y-4 gap-x-2 text-center',
            hasAnyKey
              ? showNoKey
                ? 'grid-cols-2 sm:grid-cols-4'
                : 'grid-cols-3'
              : 'grid-cols-2'
          )}
        >
          {hasAnyKey ? (
            <>
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
                  Correct
                </p>
                <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {counts.correct}
                </p>
              </div>

              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
                  Wrong
                </p>
                <p className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
                  {wrongNums.length}
                </p>
              </div>

              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
                  Unanswered
                </p>
                <p className="text-xl sm:text-2xl font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                  {counts.unanswered}
                </p>
              </div>

              {showNoKey && (
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
                    No key
                  </p>
                  <p className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                    {counts.noKey}
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
                  Answered
                </p>
                <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {counts.answered}
                </p>
              </div>

              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
                  Unanswered
                </p>
                <p className="text-xl sm:text-2xl font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                  {counts.unanswered}
                </p>
              </div>
            </>
          )}
        </div>
      </GlassCard>

      {/* Filter and legend: one row (toggle left, legend right); wraps underneath on phones */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/60 dark:bg-white/5 border border-black/5 dark:border-white/10 self-start">
          <button
            type="button"
            onClick={() => handleFilterChange('all')}
            className={cn(
              'h-[36px] px-3.5 rounded-xl text-[13px] font-semibold transition-all cursor-pointer inline-flex items-center gap-2 whitespace-nowrap',
              filter !== 'all' &&
                'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            )}
            style={
              filter === 'all'
                ? {
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }
                : undefined
            }
          >
            <span>All</span>
            <span
              className={cn(
                'px-2 py-0.5 rounded-full text-[12px] font-semibold tabular-nums',
                filter === 'all'
                  ? 'bg-black/20 text-white'
                  : 'bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-400'
              )}
            >
              {allItems.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleFilterChange('wrong')}
            className={cn(
              'h-[36px] px-3.5 rounded-xl text-[13px] font-semibold transition-all cursor-pointer inline-flex items-center gap-2 whitespace-nowrap',
              filter === 'wrong'
                ? 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            <span>Wrong</span>
            <span
              className={cn(
                'px-2 py-0.5 rounded-full text-[12px] font-semibold tabular-nums',
                filter === 'wrong'
                  ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                  : 'bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-400'
              )}
            >
              {wrongNums.length}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold">
          {hasAnyKey ? (
            <>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                Correct
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-600 dark:text-red-400">
                Wrong
              </span>
              {showNoKey && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  No key
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                Unanswered
              </span>
            </>
          ) : (
            <>
              <span className="px-2.5 py-0.5 rounded-full bg-black/15 dark:bg-white/20 text-slate-800 dark:text-slate-100">
                Answered
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                Unanswered
              </span>
            </>
          )}
        </div>
      </div>

      {/* Main content grid: minmax(0,1fr) prevents sideways overflow at 375/768/1280px */}
      {!currentItem ? (
        <GlassCard className="p-[24px] sm:p-8 text-center space-y-2">
          <div className="size-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="size-6" />
          </div>
          <p className="text-[16px] font-semibold text-slate-900 dark:text-white">
            No wrong answers to review
          </p>
          <p className="text-[14px] text-slate-500 dark:text-slate-400">
            Unanswered questions are excluded from Wrong. Switch to All to inspect every question.
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-[20px] items-start min-w-0">
          {/* Question card (renders ONLY the current question) */}
          <GlassCard
            className={cn(
              'p-[20px] sm:p-7 space-y-5 min-w-0 border-l-4',
              currentItem.status === 'correct' && 'border-l-emerald-500',
              currentItem.status === 'wrong' && 'border-l-red-500',
              currentItem.status === 'no_key' && hasAnyKey && 'border-l-amber-500',
              (currentItem.status === 'unanswered' ||
                (currentItem.status === 'no_key' && !hasAnyKey)) &&
                'border-l-slate-400/60 dark:border-l-white/25'
            )}
            style={{ borderLeftWidth: '4px' }}
          >
            {/* Single row: Q{n} + one status chip on left, {n} / {total} on right */}
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-black/5 dark:border-white/10 min-w-0">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span
                  className="inline-flex items-center px-2.5 py-1 rounded-full text-[13px] font-semibold tabular-nums shrink-0"
                  style={{
                    backgroundColor: `${currentAccentColor}1A`,
                    color: currentAccentColor,
                  }}
                >
                  Q{currentItem.question.number}
                </span>
                {currentItem.status === 'correct' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 className="size-3.5" />
                    Correct
                  </span>
                )}
                {currentItem.status === 'wrong' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-semibold bg-red-500/15 text-red-600 dark:text-red-400 shrink-0">
                    <XCircle className="size-3.5" />
                    Wrong
                  </span>
                )}
                {currentItem.status === 'unanswered' && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[13px] font-semibold bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300 shrink-0">
                    Unanswered
                  </span>
                )}
                {currentItem.status === 'no_key' && hasAnyKey && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                    <HelpCircle className="size-3.5" />
                    No key
                  </span>
                )}
              </div>
              <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                {safeIndex + 1} / {visibleItems.length}
              </span>
            </div>

            {/* Question stem */}
            <div className="space-y-3 min-w-0">
              {currentItem.question.text.split('\n').map((para, idx) => (
                <p
                  key={idx}
                  className="text-[15px] sm:text-[16px] leading-relaxed font-medium text-slate-900 dark:text-white whitespace-pre-wrap break-words"
                >
                  {para}
                </p>
              ))}
            </div>

            {/* Option rows matching QuizRunner fixed-width left badge + min-w-0 flex-1 text */}
            <div className="space-y-[12px] min-w-0">
              {currentItem.question.options.map((option) => {
                const upper = option.key.toUpperCase() as AnswerLetter
                const isCorrectOption = currentItem.question.answer === upper
                const isUserPick = currentItem.userAnswer === upper
                const isWrongPick =
                  currentItem.question.answer !== null && isUserPick && !isCorrectOption
                const isNeutralPick =
                  currentItem.question.answer === null && isUserPick

                return (
                  <div
                    key={option.key}
                    className={cn(
                      'w-full p-4 rounded-2xl border-[1.2px] flex items-start gap-3 min-w-0',
                      isCorrectOption
                        ? 'border-emerald-500/35 bg-emerald-500/10'
                        : isWrongPick
                        ? 'border-red-500/35 bg-red-500/10'
                        : !isNeutralPick &&
                          'border-black/5 dark:border-white/10 bg-white/45 dark:bg-white/[0.04]'
                    )}
                    style={
                      isNeutralPick
                        ? {
                            backgroundColor: `${currentAccentColor}1A`,
                            borderColor: currentAccentColor,
                            borderWidth: '1.2px',
                          }
                        : { borderWidth: '1.2px' }
                    }
                  >
                    <span
                      className={cn(
                        'w-8 h-7 rounded-lg text-[13px] font-semibold flex items-center justify-center shrink-0 tabular-nums',
                        isCorrectOption
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : isWrongPick
                          ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                          : !isNeutralPick &&
                            'bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                      )}
                      style={
                        isNeutralPick
                          ? {
                              backgroundColor: currentAccentColor,
                              color: currentAccentForeground,
                            }
                          : undefined
                      }
                    >
                      ({option.key})
                    </span>
                    <p className="text-[14px] sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-100 break-words min-w-0 flex-1">
                      {option.text}
                    </p>
                  </div>
                )
              })}
            </div>

            {/* Single-line answer summary below options */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-medium pt-1">
              <span className="text-slate-600 dark:text-slate-300">
                Your answer:{' '}
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {currentItem.userAnswer ?? 'None'}
                </strong>
              </span>
              {hasAnyKey && (
                <span className="text-slate-600 dark:text-slate-300">
                  Correct:{' '}
                  <strong className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {currentItem.question.answer ?? 'Not in key'}
                  </strong>
                </span>
              )}
            </div>

            {/* Explanation card — sections in prototype order */}
            {explanation && (
              <GlassCardInner className="p-4 sm:p-5 space-y-4 min-w-0">
                <div className="space-y-1 pb-3 border-b border-black/5 dark:border-white/10">
                  <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                    Explanation
                  </h3>
                  {explanation.headline && (
                    <p className="text-[15px] font-semibold text-slate-900 dark:text-white break-words pt-1">
                      {explanation.headline}
                    </p>
                  )}
                  {explanation.topic && (
                    <p className="text-[13px] font-medium text-slate-500 dark:text-slate-400 break-words">
                      {explanation.topic}
                    </p>
                  )}
                </div>

                {explanation.strategy && (
                  <div className="space-y-1">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <Compass className="size-3.5 shrink-0" />
                      Strategy
                    </p>
                    <p className="text-[14px] leading-relaxed text-slate-700 dark:text-slate-200 break-words">
                      {explanation.strategy}
                    </p>
                  </div>
                )}

                {explanation.background && (
                  <div className="space-y-1">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                      <BookOpen className="size-3.5 shrink-0" />
                      Background
                    </p>
                    <p className="text-[14px] leading-relaxed text-slate-700 dark:text-slate-200 break-words">
                      {explanation.background}
                    </p>
                  </div>
                )}

                {explanation.verdicts.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <Lightbulb className="size-3.5 shrink-0" />
                      Option &amp; statement check
                    </p>
                    <div className="space-y-2">
                      {explanation.verdicts.map((v, idx) => (
                        <div
                          key={`${v.label}-${idx}`}
                          className={cn(
                            'p-3 rounded-xl border text-[13px] sm:text-[14px] leading-relaxed break-words',
                            v.correct === true
                              ? 'bg-emerald-500/10 border-emerald-500/20 text-slate-800 dark:text-slate-100'
                              : v.correct === false
                              ? 'bg-red-500/10 border-red-500/20 text-slate-800 dark:text-slate-100'
                              : 'bg-black/5 dark:bg-white/5 border-black/5 dark:border-white/10 text-slate-800 dark:text-slate-100'
                          )}
                        >
                          <span className="font-semibold mr-1.5">{v.label}</span>
                          <span
                            className={cn(
                              'inline-block text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full mr-2 align-middle',
                              v.correct === true
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : v.correct === false
                                ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                : 'bg-black/10 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            )}
                          >
                            {v.verdict}
                          </span>
                          <span>{v.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {explanation.pyq && (
                  <div className="space-y-1 pt-3 border-t border-black/5 dark:border-white/10">
                    <p
                      className="text-[12px] font-semibold uppercase tracking-[0.08em] flex items-center gap-1.5"
                      style={{ color: currentAccentColor }}
                    >
                      <Link2 className="size-3.5 shrink-0" />
                      PYQ link
                    </p>
                    <p className="text-[13px] sm:text-[14px] leading-relaxed text-slate-600 dark:text-slate-300 break-words">
                      {explanation.pyq}
                    </p>
                  </div>
                )}

                {explanation.sources && (
                  <div className="space-y-1 pt-3 border-t border-black/5 dark:border-white/10">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
                      Sources
                    </p>
                    <p className="text-[13px] leading-relaxed text-slate-500 dark:text-slate-400 break-words">
                      {explanation.sources}
                    </p>
                  </div>
                )}
              </GlassCardInner>
            )}

            {/* Prev / Next footer */}
            <div className="flex items-center justify-between gap-3 pt-4 border-t border-black/5 dark:border-white/10">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="size-4" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                disabled={safeIndex >= visibleItems.length - 1}
                onClick={() =>
                  setCurrentIndex((i) => Math.min(visibleItems.length - 1, i + 1))
                }
                className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 shadow-sm hover:opacity-95 active:scale-95 transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                <span>Next</span>
                <ChevronRight className="size-4" />
              </button>
            </div>
          </GlassCard>

          {/* Sticky side question number grid: fixed 5 equal columns at all breakpoints */}
          <aside className="min-w-0 lg:sticky lg:top-24">
            <GlassCard className="p-4 sm:p-5 space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/5 dark:border-white/10">
                <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                  Questions
                </h3>
                <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {safeIndex + 1} / {visibleItems.length}
                </span>
              </div>

              <div className="max-h-[60vh] overflow-y-auto p-1">
                <div className="grid grid-cols-5 gap-2">
                  {visibleItems.map((item, idx) => {
                    const isActive = idx === safeIndex
                    return (
                      <button
                        key={`${item.question.number}-${idx}`}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={cn(
                          'w-full h-9 rounded-full text-[12px] tabular-nums transition-all cursor-pointer flex items-center justify-center',
                          isActive ? 'font-bold ring-2 ring-offset-1 ring-offset-transparent' : 'font-semibold',
                          !isActive &&
                            hasAnyKey &&
                            item.status === 'correct' &&
                            'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                          !isActive &&
                            hasAnyKey &&
                            item.status === 'wrong' &&
                            'bg-red-500/15 text-red-700 dark:text-red-300',
                          !isActive &&
                            hasAnyKey &&
                            item.status === 'no_key' &&
                            'bg-amber-500/15 text-amber-700 dark:text-amber-300',
                          !isActive &&
                            ((hasAnyKey && item.status === 'unanswered') ||
                              (!hasAnyKey && item.userAnswer === null)) &&
                            'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300',
                          !isActive &&
                            !hasAnyKey &&
                            item.userAnswer !== null &&
                            'bg-black/15 dark:bg-white/20 text-slate-900 dark:text-white'
                        )}
                        style={
                          isActive
                            ? {
                                backgroundColor: currentAccentColor,
                                color: currentAccentForeground,
                                ['--tw-ring-color' as string]: currentAccentColor,
                              }
                            : undefined
                        }
                      >
                        {item.question.number}
                      </button>
                    )
                  })}
                </div>
              </div>

              <p className="text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
                Use arrow keys to move between questions.
              </p>
            </GlassCard>
          </aside>
        </div>
      )}
    </div>
  )
}
