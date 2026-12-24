'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { formatElapsed } from '@/lib/quiz/build-quiz'
import { cn } from '@/lib/utils'
import type { AnswerLetter, QuizQuestion } from '@/lib/quiz/types'

export interface QuizRunnerProps {
  title: string
  questions: QuizQuestion[]
  initialAnswers?: Record<string, AnswerLetter>
  isRedoScope?: boolean
  isSubmitting?: boolean
  onBack: () => void
  onFinish: (answers: Record<string, AnswerLetter>, secondsTaken: number) => Promise<void> | void
}

const KEY_TO_INDEX: Record<string, number> = {
  '1': 0,
  '2': 1,
  '3': 2,
  '4': 3,
  '5': 4,
  a: 0,
  b: 1,
  c: 2,
  d: 3,
  e: 4,
}

export function QuizRunner({
  title,
  questions,
  initialAnswers,
  isRedoScope = false,
  isSubmitting = false,
  onBack,
  onFinish,
}: QuizRunnerProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, AnswerLetter>>(
    initialAnswers ?? {}
  )
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const startedAtRef = useRef<number | null>(null)
  const stoppedRef = useRef(false)

  useEffect(() => {
    startedAtRef.current = Date.now()
    stoppedRef.current = false

    const intervalId = window.setInterval(() => {
      if (stoppedRef.current || startedAtRef.current === null) return
      const secs = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000))
      setElapsedSeconds(secs)
    }, 1000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [])

  const handleFinishClick = () => {
    stoppedRef.current = true
    const finalSeconds =
      startedAtRef.current !== null
        ? Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000))
        : elapsedSeconds
    setElapsedSeconds(finalSeconds)
    onFinish(answers, finalSeconds)
  }

  const currentQuestion = questions[currentIndex]
  const answeredCount = Object.keys(answers).length
  const progressPct =
    questions.length > 0 ? Math.round(((currentIndex + 1) / questions.length) * 100) : 0

  const selectOption = (letter: AnswerLetter) => {
    if (!currentQuestion) return
    const key = String(currentQuestion.number)
    setAnswers((prev) => {
      if (prev[key] === letter) {
        const next = { ...prev }
        delete next[key]
        return next
      }
      return { ...prev, [key]: letter }
    })
  }

  const goPrev = () => setCurrentIndex((i) => Math.max(0, i - 1))
  const goNext = () => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))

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
        return
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
        return
      }

      const idx = KEY_TO_INDEX[e.key.toLowerCase()]
      if (idx !== undefined) {
        const q = questions[currentIndex]
        const opt = q?.options[idx]
        if (q && opt) {
          e.preventDefault()
          const upper = opt.key.toUpperCase() as AnswerLetter
          setAnswers((prev) => ({
            ...prev,
            [String(q.number)]: upper,
          }))
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentIndex, questions])

  if (!currentQuestion) {
    return (
      <GlassCard className="p-[24px] sm:p-7 text-center space-y-4">
        <p className="text-[14px] text-slate-500 dark:text-slate-400">
          No questions available in this Try Again set.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="h-[38px] px-4 rounded-xl text-[13px] font-semibold inline-flex items-center gap-2 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Try Again</span>
        </button>
      </GlassCard>
    )
  }

  const selectedAnswer = answers[String(currentQuestion.number)] ?? null
  const isLast = currentIndex === questions.length - 1

  return (
    <div className="space-y-[24px] min-w-0 w-full overflow-x-clip">
      {/* Header matching Review screen */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
        <div className="min-w-0 flex-1">
          <h2 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight truncate sm:whitespace-normal sm:line-clamp-2 break-words">
            {title}
          </h2>
          <p className="text-[13px] font-normal text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {isRedoScope ? 'Redo wrong only · ' : ''}
            {answeredCount} of {questions.length} answered
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            aria-label="Elapsed time"
            className="h-[38px] px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap"
          >
            <Clock className="size-3.5 shrink-0" style={{ color: currentAccentColor }} />
            <span>{formatElapsed(elapsedSeconds)}</span>
          </span>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleFinishClick}
            className="h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/25 active:scale-95 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isSubmitting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Flag className="size-3.5" />
            )}
            <span>{isSubmitting ? 'Saving…' : 'Finish'}</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="size-3.5" />
            <span>Quit</span>
          </button>
        </div>
      </div>

      {/* Progress strip inside a single GlassCard */}
      <GlassCard className="px-4 py-3 sm:px-6 min-w-0">
        <div className="h-2 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{
              backgroundColor: currentAccentColor,
              width: `${progressPct}%`,
            }}
          />
        </div>
      </GlassCard>

      {/* Main grid matching Review screen: minmax(0,1fr)_260px */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-[20px] items-start min-w-0">
        {/* Main Question Card (ONLY the current question is rendered) */}
        <GlassCard className="p-[20px] sm:p-7 space-y-5 min-w-0">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-black/5 dark:border-white/10 min-w-0">
            <span
              className="inline-flex items-center px-2.5 py-1 rounded-full text-[13px] font-semibold tabular-nums shrink-0"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
            >
              Q{currentQuestion.number}
            </span>
            <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              {currentIndex + 1} / {questions.length}
            </span>
          </div>

          <div className="space-y-3 min-w-0">
            {currentQuestion.text.split('\n').map((para, idx) => (
              <p
                key={idx}
                className="text-[15px] sm:text-[16px] leading-relaxed font-medium text-slate-900 dark:text-white whitespace-pre-wrap break-words"
              >
                {para}
              </p>
            ))}
          </div>

          <div className="space-y-[12px] min-w-0">
            {currentQuestion.options.map((option) => {
              const upper = option.key.toUpperCase() as AnswerLetter
              const isSelected = selectedAnswer === upper

              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => selectOption(upper)}
                  className={cn(
                    'w-full text-left p-4 rounded-2xl border-[1.2px] transition-all cursor-pointer flex items-start gap-3 min-w-0',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]',
                    !isSelected &&
                      'border-black/5 dark:border-white/10 bg-white/45 dark:bg-white/[0.04] hover:bg-white/80 dark:hover:bg-white/[0.08]'
                  )}
                  style={
                    isSelected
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
                      !isSelected &&
                        'bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                    )}
                    style={
                      isSelected
                        ? {
                            backgroundColor: currentAccentColor,
                            color: currentAccentForeground,
                          }
                        : undefined
                    }
                  >
                    ({option.key})
                  </span>
                  <span className="text-[14px] sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-100 break-words min-w-0 flex-1">
                    {option.text}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center justify-between gap-3 pt-4 border-t border-black/5 dark:border-white/10">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={goPrev}
              className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="size-4" />
              <span>Previous</span>
            </button>

            {selectedAnswer && (
              <button
                type="button"
                onClick={() => selectOption(selectedAnswer)}
                className="text-[13px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer transition-colors"
              >
                Clear choice
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={goNext}
                className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                <span>Next</span>
                <ChevronRight className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleFinishClick}
                className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/25 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                <Flag className="size-4" />
                <span>Finish</span>
              </button>
            )}
          </div>
        </GlassCard>

        {/* Sticky side number grid matching Review screen: fixed 5 columns */}
        <aside className="min-w-0 lg:sticky lg:top-24">
          <GlassCard className="p-4 sm:p-5 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/5 dark:border-white/10">
              <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                Questions
              </h3>
              <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                {currentIndex + 1} / {questions.length}
              </span>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-1">
              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const isActive = idx === currentIndex
                  const isAnswered = Boolean(answers[String(q.number)])
                  return (
                    <button
                      key={`${q.number}-${idx}`}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={cn(
                        'w-full h-9 rounded-full text-[12px] tabular-nums transition-all cursor-pointer flex items-center justify-center',
                        isActive ? 'font-bold ring-2 ring-offset-1 ring-offset-transparent' : 'font-semibold',
                        !isActive &&
                          isAnswered &&
                          'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                        !isActive &&
                          !isAnswered &&
                          'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-black/10 dark:hover:bg-white/15'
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
                      {q.number}
                    </button>
                  )
                })}
              </div>
            </div>

            <p className="text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
              Accent: current. Green: answered. Keys 1–5 or A–E answer, arrows move.
            </p>
          </GlassCard>
        </aside>
      </div>
    </div>
  )
}
