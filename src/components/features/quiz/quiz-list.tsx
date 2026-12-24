'use client'

import React from 'react'
import {
  BookOpenCheck,
  Clock,
  Eye,
  Loader2,
  Play,
  Trash2,
} from 'lucide-react'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { formatKolkataDateLong } from '@/lib/kolkata-date'
import type { SavedQuizSummary } from '@/lib/quiz/types'

export interface QuizListProps {
  quizzes: SavedQuizSummary[]
  isLoading: boolean
  busyQuizId: string | null
  onOpenQuiz: (quizId: string) => void
  onReviewQuiz: (quizId: string) => void
  onDeleteQuiz: (quizId: string, title: string) => void
}

export function QuizList({
  quizzes,
  isLoading,
  busyQuizId,
  onOpenQuiz,
  onReviewQuiz,
  onDeleteQuiz,
}: QuizListProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()

  if (isLoading) {
    return (
      <div className="space-y-3 animate-pulse">
        <GlassCard className="p-6 h-24" />
        <GlassCard className="p-6 h-24" />
      </div>
    )
  }

  if (quizzes.length === 0) {
    return (
      <GlassCard className="p-[24px] sm:p-8 text-center space-y-2">
        <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
          <BookOpenCheck className="size-6" />
        </div>
        <p className="text-[15px] font-semibold text-slate-600 dark:text-slate-400">
          No saved Try Again sets yet
        </p>
        <p className="text-[14px] text-slate-400 max-w-sm mx-auto">
          Upload a question paper (and optional answer key) above to create your first Try Again set.
        </p>
      </GlassCard>
    )
  }

  return (
    <GlassCard className="p-[24px] sm:p-7">
      {/* Section header matching ClassesView */}
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
        <div className="flex items-center gap-2">
          <BookOpenCheck className="size-5 shrink-0" style={{ color: currentAccentColor }} />
          <h2 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
            Saved Try Again Sets
          </h2>
        </div>
        <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
          {quizzes.length} {quizzes.length === 1 ? 'set' : 'sets'}
        </span>
      </div>

      {/* Rows styled like ClassesView GlassCardInner list rows */}
      <div className="space-y-[12px]">
        {quizzes.map((quiz) => {
          const isBusy = busyQuizId === quiz.id
          const latest = quiz.latestAttempt
          return (
            <GlassCardInner
              key={quiz.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-[16px] font-semibold text-slate-900 dark:text-white break-words">
                    {quiz.title}
                  </h3>
                  {latest && (
                    <span className="text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {latest.correctCount}/{latest.withKeyCount} (
                      {Math.round(latest.scorePercent)}%)
                    </span>
                  )}
                  {latest?.scope === 'wrong' && (
                    <span className="text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 tabular-nums">
                      Redo wrong{latest.questionNumbers?.length ? ` · ${latest.questionNumbers.length}` : ''}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-slate-500 dark:text-slate-400">
                  <span className="tabular-nums">{quiz.questionCount} questions</span>
                  <span className="tabular-nums">{quiz.answeredKeyCount} with key</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5 shrink-0" />
                    <span>{formatKolkataDateLong(quiz.createdAt)}</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-auto">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onOpenQuiz(quiz.id)}
                  className="h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  {isBusy ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Play className="size-3.5" />
                  )}
                  <span>Open</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onReviewQuiz(quiz.id)}
                  className="h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Eye className="size-3.5" />
                  <span>Review</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onDeleteQuiz(quiz.id, quiz.title)}
                  aria-label={`Delete ${quiz.title}`}
                  className="h-[38px] px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" />
                  <span className="sm:hidden">Delete</span>
                </button>
              </div>
            </GlassCardInner>
          )
        })}
      </div>
    </GlassCard>
  )
}
