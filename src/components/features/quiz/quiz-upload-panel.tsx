'use client'

import React, { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  FileCheck2,
  Loader2,
  Play,
  Save,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { ErrorMessage } from '@/components/shared/error-message'
import { QuizDropZone } from '@/components/features/quiz/quiz-drop-zone'
import { useAppTheme } from '@/context/theme-context'
import { buildQuiz, type QuizInputFile } from '@/lib/quiz/build-quiz'
import {
  createPastedTextFile,
  mergeUploadedFiles,
  readQuizFile,
} from '@/lib/quiz/client-files'
import { translateError } from '@/lib/errors/translate-error'
import type { BuildQuizResult, ParseProgress, QuizWarning } from '@/lib/quiz/types'
import { cn } from '@/lib/utils'

export interface QuizUploadPanelProps {
  isSaving?: boolean
  onStartQuiz: (payload: {
    title: string
    result: BuildQuizResult
    sourceFiles: string[]
    saveToAccount: boolean
  }) => Promise<void> | void
}

function defaultTitleFromFiles(qpFiles: File[]): string {
  if (qpFiles.length === 0) return 'PDF Quiz'
  const base = qpFiles[0].name
    .replace(/\.(pdf|txt)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s*-\s*/g, ' – ')
    .trim()
  return base || 'PDF Quiz'
}

export function QuizUploadPanel({ isSaving = false, onStartQuiz }: QuizUploadPanelProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [questionFiles, setQuestionFiles] = useState<File[]>([])
  const [keyFiles, setKeyFiles] = useState<File[]>([])
  const [questionPaste, setQuestionPaste] = useState('')
  const [keyPaste, setKeyPaste] = useState('')
  const [showQuestionPaste, setShowQuestionPaste] = useState(false)
  const [showKeyPaste, setShowKeyPaste] = useState(false)
  const [quizTitle, setQuizTitle] = useState('')

  const [isParsing, setIsParsing] = useState(false)
  const [progress, setProgress] = useState<ParseProgress | null>(null)
  const [uploadWarnings, setUploadWarnings] = useState<QuizWarning[]>([])
  const [parseError, setParseError] = useState<{
    title?: string
    message: string
    action?: string
  } | null>(null)
  const [builtResult, setBuiltResult] = useState<BuildQuizResult | null>(null)

  const handleAddQuestionFiles = (incoming: File[]) => {
    setParseError(null)
    const { files, warnings } = mergeUploadedFiles(questionFiles, incoming)
    setQuestionFiles(files)
    setUploadWarnings(warnings)
    if (!quizTitle.trim() && files.length > 0) {
      setQuizTitle(defaultTitleFromFiles(files))
    }
    setBuiltResult(null)
  }

  const handleAddKeyFiles = (incoming: File[]) => {
    setParseError(null)
    const { files, warnings } = mergeUploadedFiles(keyFiles, incoming)
    setKeyFiles(files)
    setUploadWarnings(warnings)
    setBuiltResult(null)
  }

  const handleAddPastedQuestions = () => {
    setParseError(null)
    const { file, warning } = createPastedTextFile(questionPaste, 'questions')
    if (!file) {
      if (warning) setUploadWarnings([warning])
      return
    }
    const { files, warnings, skipped } = mergeUploadedFiles(questionFiles, [file])
    setQuestionFiles(files)
    setUploadWarnings(warnings)
    if (skipped.length === 0 && !quizTitle.trim()) {
      setQuizTitle('Pasted questions')
    }
    setQuestionPaste('')
    setBuiltResult(null)
  }

  const handleAddPastedAnswers = () => {
    setParseError(null)
    const { file, warning } = createPastedTextFile(keyPaste, 'key')
    if (!file) {
      if (warning) setUploadWarnings([warning])
      return
    }
    const { files, warnings } = mergeUploadedFiles(keyFiles, [file])
    setKeyFiles(files)
    setUploadWarnings(warnings)
    setKeyPaste('')
    setBuiltResult(null)
  }

  const handleRemoveQuestionFile = (index: number) => {
    setQuestionFiles((prev) => prev.filter((_, i) => i !== index))
    setBuiltResult(null)
  }

  const handleRemoveKeyFile = (index: number) => {
    setKeyFiles((prev) => prev.filter((_, i) => i !== index))
    setBuiltResult(null)
  }

  const handleParse = async () => {
    // Include any non-empty unadded pasted text using the exact same File + mergeUploadedFiles path
    let activeQuestionFiles = questionFiles
    let activeKeyFiles = keyFiles
    const pendingWarnings: QuizWarning[] = []

    if (questionPaste.trim().length > 0) {
      const { file, warning } = createPastedTextFile(questionPaste, 'questions')
      if (warning) pendingWarnings.push(warning)
      if (file) {
        const merged = mergeUploadedFiles(activeQuestionFiles, [file])
        activeQuestionFiles = merged.files
        pendingWarnings.push(...merged.warnings)
        setQuestionFiles(activeQuestionFiles)
        setQuestionPaste('')
      }
    }

    if (keyPaste.trim().length > 0) {
      const { file, warning } = createPastedTextFile(keyPaste, 'key')
      if (warning) pendingWarnings.push(warning)
      if (file) {
        const merged = mergeUploadedFiles(activeKeyFiles, [file])
        activeKeyFiles = merged.files
        pendingWarnings.push(...merged.warnings)
        setKeyFiles(activeKeyFiles)
        setKeyPaste('')
      }
    }

    if (activeQuestionFiles.length === 0) {
      setUploadWarnings(pendingWarnings)
      setParseError({
        title: 'Question paper required',
        message: 'Please add or paste at least one question paper.',
      })
      return
    }

    setIsParsing(true)
    setParseError(null)
    setUploadWarnings(pendingWarnings)
    setBuiltResult(null)
    setProgress({
      fileName: activeQuestionFiles[0].name,
      currentPage: 0,
      totalPages: 0,
      message: 'Preparing files in your browser…',
    })

    try {
      const parsedQpFiles: QuizInputFile[] = []
      const parsedKeyFiles: QuizInputFile[] = []
      const fileErrors: QuizWarning[] = []

      for (const file of activeQuestionFiles) {
        try {
          const parsed = await readQuizFile(file, setProgress)
          parsedQpFiles.push(parsed)
        } catch (err) {
          const msg = err instanceof Error ? err.message : translateError(err, 'readQuizFile').message
          fileErrors.push({
            code: 'PARSE_ERROR',
            fileName: file.name,
            level: 'error',
            message: msg,
          })
        }
      }

      for (const file of activeKeyFiles) {
        try {
          const parsed = await readQuizFile(file, setProgress)
          parsedKeyFiles.push(parsed)
        } catch (err) {
          const msg = err instanceof Error ? err.message : translateError(err, 'readQuizFile').message
          fileErrors.push({
            code: 'PARSE_ERROR',
            fileName: file.name,
            level: 'error',
            message: msg,
          })
        }
      }

      const result = buildQuiz({
        questionFiles: parsedQpFiles,
        keyFiles: parsedKeyFiles,
      })

      const combinedResult: BuildQuizResult = {
        ...result,
        warnings: [...fileErrors, ...result.warnings],
      }

      setBuiltResult(combinedResult)
      if (!quizTitle.trim()) {
        setQuizTitle(defaultTitleFromFiles(activeQuestionFiles))
      }

      if (combinedResult.questions.length === 0) {
        const firstErr = combinedResult.warnings.find((w) => w.level === 'error')
        setParseError({
          title: 'Could not build Try Again set',
          message:
            firstErr?.message ??
            'No valid questions were detected. Check that your question paper is in the Question paper box.',
          action: 'Review the warnings below and verify your selected files.',
        })
      }
    } catch (err) {
      const translated = translateError(err, 'handleParseQuiz')
      setParseError(translated)
    } finally {
      setIsParsing(false)
      setProgress(null)
    }
  }

  const allWarnings = [...uploadWarnings, ...(builtResult?.warnings ?? [])]
  const sourceFiles = [...questionFiles, ...keyFiles].map((f) => f.name)
  const hasQuestionInput = questionFiles.length > 0 || questionPaste.trim().length > 0
  const canLaunch = Boolean(builtResult && builtResult.questions.length > 0 && !isParsing && !isSaving)

  const parseHelperText = isParsing
    ? 'Reading files in your browser…'
    : builtResult && builtResult.summary.questionsFound > 0
    ? `Ready: ${builtResult.summary.questionsFound} questions found`
    : !hasQuestionInput
    ? 'Add a question paper to continue'
    : 'Parse your files to preview questions'

  return (
    <div className="space-y-[24px]">
      <GlassCard className="p-[24px] sm:p-7 space-y-5">
        {/* Card header matching Revise / PTS / Classes */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-black/5 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Upload className="size-5 shrink-0" style={{ color: currentAccentColor }} />
            <h2 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
              New Try Again Set from PDF or TXT
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 dark:text-slate-400">
            <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Parsed locally in your browser</span>
          </span>
        </div>

        {/* 1. Set name row above the two columns */}
        <div className="space-y-1.5">
          <label
            htmlFor="quiz-title-input"
            className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400 block"
          >
            Set name (optional)
          </label>
          <Input
            id="quiz-title-input"
            type="text"
            value={quizTitle}
            onChange={(e) => setQuizTitle(e.target.value)}
            placeholder="e.g. PTS Prime Test 06 – Economy"
            maxLength={140}
            disabled={isParsing || isSaving}
            className="h-[40px] rounded-xl text-[14px] bg-white/70 dark:bg-white/[0.06] border border-black/10 dark:border-white/15 text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-0"
          />
        </div>

        {/* 2. Question paper & Answer key columns (stacked at 360px, side by side on desktop) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Column 1: Question paper */}
          <div className="space-y-2.5 min-w-0">
            <QuizDropZone
              id="quiz-question-paper-input"
              label="Question paper"
              hint="PDF or TXT · max 60 MB · multiple files allowed"
              required
              files={questionFiles}
              disabled={isParsing || isSaving}
              onAddFiles={handleAddQuestionFiles}
              onRemoveFile={handleRemoveQuestionFile}
            />

            <button
              type="button"
              disabled={isParsing || isSaving}
              onClick={() => setShowQuestionPaste((v) => !v)}
              aria-expanded={showQuestionPaste}
              className="h-[34px] px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
            >
              <ClipboardPaste className="size-3.5" />
              <span>{showQuestionPaste ? 'Hide paste box' : 'Paste text instead'}</span>
            </button>

            {showQuestionPaste && (
              <div className="space-y-2 pt-1">
                <label
                  htmlFor="quiz-question-paste-input"
                  className="text-[13px] font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  Or paste the questions
                </label>
                <textarea
                  id="quiz-question-paste-input"
                  rows={4}
                  value={questionPaste}
                  disabled={isParsing || isSaving}
                  onChange={(e) => {
                    setQuestionPaste(e.target.value)
                    setParseError(null)
                  }}
                  placeholder="Paste questions here"
                  className="flex min-h-[96px] w-full rounded-xl border border-black/10 dark:border-white/15 bg-white/70 dark:bg-white/[0.06] px-3.5 py-2.5 text-[14px] text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:cursor-not-allowed disabled:opacity-50 resize-y"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    Paste plain text. Numbered questions with (a) to (d) options, or an answer list.
                  </p>
                  <button
                    type="button"
                    disabled={isParsing || isSaving}
                    onClick={handleAddPastedQuestions}
                    className="h-[34px] px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <ClipboardPaste className="size-3.5" />
                    <span>Add pasted text</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Column 2: Answer key */}
          <div className="space-y-2.5 min-w-0">
            <QuizDropZone
              id="quiz-answer-key-input"
              label="Answer key"
              hint="PDF or TXT · Format A, B, or plain text"
              files={keyFiles}
              disabled={isParsing || isSaving}
              onAddFiles={handleAddKeyFiles}
              onRemoveFile={handleRemoveKeyFile}
            />

            <button
              type="button"
              disabled={isParsing || isSaving}
              onClick={() => setShowKeyPaste((v) => !v)}
              aria-expanded={showKeyPaste}
              className="h-[34px] px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
            >
              <ClipboardPaste className="size-3.5" />
              <span>{showKeyPaste ? 'Hide paste box' : 'Paste text instead'}</span>
            </button>

            {showKeyPaste && (
              <div className="space-y-2 pt-1">
                <label
                  htmlFor="quiz-answer-paste-input"
                  className="text-[13px] font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  Or paste the answers
                </label>
                <textarea
                  id="quiz-answer-paste-input"
                  rows={4}
                  value={keyPaste}
                  disabled={isParsing || isSaving}
                  onChange={(e) => {
                    setKeyPaste(e.target.value)
                    setParseError(null)
                  }}
                  placeholder="Paste answers here"
                  className="flex min-h-[96px] w-full rounded-xl border border-black/10 dark:border-white/15 bg-white/70 dark:bg-white/[0.06] px-3.5 py-2.5 text-[14px] text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:cursor-not-allowed disabled:opacity-50 resize-y"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isParsing || isSaving}
                    onClick={handleAddPastedAnswers}
                    className="h-[34px] px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <ClipboardPaste className="size-3.5" />
                    <span>Add pasted text</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {isParsing && progress && (
          <GlassCardInner className="p-4 flex items-center gap-3">
            <Loader2
              className="size-5 animate-spin shrink-0"
              style={{ color: currentAccentColor }}
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[14px] font-semibold text-slate-800 dark:text-slate-200">
                <span className="truncate">{progress.message}</span>
                {progress.totalPages > 0 && (
                  <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">
                    {Math.round((progress.currentPage / progress.totalPages) * 100)}%
                  </span>
                )}
              </div>
              {progress.totalPages > 0 && (
                <div className="h-2 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      backgroundColor: currentAccentColor,
                      width: `${Math.min(100, Math.round((progress.currentPage / progress.totalPages) * 100))}%`,
                    }}
                  />
                </div>
              )}
              <p className="text-[12px] text-slate-500 dark:text-slate-400 truncate">
                {progress.fileName}
              </p>
            </div>
          </GlassCardInner>
        )}

        {parseError && (
          <ErrorMessage
            title={parseError.title}
            message={parseError.message}
            action={parseError.action}
            onDismiss={() => setParseError(null)}
          />
        )}

        {/* 3. Action bar: helper text left, full-width on mobile / right-aligned on desktop */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p
            className={cn(
              'text-[13px] font-medium tabular-nums',
              builtResult && builtResult.summary.questionsFound > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            )}
          >
            {parseHelperText}
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
            {canLaunch && builtResult && (
              <>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() =>
                    onStartQuiz({
                      title: quizTitle.trim() || defaultTitleFromFiles(questionFiles),
                      result: builtResult,
                      sourceFiles,
                      saveToAccount: false,
                    })
                  }
                  className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                >
                  <Play className="size-4" />
                  <span>Start without saving</span>
                </button>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() =>
                    onStartQuiz({
                      title: quizTitle.trim() || defaultTitleFromFiles(questionFiles),
                      result: builtResult,
                      sourceFiles,
                      saveToAccount: true,
                    })
                  }
                  className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/25 active:scale-95 transition-all cursor-pointer disabled:opacity-50 w-full sm:w-auto"
                >
                  {isSaving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  <span>{isSaving ? 'Saving…' : 'Save & start Try Again'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              disabled={!hasQuestionInput || isParsing || isSaving}
              onClick={handleParse}
              className="h-[40px] px-5 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] w-full sm:w-auto"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              {isParsing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileCheck2 className="size-4" />
              )}
              <span>{isParsing ? 'Reading files…' : 'Parse files'}</span>
            </button>
          </div>
        </div>
      </GlassCard>

      {builtResult && (
        <GlassCard className="p-[24px] sm:p-7">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-black/5 dark:border-white/10">
            <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
              Parse Summary
            </h3>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-[16px]">
            <GlassCardInner className="p-4 space-y-1">
              <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Questions
              </span>
              <p className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {builtResult.summary.questionsFound}
              </p>
              <p className="text-[13px] text-slate-500 dark:text-slate-400">Found in files</p>
            </GlassCardInner>

            <GlassCardInner className="p-4 space-y-1">
              <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Matched
              </span>
              <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {builtResult.summary.answersMatched}
              </p>
              <p className="text-[13px] text-slate-500 dark:text-slate-400">Answers matched</p>
            </GlassCardInner>

            <GlassCardInner className="p-4 space-y-1">
              <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                No Key
              </span>
              <p className="text-3xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {builtResult.summary.unmatchedQuestionNumbers.length}
              </p>
              <p className="text-[13px] text-slate-500 dark:text-slate-400">Missing answer</p>
            </GlassCardInner>

            <GlassCardInner className="p-4 space-y-1">
              <span className="text-[12px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Unused Key
              </span>
              <p className="text-3xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                {builtResult.summary.unmatchedKeyNumbers.length}
              </p>
              <p className="text-[13px] text-slate-500 dark:text-slate-400">Extra key items</p>
            </GlassCardInner>
          </div>

          {builtResult.summary.unmatchedQuestionNumbers.length > 0 && (
            <p className="text-[13px] text-amber-600 dark:text-amber-400 mt-4 break-words tabular-nums">
              Unmatched question numbers:{' '}
              {builtResult.summary.unmatchedQuestionNumbers.slice(0, 30).join(', ')}
              {builtResult.summary.unmatchedQuestionNumbers.length > 30 ? '…' : ''}
            </p>
          )}
        </GlassCard>
      )}

      {allWarnings.length > 0 && (
        <GlassCard className="p-[24px] sm:p-7 border-amber-500/20">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-black/5 dark:border-white/10">
            <AlertTriangle className="size-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-amber-600 dark:text-amber-400">
              Warnings &amp; Notices ({allWarnings.length})
            </h3>
          </div>
          <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {allWarnings.map((w, idx) => (
              <li
                key={`${w.code}-${w.fileName ?? ''}-${w.questionNumber ?? idx}-${idx}`}
                className={cn(
                  'text-[13px] px-3.5 py-2.5 rounded-xl border break-words',
                  w.level === 'error'
                    ? 'bg-red-500/10 border-red-500/20 text-red-700 dark:text-red-300'
                    : w.level === 'info'
                    ? 'bg-blue-500/10 border-blue-500/20 text-blue-700 dark:text-blue-300'
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-300'
                )}
              >
                {w.message}
              </li>
            ))}
          </ul>
        </GlassCard>
      )}
    </div>
  )
}
