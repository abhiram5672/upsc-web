'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Flag, Clock, RotateCcw } from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { ErrorMessage } from '@/components/shared/error-message'
import { useCurrentAffairsCatalog } from '@/hooks/use-current-affairs'
import {
  useCaJanuaryQuiz,
  useSaveCaQuizAttempt,
} from '@/hooks/use-current-affairs-quiz'
import { useAppTheme } from '@/context/theme-context'
import { translateError } from '@/lib/errors/translate-error'
import { CA_MONTHS, cleanCaText } from '@/lib/current-affairs/helpers'
import {
  caQuizDurationSeconds,
  formatCaModeLabel,
  formatCaScore,
  formatCaTimer,
  generateCaQuiz,
  scoreCaQuiz,
  type CaQuizMode,
  type CaQuizQuestion,
  type CaQuizScoreSummary,
} from '@/lib/current-affairs/quiz'
import type { SaveCaQuizAttemptInput } from '@/lib/rpc/current-affairs-quiz'
import { cn } from '@/lib/utils'

interface ActiveCaQuiz {
  mode: CaQuizMode
  month: number | null
  questions: CaQuizQuestion[]
  answers: Array<number | null>
  flags: boolean[]
  currentIndex: number
  startedAtIso: string
  endAtMs: number
}

interface CompletedCaQuiz {
  mode: CaQuizMode
  month: number | null
  questions: CaQuizQuestion[]
  answers: Array<number | null>
  flags: boolean[]
  summary: CaQuizScoreSummary
  payload: SaveCaQuizAttemptInput
}

const MONTHLY_OPTIONS = CA_MONTHS.filter((m) => m.month >= 2)
const OPTION_LETTERS = ['a', 'b', 'c', 'd'] as const

