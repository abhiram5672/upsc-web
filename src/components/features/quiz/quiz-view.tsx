'use client'

import React, { useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { ErrorMessage } from '@/components/shared/error-message'
import { QuizUploadPanel } from '@/components/features/quiz/quiz-upload-panel'
import { QuizRunner } from '@/components/features/quiz/quiz-runner'
import { QuizResults } from '@/components/features/quiz/quiz-results'
import { QuizReview } from '@/components/features/quiz/quiz-review'
import { QuizList } from '@/components/features/quiz/quiz-list'
import { useAppTheme } from '@/context/theme-context'
import { useQuizMutations, useQuizzes } from '@/hooks/use-quiz-data'
import { createClient } from '@/lib/supabase/client'
import { getQuizDetailRpc } from '@/lib/rpc/quiz'
import { translateError } from '@/lib/errors/translate-error'
import type {
  AnswerLetter,
  BuildQuizResult,
  QuizAttemptScope,
  QuizQuestion,
} from '@/lib/quiz/types'
import { cn } from '@/lib/utils'

type ViewMode = 'home' | 'quiz' | 'results' | 'review'

interface ActiveQuizSession {
  quizId: string | null
  title: string
  /** Full parsed question bank for this Try Again set. */
  allQuestions: QuizQuestion[]
  /** Questions shown in the current attempt (all questions, or wrong-only subset). */
  questions: QuizQuestion[]
  answers: Record<string, AnswerLetter>
  scope: QuizAttemptScope
  questionNumbers: number[] | null
  secondsTaken: number | null
  /** Incremented each time a new run starts so runner state resets cleanly. */
  runId: number
}

export function QuizView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { data: quizzes = [], isLoading, isFetching, isError, error, refetch } = useQuizzes()
  const { saveQuiz, saveAttempt, deleteQuiz } = useQuizMutations()

  const [mode, setMode] = useState<ViewMode>('home')
  const [showUpload, setShowUpload] = useState(true)
  const [session, setSession] = useState<ActiveQuizSession | null>(null)
  const [busyQuizId, setBusyQuizId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<{
    title?: string
    message: string
    action?: string
  } | null>(null)

  const handleStartFromUpload = async (payload: {
    title: string
    result: BuildQuizResult
    sourceFiles: string[]
    continueWithoutAnswers?: boolean
  }) => {
    setActionError(null)

    const questionsToSave = payload.continueWithoutAnswers
      ? payload.result.questions.map((q) => ({
          ...q,
          warnings: q.warnings.filter((w) => !/no answer key/i.test(w)),
        }))
      : payload.result.questions

    const warningsToSave = payload.continueWithoutAnswers
      ? payload.result.warnings
          .filter((w) => w.code !== 'NO_ANSWER_KEY')
          .map((w) => w.message)
      : payload.result.warnings.map((w) => w.message)

    try {
      const saved = await saveQuiz.mutateAsync({
        title: payload.title,
        questions: questionsToSave,
        keyFormat: payload.result.summary.keyFormat,
        sourceFiles: payload.sourceFiles,
        warnings: warningsToSave,
      })
      setSession({
        quizId: saved.id,
        title: saved.title,
        allQuestions: saved.questions,
        questions: saved.questions,
        answers: {},
        scope: 'all',
        questionNumbers: null,
        secondsTaken: null,
        runId: Date.now(),
      })
      setMode('quiz')
    } catch (err) {
      const translated = translateError(err, 'saveQuiz')
      setActionError(translated)
    }
  }

  const handleOpenSavedQuiz = async (quizId: string, targetMode: 'quiz' | 'review') => {
    setBusyQuizId(quizId)
    setActionError(null)
    try {
      const supabase = createClient()
      const detail = await getQuizDetailRpc(supabase, quizId)
      const latestAttempt = detail.attempts[0] ?? null
      const latestAnswers = latestAttempt?.answers ?? {}

      // If reviewing a redo-wrong attempt, show only the questions used in that attempt
      let reviewQuestions = detail.questions
      let reviewScope: QuizAttemptScope = 'all'
      let reviewQuestionNumbers: number[] | null = null
      if (
        targetMode === 'review' &&
        latestAttempt?.scope === 'wrong' &&
        latestAttempt.questionNumbers &&
        latestAttempt.questionNumbers.length > 0
      ) {
        const subsetSet = new Set(latestAttempt.questionNumbers)
        reviewQuestions = detail.questions.filter((q) => subsetSet.has(q.number))
        reviewScope = 'wrong'
        reviewQuestionNumbers = latestAttempt.questionNumbers
      }

      setSession({
        quizId: detail.id,
        title: detail.title,
        allQuestions: detail.questions,
        questions: targetMode === 'review' ? reviewQuestions : detail.questions,
        answers: targetMode === 'review' ? latestAnswers : {},
        scope: targetMode === 'review' ? reviewScope : 'all',
        questionNumbers: targetMode === 'review' ? reviewQuestionNumbers : null,
        secondsTaken: targetMode === 'review' ? (latestAttempt?.secondsTaken ?? null) : null,
        runId: Date.now(),
      })
      setMode(targetMode)
    } catch (err) {
      setActionError(translateError(err, 'openSavedQuiz'))
    } finally {
      setBusyQuizId(null)
    }
  }

  const handleDeleteQuiz = async (quizId: string) => {
    setBusyQuizId(quizId)
    setActionError(null)
    try {
      await deleteQuiz.mutateAsync(quizId)
      if (session?.quizId === quizId) {
        setSession(null)
        setMode('home')
      }
    } finally {
      setBusyQuizId(null)
    }
  }

  const handleFinishQuiz = async (
    answers: Record<string, AnswerLetter>,
    secondsTaken: number
  ) => {
    if (!session) return
    setActionError(null)

    if (session.quizId) {
      try {
        await saveAttempt.mutateAsync({
          quizId: session.quizId,
          questions: session.questions,
          answers,
          scope: session.scope,
          questionNumbers: session.scope === 'wrong' ? session.questionNumbers : null,
          secondsTaken,
        })
      } catch (err) {
        setActionError(translateError(err, 'saveQuizAttempt'))
      }
    }

    setSession({
      ...session,
      answers,
      secondsTaken,
    })
    setMode('results')
  }

  const handleRedoAll = () => {
    if (!session) return
    setActionError(null)
    setSession({
      ...session,
      questions: session.allQuestions,
      answers: {},
      scope: 'all',
      questionNumbers: null,
      secondsTaken: null,
      runId: Date.now(),
    })
    setMode('quiz')
  }

  const handleRedoWrong = (wrongNums: number[]) => {
    if (!session || wrongNums.length === 0) return
    setActionError(null)
    const wrongSet = new Set(wrongNums)
    // Preserve original question order using the same parsed questions
    const subset = session.allQuestions.filter((q) => wrongSet.has(q.number))
    if (subset.length === 0) return
    setSession({
      ...session,
      questions: subset,
      answers: {},
      scope: 'wrong',
      questionNumbers: subset.map((q) => q.number),
      secondsTaken: null,
      runId: Date.now(),
    })
    setMode('quiz')
  }

  return (
    <AppLayout>
      <div className="space-y-[24px] animate-in fade-in duration-300 pb-16">
        {/* Page Header matching Today / Revise / PTS pages */}
        {mode === 'home' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-[16px]">
            <div>
              <p className="text-[13px] sm:text-[14px] font-normal text-slate-500 dark:text-slate-400 mb-1">
                Turn question paper and answer key PDFs into practice sets
              </p>
              <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
                Try Again
              </h1>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isLoading || isFetching}
                className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={cn('size-3.5', isFetching && 'animate-spin')} />
                <span>{isFetching ? 'Syncing...' : 'Refresh'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowUpload((v) => !v)}
                className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                <Plus className="size-4" />
                <span>{showUpload ? 'Hide upload' : 'New Try Again'}</span>
              </button>
            </div>
          </div>
        )}

        {actionError && (
          <ErrorMessage
            title={actionError.title}
            message={actionError.message}
            action={actionError.action}
            onDismiss={() => setActionError(null)}
          />
        )}

        {mode === 'home' && (
          <>
            {showUpload && (
              <QuizUploadPanel
                isSaving={saveQuiz.isPending}
                onStartQuiz={handleStartFromUpload}
              />
            )}

            {isError && (
              <ErrorMessage
                {...translateError(error, 'useQuizzes')}
                onRetry={() => refetch()}
              />
            )}

            <QuizList
              quizzes={quizzes}
              isLoading={isLoading}
              busyQuizId={busyQuizId}
              onOpenQuiz={(id) => handleOpenSavedQuiz(id, 'quiz')}
              onReviewQuiz={(id) => handleOpenSavedQuiz(id, 'review')}
              onDeleteQuiz={handleDeleteQuiz}
            />
          </>
        )}

        {mode === 'quiz' && session && (
          <QuizRunner
            key={session.runId}
            title={session.title}
            questions={session.questions}
            initialAnswers={session.answers}
            isRedoScope={session.scope === 'wrong'}
            isSubmitting={saveAttempt.isPending}
            onBack={() => setMode('home')}
            onFinish={handleFinishQuiz}
          />
        )}

        {mode === 'results' && session && (
          <QuizResults
            title={session.title}
            questions={session.questions}
            userAnswers={session.answers}
            secondsTaken={session.secondsTaken}
            isRedoScope={session.scope === 'wrong'}
            onReview={() => setMode('review')}
            onRedoAll={handleRedoAll}
            onRedoWrong={handleRedoWrong}
            onBack={() => setMode('home')}
          />
        )}

        {mode === 'review' && session && (
          <QuizReview
            title={session.title}
            questions={session.questions}
            userAnswers={session.answers}
            secondsTaken={session.secondsTaken}
            onBack={() => setMode('home')}
            onRetake={handleRedoAll}
            onRedoWrong={handleRedoWrong}
          />
        )}
      </div>
    </AppLayout>
  )
}
