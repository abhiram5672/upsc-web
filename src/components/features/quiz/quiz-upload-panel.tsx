'use client'

import React, { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  FileCheck2,
  Loader2,
  Play,
} from 'lucide-react'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { ErrorMessage } from '@/components/shared/error-message'
import { QuizDropZone, QuizFileChips } from '@/components/features/quiz/quiz-drop-zone'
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

type InputMode = 'upload' | 'paste'

export interface QuizUploadPanelProps {
  isSaving?: boolean
  onStartQuiz: (payload: {
    title: string
    result: BuildQuizResult
    sourceFiles: string[]
    continueWithoutAnswers?: boolean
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

interface SourceInputColumnProps {
  inputId: string
  pasteId: string
  label: string
  badge: 'Required' | 'Recommended'
  mode: InputMode
  onModeChange: (mode: InputMode) => void
  files: File[]
  onAddFiles: (files: File[]) => void
  onRemoveFile: (index: number) => void
  pasteValue: string
  onPasteChange: (value: string) => void
  onAddPasted: () => void
  pastePlaceholder: string
  disabled: boolean
  accentColor: string
  accentForeground: string
}

function SourceInputColumn({
  inputId,
  pasteId,
  label,
  badge,
  mode,
  onModeChange,
  files,
  onAddFiles,
  onRemoveFile,
  pasteValue,
  onPasteChange,
  onAddPasted,
  pastePlaceholder,
  disabled,
  accentColor,
  accentForeground,
}: SourceInputColumnProps) {
  return (
    <GlassCardInner className="p-4 sm:p-5 flex flex-col gap-3 min-w-0">
      {/* Label + Required/Recommended chip */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
            {label}
          </span>
          <span
            className={cn(
              'text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0',
              badge === 'Required'
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
            )}
          >
            {badge}
          </span>
        </div>
        {files.length > 0 && (
          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
            {files.length} file{files.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {/* Always-visible 2-option segmented control matching Review screen pill */}
      <div
        role="tablist"
        aria-label={`${label} input mode`}
        className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/60 dark:bg-white/5 border border-black/5 dark:border-white/10 self-start max-w-full"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'upload'}
          disabled={disabled}
          onClick={() => onModeChange('upload')}
          className={cn(
            'h-[34px] px-3.5 rounded-xl text-[13px] font-semibold transition-all cursor-pointer inline-flex items-center whitespace-nowrap disabled:opacity-50',
            mode !== 'upload' &&
              'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          )}
          style={
            mode === 'upload'
              ? { backgroundColor: accentColor, color: accentForeground }
              : undefined
          }
        >
          Upload file
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'paste'}
          disabled={disabled}
          onClick={() => onModeChange('paste')}
          className={cn(
            'h-[34px] px-3.5 rounded-xl text-[13px] font-semibold transition-all cursor-pointer inline-flex items-center whitespace-nowrap disabled:opacity-50',
            mode !== 'paste' &&
              'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          )}
          style={
            mode === 'paste'
              ? { backgroundColor: accentColor, color: accentForeground }
              : undefined
          }
        >
          Paste text
        </button>
      </div>

      {/* Fixed-height input area so switching tabs does not shift layout */}
      <div className="h-[156px] min-w-0">
        {mode === 'upload' ? (
          <QuizDropZone
            id={inputId}
            label={label}
            hint="PDF or TXT · max 60 MB"
            showHeader={false}
            showFiles={false}
            files={files}
            disabled={disabled}
            onAddFiles={onAddFiles}
            onRemoveFile={onRemoveFile}
          />
        ) : (
          <div className="h-full flex flex-col gap-2 min-w-0">
            <textarea
              id={pasteId}
              value={pasteValue}
              aria-label={pastePlaceholder}
              disabled={disabled}
              onChange={(e) => onPasteChange(e.target.value)}
              placeholder={pastePlaceholder}
              className="flex-1 min-h-0 w-full resize-none rounded-xl border border-black/10 dark:border-white/15 bg-white/70 dark:bg-white/[0.06] px-3.5 py-2.5 text-[14px] text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            />
            <div className="flex justify-end shrink-0">
              <button
                type="button"
                disabled={disabled}
                onClick={onAddPasted}
                className="h-[34px] px-3 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50 shrink-0"
              >
                <ClipboardPaste className="size-3.5" />
                <span>Add pasted text</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* File chips shared across Upload and Paste modes */}
      <QuizFileChips files={files} disabled={disabled} onRemoveFile={onRemoveFile} />
    </GlassCardInner>
  )
}

export function QuizUploadPanel({ isSaving = false, onStartQuiz }: QuizUploadPanelProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [questionFiles, setQuestionFiles] = useState<File[]>([])
  const [keyFiles, setKeyFiles] = useState<File[]>([])
  const [questionPaste, setQuestionPaste] = useState('')
  const [keyPaste, setKeyPaste] = useState('')
  const [questionMode, setQuestionMode] = useState<InputMode>('upload')
  const [keyMode, setKeyMode] = useState<InputMode>('upload')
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
  const [showNoKeyDialog, setShowNoKeyDialog] = useState(false)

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
  const summaryNotices = allWarnings.filter(
    (w) => w.code === 'EMBEDDED_ANSWERS_USED' || w.code === 'EMBEDDED_ANSWERS_IGNORED'
  )
  const displayWarnings = allWarnings.filter((w) => {
    if (w.code === 'EMBEDDED_ANSWERS_USED' || w.code === 'EMBEDDED_ANSWERS_IGNORED') {
      return false
    }
    if (w.code === 'NO_ANSWER_KEY' && builtResult?.summary.answersFound === 0) {
      return false
    }
    return true
  })
  const sourceFiles = [...questionFiles, ...keyFiles].map((f) => f.name)
  const hasQuestionInput = questionFiles.length > 0 || questionPaste.trim().length > 0
  const isParseDisabled = !hasQuestionInput || isParsing || isSaving
  const parseDisabledReason = !hasQuestionInput
    ? 'Add a question paper first.'
    : isSaving
    ? 'Saving…'
    : isParsing
    ? 'Reading files…'
    : null
  const canLaunch = Boolean(builtResult && builtResult.questions.length > 0 && !isParsing && !isSaving)

  const handleStartClick = () => {
    if (!builtResult || builtResult.questions.length === 0) return
    const hasMatchedAnswers = builtResult.questions.some((q) => q.answer !== null)
    if (!hasMatchedAnswers) {
      setShowNoKeyDialog(true)
      return
    }
    onStartQuiz({
      title: quizTitle.trim() || defaultTitleFromFiles(questionFiles),
      result: builtResult,
      sourceFiles,
      continueWithoutAnswers: false,
    })
  }

  return (
    <div className="space-y-[24px] min-w-0 w-full overflow-x-clip">
      <GlassCard className="p-[24px] sm:p-7 space-y-5 min-w-0">
        {/* 1. Set name full width at the top */}
        <div className="space-y-1.5 min-w-0">
          <label
            htmlFor="quiz-title-input"
            className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300 block"
          >
            Set name
          </label>
          <Input
            id="quiz-title-input"
            type="text"
            value={quizTitle}
            onChange={(e) => setQuizTitle(e.target.value)}
            placeholder="e.g. Test 06 – Economy"
            maxLength={140}
            disabled={isParsing || isSaving}
            className="h-[40px] rounded-xl text-[14px] bg-white/70 dark:bg-white/[0.06] border border-black/10 dark:border-white/15 text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] focus-visible:ring-offset-0"
          />
        </div>

        {/* 2. Two equal cards side by side on desktop, stacked on mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch min-w-0">
          <SourceInputColumn
            inputId="quiz-question-paper-input"
            pasteId="quiz-question-paste-input"
            label="Question paper"
            badge="Required"
            mode={questionMode}
            onModeChange={setQuestionMode}
            files={questionFiles}
            onAddFiles={handleAddQuestionFiles}
            onRemoveFile={handleRemoveQuestionFile}
            pasteValue={questionPaste}
            onPasteChange={(val) => {
              setQuestionPaste(val)
              setParseError(null)
            }}
            onAddPasted={handleAddPastedQuestions}
            pastePlaceholder="Paste questions here"
            disabled={isParsing || isSaving}
            accentColor={currentAccentColor}
            accentForeground={currentAccentForeground}
          />

          <SourceInputColumn
            inputId="quiz-answer-key-input"
            pasteId="quiz-answer-paste-input"
            label="Answer key"
            badge="Recommended"
            mode={keyMode}
            onModeChange={setKeyMode}
            files={keyFiles}
            onAddFiles={handleAddKeyFiles}
            onRemoveFile={handleRemoveKeyFile}
            pasteValue={keyPaste}
            onPasteChange={(val) => {
              setKeyPaste(val)
              setParseError(null)
            }}
            onAddPasted={handleAddPastedAnswers}
            pastePlaceholder="Paste answers here"
            disabled={isParsing || isSaving}
            accentColor={currentAccentColor}
            accentForeground={currentAccentForeground}
          />
        </div>

        {isParsing && progress && (
          <GlassCardInner className="p-4 flex items-center gap-3 min-w-0">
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

        {/* 3. Parse button right-aligned on desktop, full width on mobile; disabled reason only when disabled */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3 pt-1">
          {isParseDisabled && parseDisabledReason && (
            <p className="text-[13px] font-medium text-slate-500 dark:text-slate-400 sm:mr-auto">
              {parseDisabledReason}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto sm:ml-auto">
            <button
              type="button"
              disabled={isParseDisabled}
              onClick={handleParse}
              className={cn(
                'h-[40px] px-5 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] w-full sm:w-auto',
                canLaunch
                  ? 'border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10'
                  : 'shadow-sm hover:opacity-95 active:scale-95'
              )}
              style={
                canLaunch
                  ? undefined
                  : {
                      backgroundColor: currentAccentColor,
                      color: currentAccentForeground,
                    }
              }
            >
              {isParsing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileCheck2 className="size-4" />
              )}
              <span>{isParsing ? 'Reading files…' : 'Parse files'}</span>
            </button>

            {canLaunch && builtResult && (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleStartClick}
                className="h-[40px] px-5 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)] w-full sm:w-auto"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                {isSaving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Play className="size-4" />
                )}
                <span>{isSaving ? 'Saving…' : 'Start quiz'}</span>
              </button>
            )}
          </div>
        </div>
      </GlassCard>

      {builtResult && (
        <GlassCard className="p-[24px] sm:p-7 min-w-0">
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

          {summaryNotices.length > 0 && (
            <div className="space-y-2 mt-4">
              {summaryNotices.map((notice, idx) => (
                <div
                  key={`${notice.code}-${notice.fileName ?? ''}-${idx}`}
                  className="text-[13px] font-medium px-3.5 py-2.5 rounded-xl border bg-blue-500/10 border-blue-500/20 text-blue-700 dark:text-blue-300 break-words"
                >
                  {notice.message}
                </div>
              ))}
            </div>
          )}

          {builtResult.summary.unmatchedQuestionNumbers.length > 0 && (
            <p className="text-[13px] text-amber-600 dark:text-amber-400 mt-4 break-words tabular-nums">
              Unmatched question numbers:{' '}
              {builtResult.summary.unmatchedQuestionNumbers.slice(0, 30).join(', ')}
              {builtResult.summary.unmatchedQuestionNumbers.length > 30 ? '…' : ''}
            </p>
          )}
        </GlassCard>
      )}

      {displayWarnings.length > 0 && (
        <GlassCard className="p-[24px] sm:p-7 border-amber-500/20 min-w-0">
          <div className="flex items-center gap-2 pb-4 mb-4 border-b border-black/5 dark:border-white/10">
            <AlertTriangle className="size-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-amber-600 dark:text-amber-400">
              Warnings &amp; Notices ({displayWarnings.length})
            </h3>
          </div>
          <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {displayWarnings.map((w, idx) => (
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

      {showNoKeyDialog && builtResult && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="no-key-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div
            className="absolute inset-0"
            onClick={() => {
              if (!isSaving) setShowNoKeyDialog(false)
            }}
          />
          <div className="relative w-full max-w-md z-10 animate-in zoom-in-95 duration-200">
            <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                  <AlertTriangle className="size-6" />
                </div>
                <div className="space-y-1.5 flex-1 min-w-0">
                  <h3
                    id="no-key-dialog-title"
                    className="text-lg font-bold text-slate-900 dark:text-white leading-snug"
                  >
                    No answer key
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No answer key added. Answers and explanations will not be shown. Continue?
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 mt-6 pt-4 border-t border-black/5 dark:border-white/10">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setShowNoKeyDialog(false)
                    const el =
                      document.getElementById('quiz-answer-key-input') ??
                      document.getElementById('quiz-answer-paste-input')
                    el?.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Add answer key
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setShowNoKeyDialog(false)
                    onStartQuiz({
                      title: quizTitle.trim() || defaultTitleFromFiles(questionFiles),
                      result: builtResult,
                      sourceFiles,
                      continueWithoutAnswers: true,
                    })
                  }}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-sm hover:opacity-95 transition-all cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  Continue without answers
                </button>
              </div>
            </GlassCard>
          </div>
        </div>
      )}
    </div>
  )
}