export function CaQuizView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    data: catalog,
    isLoading: catalogLoading,
    isError: catalogIsError,
    error: catalogError,
    refetch: refetchCatalog,
  } = useCurrentAffairsCatalog()
  const {
    data: janQuiz = [],
    isLoading: janLoading,
    isError: janIsError,
    error: janError,
    refetch: refetchJan,
  } = useCaJanuaryQuiz()
  const saveAttempt = useSaveCaQuizAttempt()

  const [selectedMonth, setSelectedMonth] = useState<number>(2)
  const [active, setActive] = useState<ActiveCaQuiz | null>(null)
  const [completed, setCompleted] = useState<CompletedCaQuiz | null>(null)
  const [secondsLeft, setSecondsLeft] = useState<number>(0)
  const [saveError, setSaveError] = useState<{
    title: string
    message: string
    action?: string
  } | null>(null)

  const finishedRef = useRef(false)
  const saveMutateRef = useRef(saveAttempt.mutate)

  useEffect(() => {
    saveMutateRef.current = saveAttempt.mutate
  }, [saveAttempt.mutate])

  const topics = useMemo(() => catalog?.topics ?? [], [catalog])
  const isLoading = catalogLoading || janLoading
  const isError = catalogIsError || janIsError
  const translatedErr = isError
    ? translateError(catalogError ?? janError, 'CurrentAffairsQuiz')
    : null

  const finishQuiz = useCallback((quiz: ActiveCaQuiz) => {
    if (finishedRef.current) return
    finishedRef.current = true

    const summary = scoreCaQuiz(quiz.questions, quiz.answers)
    const finishedAtIso = new Date().toISOString()

    const payload: SaveCaQuizAttemptInput = {
      mode: quiz.mode,
      month: quiz.month,
      question_count: summary.questionCount,
      correct: summary.correct,
      incorrect: summary.incorrect,
      unanswered: summary.unanswered,
      score: summary.score,
      accuracy_percent: summary.accuracyPercent,
      questions: quiz.questions.map((q, idx) => ({
        ...q,
        chosen_index: quiz.answers[idx] ?? null,
        flagged: Boolean(quiz.flags[idx]),
      })),
      started_at: quiz.startedAtIso,
      finished_at: finishedAtIso,
    }

    setCompleted({
      mode: quiz.mode,
      month: quiz.month,
      questions: quiz.questions,
      answers: quiz.answers,
      flags: quiz.flags,
      summary,
      payload,
    })
    setActive(null)
    setSaveError(null)

    saveMutateRef.current(payload, {
      onError: (err) => {
        setSaveError(translateError(err, 'SaveCaQuizAttempt'))
      },
    })
  }, [])

  useEffect(() => {
    if (!active) return
    const tick = () => {
      const remaining = Math.ceil((active.endAtMs - Date.now()) / 1000)
      if (remaining <= 0) {
        setSecondsLeft(0)
        finishQuiz(active)
      } else {
        setSecondsLeft(remaining)
      }
    }
    tick()
    const id = setInterval(tick, 300)
    return () => clearInterval(id)
  }, [active, finishQuiz])

  const startTest = (mode: CaQuizMode, month: number | null) => {
    const questions = generateCaQuiz({
      mode,
      month,
      topics,
      januaryQuiz: janQuiz,
    })
    if (questions.length === 0) return

    const durationSec = caQuizDurationSeconds(questions.length)
    finishedRef.current = false
    setSaveError(null)
    setCompleted(null)
    setSecondsLeft(durationSec)
    setActive({
      mode,
      month: mode === 'monthly' ? month : mode === 'january' ? 1 : null,
      questions,
      answers: Array.from({ length: questions.length }, () => null),
      flags: Array.from({ length: questions.length }, () => false),
      currentIndex: 0,
      startedAtIso: new Date().toISOString(),
      endAtMs: Date.now() + durationSec * 1000,
    })
  }

  const handleSelectOption = (optionIndex: number) => {
    setActive((prev) => {
      if (!prev) return prev
      const nextAnswers = [...prev.answers]
      nextAnswers[prev.currentIndex] =
        nextAnswers[prev.currentIndex] === optionIndex ? null : optionIndex
      return { ...prev, answers: nextAnswers }
    })
  }

  const handleClearOption = () => {
    setActive((prev) => {
      if (!prev) return prev
      const nextAnswers = [...prev.answers]
      nextAnswers[prev.currentIndex] = null
      return { ...prev, answers: nextAnswers }
    })
  }

  const handleToggleFlag = () => {
    setActive((prev) => {
      if (!prev) return prev
      const nextFlags = [...prev.flags]
      nextFlags[prev.currentIndex] = !nextFlags[prev.currentIndex]
      return { ...prev, flags: nextFlags }
    })
  }

  const handleRetrySave = () => {
    if (!completed) return
    setSaveError(null)
    saveAttempt.mutate(completed.payload, {
      onError: (err) => {
        setSaveError(translateError(err, 'SaveCaQuizAttempt'))
      },
    })
  }

  return (
    <AppLayout>
      <div className="space-y-4 pt-1">
        {/* Page Header (.top pattern) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400 mb-1">
              January–November 2026 · GS Paper I style
            </p>
            <h1 className="text-[clamp(26px,4vw,32px)] font-bold leading-tight tracking-[-0.02em] text-slate-900 dark:text-white">
              Current Affairs Mini Test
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
              href="/current-affairs/progress"
              className="inline-flex items-center min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
            >
              Progress
            </Link>
          </div>
        </div>

        {isLoading && (
          <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 animate-pulse h-44" />
        )}

        {isError && translatedErr && (
          <ErrorMessage
            title={translatedErr.title}
            message={translatedErr.message}
            action={translatedErr.action}
            onRetry={() => {
              refetchCatalog()
              refetchJan()
            }}
          />
        )}

        {/* Start Screen (.columns pattern) */}
        {!isLoading && !isError && !active && !completed && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  January
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  6 questions · 7 min 12 sec
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Correct +2 · Incorrect −⅔ · Unanswered 0
                </p>
              </div>
              <button
                type="button"
                disabled={janQuiz.length === 0}
                onClick={() => startTest('january', 1)}
                className="w-full min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                January
              </button>
            </GlassCard>

            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Monthly
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  6 questions · 7 min 12 sec
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Correct +2 · Incorrect −⅔ · Unanswered 0
                </p>
                <select
                  aria-label="Choose month for Monthly test"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-full min-h-[42px] rounded-2xl px-3 py-2 text-sm bg-white/80 dark:bg-slate-900 border-[1.2px] border-black/10 dark:border-white/12 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                >
                  {MONTHLY_OPTIONS.map((m) => (
                    <option key={m.month} value={m.month}>
                      {m.name} 2026
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => startTest('monthly', selectedMonth)}
                className="w-full min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm cursor-pointer transition-all active:scale-[0.98]"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                Monthly
              </button>
            </GlassCard>

            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Mixed
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  11 questions · 13 min 12 sec
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Correct +2 · Incorrect −⅔ · Unanswered 0
                </p>
              </div>
              <button
                type="button"
                onClick={() => startTest('mixed', null)}
                className="w-full min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm cursor-pointer transition-all active:scale-[0.98]"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                Mixed
              </button>
            </GlassCard>
          </div>
        )}

        {/* Active Quiz Screen (.grid pattern: question card + palette card) */}
        {active && (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.8fr)_minmax(276px,1fr)] gap-4 items-start">
            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-5">
              {/* Timer + question count header row */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/5 dark:border-white/10">
                <span className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400">
                  Question {active.currentIndex + 1} of {active.questions.length}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 text-sm font-bold tabular-nums"
                  style={{ color: currentAccentColor }}
                >
                  <Clock className="size-4" />
                  {formatCaTimer(secondsLeft)}
                </span>
              </div>

              {/* Prompt */}
              <p className="text-sm sm:text-base font-semibold leading-[1.65] text-slate-900 dark:text-white whitespace-pre-line break-words">
                {active.questions[active.currentIndex].prompt}
              </p>

              {/* Full-width choice buttons (.choice pattern) */}
              <div className="space-y-2.5">
                {active.questions[active.currentIndex].options.map(
                  (opt, idx) => {
                    const selected = active.answers[active.currentIndex] === idx
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectOption(idx)}
                        className={cn(
                          'w-full text-left px-4 py-3.5 rounded-2xl border-[1.2px] text-sm font-medium transition-all cursor-pointer flex items-start gap-2.5',
                          selected
                            ? 'border-transparent shadow-sm font-semibold'
                            : 'border-black/5 dark:border-white/10 bg-white/55 dark:bg-white/[0.05] text-slate-800 dark:text-slate-100 hover:bg-white/85 dark:hover:bg-white/10'
                        )}
                        style={
                          selected
                            ? {
                                backgroundColor: currentAccentColor,
                                color: currentAccentForeground,
                              }
                            : undefined
                        }
                      >
                        <span className="font-bold shrink-0">
                          ({OPTION_LETTERS[idx]})
                        </span>
                        <span className="whitespace-pre-line break-words">
                          {cleanCaText(opt)}
                        </span>
                      </button>
                    )
                  }
                )}
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/5 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleClearOption}
                    className="min-h-[38px] px-3.5 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleFlag}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
                    style={{ color: currentAccentColor }}
                  >
                    <Flag className="size-3.5" />
                    <span>
                      {active.flags[active.currentIndex]
                        ? 'Unflag'
                        : 'Flag for review'}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {active.currentIndex > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setActive((prev) =>
                          prev
                            ? { ...prev, currentIndex: prev.currentIndex - 1 }
                            : prev
                        )
                      }
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <ArrowLeft className="size-4" />
                      <span>Previous</span>
                    </button>
                  )}
                  {active.currentIndex < active.questions.length - 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setActive((prev) =>
                          prev
                            ? { ...prev, currentIndex: prev.currentIndex + 1 }
                            : prev
                        )
                      }
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm cursor-pointer"
                      style={{
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }}
                    >
                      <span>Next</span>
                      <ArrowRight className="size-4" />
                    </button>
                  )}
                </div>
              </div>
            </GlassCard>

            {/* Palette Card */}
            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Question palette
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {active.answers.filter((a) => a !== null).length} answered ·{' '}
                  {active.answers.filter((a) => a === null).length} pending
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {active.questions.map((_, idx) => {
                  const answered = active.answers[idx] !== null
                  const flagged = active.flags[idx]
                  const isCurrent = idx === active.currentIndex
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setActive((prev) =>
                          prev ? { ...prev, currentIndex: idx } : prev
                        )
                      }
                      className={cn(
                        'size-11 rounded-2xl text-sm font-bold border-[1.2px] transition-all cursor-pointer',
                        !answered &&
                          'bg-white/60 dark:bg-white/[0.05] border-black/5 dark:border-white/10 text-slate-700 dark:text-slate-200',
                        flagged && 'border-b-4 border-b-amber-500',
                        isCurrent && 'ring-2 ring-[var(--app-accent)]'
                      )}
                      style={
                        answered
                          ? {
                              backgroundColor: currentAccentColor,
                              color: currentAccentForeground,
                            }
                          : undefined
                      }
                    >
                      {idx + 1}
                    </button>
                  )
                })}
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Filled = answered · Amber underline = flagged
              </p>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Submit all questions for scoring?')) {
                    finishQuiz(active)
                  }
                }}
                className="w-full min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm cursor-pointer"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                Submit test
              </button>
            </GlassCard>
          </div>
        )}

        {/* Results Screen */}
        {completed && (
          <div className="space-y-4">
            {saveError && (
              <ErrorMessage
                title={saveError.title}
                message={saveError.message}
                action={saveError.action}
                onRetry={handleRetrySave}
              />
            )}

            <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(min(195px,100%),1fr))] gap-3">
              <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Score
                </p>
                <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                  {formatCaScore(completed.summary.score)} /{' '}
                  {completed.summary.maxScore}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  After negative marking
                </p>
              </GlassCard>

              <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Correct
                </p>
                <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-emerald-700 dark:text-emerald-400">
                  {completed.summary.correct}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {completed.summary.incorrect} incorrect
                </p>
              </GlassCard>

              <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Unanswered
                </p>
                <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                  {completed.summary.unanswered}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {completed.summary.questionCount} questions
                </p>
              </GlassCard>

              <GlassCard className="rounded-[1.8rem] p-4 space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Accuracy
                </p>
                <p className="text-[24px] sm:text-[28px] font-bold leading-tight text-slate-900 dark:text-white">
                  {completed.summary.accuracyLabel}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Attempted questions
                </p>
              </GlassCard>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setCompleted(null)
                  setSaveError(null)
                }}
                className="min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm cursor-pointer"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                Choose another test
              </button>
              <button
                type="button"
                onClick={() => startTest(completed.mode, completed.month)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <RotateCcw className="size-4" />
                <span>
                  Try again ({formatCaModeLabel(completed.mode, completed.month)})
                </span>
              </button>
            </div>

            <div className="space-y-4">
              {completed.questions.map((q, idx) => {
                const chosen = completed.answers[idx]
                const status =
                  chosen === null
                    ? 'Unanswered'
                    : chosen === q.correct_index
                    ? 'Correct'
                    : 'Incorrect'
                return (
                  <GlassCard
                    key={idx}
                    className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.08em]">
                      <span
                        className={cn(
                          status === 'Correct' &&
                            'text-emerald-700 dark:text-emerald-400',
                          status === 'Incorrect' &&
                            'text-red-700 dark:text-red-400',
                          status === 'Unanswered' &&
                            'text-slate-500 dark:text-slate-400'
                        )}
                      >
                        {idx + 1} · {status}
                      </span>
                      {q.item_id !== null && (
                        <Link
                          href={`/current-affairs/${q.item_id}`}
                          className="normal-case tracking-normal text-sm font-semibold"
                          style={{ color: currentAccentColor }}
                        >
                          Read topic
                        </Link>
                      )}
                    </div>
                    <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white whitespace-pre-line break-words">
                      {q.prompt}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      Your answer · {chosen !== null ? q.options[chosen] : '—'}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                      Correct answer · {q.options[q.correct_index]}
                    </p>
                    {q.explanation && (
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                        {q.explanation}
                      </p>
                    )}
                  </GlassCard>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
