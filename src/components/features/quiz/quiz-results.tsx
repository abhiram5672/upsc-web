'use client'

import React from 'react'
import { ArrowLeft, Eye, RotateCcw } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { computeQuizScore, wrongQuestionNumbers } from '@/lib/quiz/build-quiz'
import type { AnswerLetter, QuizQuestion } from '@/lib/quiz/types'
import { cn } from '@/lib/utils'

export interface QuizResultsProps {
  title: string
  questions: QuizQuestion[]
  userAnswers: Record<string, AnswerLetter>
  isRedoScope?: boolean
  onReview: () => void
  onRedoAll: () => void
  onRedoWrong: (wrongNums: number[]) => void
  onBack: () => void
}

export function QuizResults({
  title,
  questions,
  userAnswers,
  isRedoScope = false,
  onReview,
  onRedoAll,
  onRedoWrong,
  onBack,
}: QuizResultsProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const score = computeQuizScore(questions, userAnswers)
  const wrongNums = wrongQuestionNumbers(questions, userAnswers)
  const wrongCount = wrongNums.length
  const showNoKey = score.noKey > 0

  const message =
    score.withKey === 0
      ? 'Finished. No answer key was attached to score this attempt.'
      : score.percentage >= 80
      ? 'Excellent result.'
      : score.percentage >= 50
      ? 'Good effort. Review the wrong answers and redo them.'
      : 'Keep practicing. Redo the wrong questions to improve.'

  return (
    <div className="space-y-[24px] min-w-0 w-full overflow-x-clip">
      {/* Header matching Review screen */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
        <div className="min-w-0 flex-1">
          <h2 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight truncate sm:whitespace-normal sm:line-clamp-2 break-words">
            {title}
          </h2>
          <p className="text-[13px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
            {isRedoScope ? 'Redo wrong only · ' : ''}
            {message}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {wrongCount > 0 && (
            <button
              type="button"
              onClick={() => onRedoWrong(wrongNums)}
              className="h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 hover:bg-red-500/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="size-3.5 shrink-0" />
              <span>Redo wrong only · {wrongCount}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRedoAll}
            className="h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer whitespace-nowrap"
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

      {/* Single GlassCard score strip matching Review screen */}
      <GlassCard className="p-[20px] sm:p-6 space-y-5 min-w-0">
        <div
          className={cn(
            'grid gap-y-4 gap-x-2 text-center',
            showNoKey ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-4'
          )}
        >
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
              Score
            </p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {score.withKey > 0 ? `${score.percentage}%` : '—'}
            </p>
          </div>

          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
              Correct
            </p>
            <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {score.correct}
            </p>
          </div>

          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
              Wrong
            </p>
            <p className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
              {wrongCount}
            </p>
          </div>

          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
              Unanswered
            </p>
            <p className="text-xl sm:text-2xl font-bold text-slate-600 dark:text-slate-300 tabular-nums">
              {score.unanswered}
            </p>
          </div>

          {showNoKey && (
            <div className="min-w-0 space-y-0.5 col-span-2 sm:col-span-1">
              <p className="text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400">
                No key
              </p>
              <p className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {score.noKey}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-4 border-t border-black/5 dark:border-white/10">
          <div className="h-2.5 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                backgroundColor: currentAccentColor,
                width: `${score.withKey > 0 ? Math.min(100, score.percentage) : 0}%`,
              }}
            />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {score.answered} of {score.total} answered
              {score.withKey > 0 ? ` · ${score.correct}/${score.withKey} scored` : ''}
            </p>
            <button
              type="button"
              onClick={onReview}
              className="h-[40px] px-5 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer w-full sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <Eye className="size-4" />
              <span>Review answers</span>
            </button>
          </div>
        </div>
      </GlassCard>
    </div>
  )
}
