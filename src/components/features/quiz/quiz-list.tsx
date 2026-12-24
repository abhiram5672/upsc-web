'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  BookOpenCheck,
  Clock,
  Eye,
  Loader2,
  Play,
  Timer,
  Trash2,
} from 'lucide-react'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { ErrorMessage } from '@/components/shared/error-message'
import { useAppTheme } from '@/context/theme-context'
import { formatKolkataDateLong } from '@/lib/kolkata-date'
import { formatElapsed } from '@/lib/quiz/build-quiz'
import {
  INITIAL_DELETE_CONFIRM_STATE,
  cancelDeleteConfirm,
  executeDeleteConfirm,
  openDeleteConfirm,
  startDeleteConfirm,
  type DeleteConfirmState,
} from '@/lib/quiz/delete-confirm'
import type { SavedQuizSummary } from '@/lib/quiz/types'

export interface QuizListProps {
  quizzes: SavedQuizSummary[]
  isLoading: boolean
  busyQuizId: string | null
  onOpenQuiz: (quizId: string) => void
  onReviewQuiz: (quizId: string) => void
  onDeleteQuiz: (quizId: string, title: string) => Promise<void> | void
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
  const [deleteState, setDeleteState] = useState<DeleteConfirmState>(
    INITIAL_DELETE_CONFIRM_STATE
  )
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null)
  const triggerBtnRef = useRef<HTMLButtonElement | null>(null)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    const isOpen = deleteState.target !== null
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true
      cancelBtnRef.current?.focus()
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false
      const trigger = triggerBtnRef.current
      if (trigger && trigger.isConnected) {
        trigger.focus()
      }
      triggerBtnRef.current = null
    }
  }, [deleteState.target])

  useEffect(() => {
    if (!deleteState.target) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleteState.isDeleting) {
        e.preventDefault()
        setDeleteState((prev) => cancelDeleteConfirm(prev))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [deleteState.target, deleteState.isDeleting])

  const handleCloseDialog = () => {
    setDeleteState((prev) => cancelDeleteConfirm(prev))
  }

  const handleConfirmDelete = async () => {
    const snapshot = deleteState
    if (!snapshot.target || snapshot.isDeleting) return
    setDeleteState(startDeleteConfirm(snapshot))
    const next = await executeDeleteConfirm(snapshot, onDeleteQuiz)
    setDeleteState(next)
  }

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
          Upload a question paper and answer key above to create your first Try Again set.
        </p>
      </GlassCard>
    )
  }

  return (
    <>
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
                    {latest && latest.secondsTaken !== null && (
                      <span className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-200 tabular-nums">
                        <Timer className="size-3 shrink-0" />
                        <span>Time taken: {formatElapsed(latest.secondsTaken)}</span>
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
                    {quiz.answeredKeyCount > 0 && (
                      <span className="tabular-nums">{quiz.answeredKeyCount} with key</span>
                    )}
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
                    <span>Try Again</span>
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
                    onClick={(e) => {
                      triggerBtnRef.current = e.currentTarget
                      setDeleteState((prev) =>
                        openDeleteConfirm(prev, {
                          id: quiz.id,
                          title: quiz.title,
                          questionCount: quiz.questionCount,
                        })
                      )
                    }}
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

      {deleteState.target && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-quiz-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            className="absolute inset-0"
            onClick={deleteState.isDeleting ? undefined : handleCloseDialog}
          />
          <div className="relative w-full max-w-md z-10 animate-in zoom-in-95 duration-200">
            <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
              <div className="flex items-start gap-4 min-w-0">
                <div className="p-3 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 shrink-0">
                  <AlertTriangle className="size-6" />
                </div>
                <div className="space-y-2 flex-1 min-w-0">
                  <h3
                    id="delete-quiz-dialog-title"
                    className="text-lg font-bold text-slate-900 dark:text-white leading-snug"
                  >
                    Delete this set?
                  </h3>
                  <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    <p className="font-semibold text-slate-900 dark:text-white break-words">
                      {deleteState.target.title}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                        ({deleteState.target.questionCount}{' '}
                        {deleteState.target.questionCount === 1 ? 'question' : 'questions'})
                      </span>
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      Its saved attempts will also be deleted. This cannot be undone.
                    </p>
                  </div>
                </div>
              </div>

              {deleteState.error && (
                <div className="mt-4">
                  <ErrorMessage
                    title={deleteState.error.title}
                    message={deleteState.error.message}
                    action={deleteState.error.action}
                    onDismiss={() =>
                      setDeleteState((prev) => ({ ...prev, error: null }))
                    }
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-black/5 dark:border-white/10">
                <button
                  ref={cancelBtnRef}
                  type="button"
                  onClick={handleCloseDialog}
                  disabled={deleteState.isDeleting}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleteState.isDeleting}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-red-600 hover:bg-red-700 text-white shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {deleteState.isDeleting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Deleting…</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="size-4" />
                      <span>Delete</span>
                    </>
                  )}
                </button>
              </div>
            </GlassCard>
          </div>
        </div>
      )}
    </>
  )
}
