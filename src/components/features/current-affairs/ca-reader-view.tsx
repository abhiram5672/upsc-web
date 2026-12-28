'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { ErrorMessage } from '@/components/shared/error-message'
import { useCurrentAffairsCatalog } from '@/hooks/use-current-affairs'
import {
  useCurrentAffairsMutations,
  useCurrentAffairsUserData,
} from '@/hooks/use-current-affairs-progress'
import { useAppTheme } from '@/context/theme-context'
import { translateError } from '@/lib/errors/translate-error'
import {
  buildCueOptions,
  cleanCaText,
  formatCaMonthYear,
  getAdjacentTopicsInSubject,
} from '@/lib/current-affairs/helpers'
import {
  CA_UNDO_READ_CONFIRM_MESSAGE,
  formatCaReviewDate,
} from '@/lib/current-affairs/revision'
import { cn } from '@/lib/utils'

export interface CaReaderViewProps {
  topicId: number
}

const NOTE_AUTOSAVE_MS = 800
const OPTION_LETTERS = ['a', 'b', 'c', 'd'] as const

export function CaReaderView({ topicId }: CaReaderViewProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { data, isLoading, isError, error, refetch } = useCurrentAffairsCatalog()
  const { data: userData } = useCurrentAffairsUserData()
  const { toggleRead, toggleSave, saveNote, recordLastViewed } =
    useCurrentAffairsMutations()

  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(
    null
  )
  const [actionError, setActionError] = useState<{
    title: string
    message: string
    action?: string
  } | null>(null)
  const [noteEdits, setNoteEdits] = useState<{
    topicId: number
    value: string
  } | null>(null)
  const [noteStatus, setNoteStatus] = useState<'idle' | 'saving' | 'saved'>(
    'idle'
  )

  const latestNoteRef = useRef('')
  const lastSavedNoteRef = useRef('')
  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveNoteRef = useRef(saveNote.mutate)
  const recordedTopicRef = useRef<number | null>(null)

  useEffect(() => {
    saveNoteRef.current = saveNote.mutate
  }, [saveNote.mutate])

  const topics = useMemo(() => data?.topics ?? [], [data])
  const topic = useMemo(
    () => topics.find((t) => t.id === topicId) ?? null,
    [topics, topicId]
  )

  const progress = userData?.progress[topicId]
  const review = userData?.reviews[topicId]
  const isRead = Boolean(progress?.read_on)
  const isSaved = Boolean(progress?.saved)
  const serverNote = progress?.note ?? ''
  const noteDraft =
    noteEdits?.topicId === topicId ? noteEdits.value : serverNote

  useEffect(() => {
    latestNoteRef.current = noteDraft
    if (noteEdits?.topicId !== topicId) {
      lastSavedNoteRef.current = serverNote
    }
  }, [noteDraft, noteEdits, serverNote, topicId])

  useEffect(() => {
    if (!topic) return
    if (recordedTopicRef.current === topic.id) return
    recordedTopicRef.current = topic.id
    recordLastViewed.mutate(
      { topicId: topic.id },
      {
        onError: () => {
          // Silently ignore last-viewed write failure to avoid interrupting reading
        },
      }
    )
  }, [topic, recordLastViewed])

  useEffect(() => {
    const currentTopicId = topicId
    return () => {
      if (noteTimerRef.current) {
        clearTimeout(noteTimerRef.current)
        noteTimerRef.current = null
      }
      if (latestNoteRef.current !== lastSavedNoteRef.current) {
        saveNoteRef.current({
          topicId: currentTopicId,
          note: latestNoteRef.current,
        })
      }
    }
  }, [topicId])

  const handleNoteChange = (value: string) => {
    setNoteEdits({ topicId, value })
    latestNoteRef.current = value
    setNoteStatus('saving')

    if (noteTimerRef.current) clearTimeout(noteTimerRef.current)
    noteTimerRef.current = setTimeout(() => {
      noteTimerRef.current = null
      const toSave = latestNoteRef.current
      if (toSave === lastSavedNoteRef.current) {
        setNoteStatus('idle')
        return
      }
      saveNote.mutate(
        { topicId, note: toSave },
        {
          onSuccess: () => {
            lastSavedNoteRef.current = toSave
            setNoteStatus('saved')
          },
          onError: (err) => {
            setNoteStatus('idle')
            setActionError(translateError(err, 'SaveCaNote'))
          },
        }
      )
    }, NOTE_AUTOSAVE_MS)
  }

  const handleToggleRead = () => {
    setActionError(null)
    if (isRead) {
      if (
        review &&
        review.events.length > 0 &&
        !window.confirm(CA_UNDO_READ_CONFIRM_MESSAGE)
      ) {
        return
      }
    }
    toggleRead.mutate(
      { topicId, read: !isRead },
      {
        onError: (err) => {
          setActionError(translateError(err, 'ToggleCaRead'))
        },
      }
    )
  }

  const handleToggleSave = () => {
    setActionError(null)
    toggleSave.mutate(
      { topicId, saved: !isSaved },
      {
        onError: (err) => {
          setActionError(translateError(err, 'ToggleCaSave'))
        },
      }
    )
  }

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
      <div className="space-y-4 max-w-4xl mx-auto pt-1">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/current-affairs"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
          >
            <ArrowLeft className="size-4" />
            <span>Back to Current Affairs</span>
          </Link>
          <Link
            href="/current-affairs/home"
            className="inline-flex items-center min-h-[38px] px-3.5 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all"
          >
            Home
          </Link>
        </div>

        {/* Action Error Banner */}
        {actionError && (
          <ErrorMessage
            title={actionError.title}
            message={actionError.message}
            action={actionError.action}
          />
        )}

        {/* Loading State */}
        {isLoading && (
          <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-4 animate-pulse">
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
          <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 text-center space-y-3">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Topic not found
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              We could not find that current affairs topic.
            </p>
            <Link
              href="/current-affairs"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm"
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
            {/* Card 1: Topic Header & Facts */}
            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-5">
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400">
                  {topic.subject} · {formatCaMonthYear(topic.month, topic.year)}
                </p>
                <h1 className="text-[clamp(24px,4vw,32px)] font-bold leading-tight tracking-[-0.02em] text-slate-900 dark:text-white whitespace-pre-line break-words">
                  {cleanCaText(topic.title)}
                </h1>
                {topic.source_page !== null && (
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Source page p. {topic.source_page}
                  </p>
                )}
              </div>

              <div className="space-y-3 pt-2 border-t border-black/5 dark:border-white/10">
                <h2 className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400">
                  Key Facts
                </h2>
                <ul className="list-disc pl-5 space-y-3 text-sm sm:text-base leading-[1.75] text-slate-800 dark:text-slate-200">
                  {topic.facts.map((fact, idx) => (
                    <li
                      key={idx}
                      className="pl-1 whitespace-pre-line break-words"
                    >
                      {cleanCaText(fact)}
                    </li>
                  ))}
                </ul>
              </div>
            </GlassCard>

            {/* Card 2: Revision Controls & Notes (under facts, matching prompt point 8) */}
            <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleRead}
                  className={cn(
                    'inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold transition-all cursor-pointer active:scale-[0.98]',
                    isRead
                      ? 'border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-900 dark:text-white'
                      : 'shadow-sm'
                  )}
                  style={
                    !isRead
                      ? {
                          backgroundColor: currentAccentColor,
                          color: currentAccentForeground,
                        }
                      : undefined
                  }
                >
                  <Check className="size-4" />
                  <span>{isRead ? 'Read · Undo' : 'Mark read'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleSave}
                  className={cn(
                    'inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] transition-all cursor-pointer active:scale-[0.98]',
                    isSaved
                      ? 'border-transparent'
                      : 'border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10'
                  )}
                  style={
                    isSaved
                      ? {
                          backgroundColor: `${currentAccentColor}1A`,
                          color: currentAccentColor,
                        }
                      : undefined
                  }
                >
                  <Bookmark
                    className={cn('size-4', isSaved && 'fill-current')}
                  />
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>

                {isRead && review && (
                  <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                    Revision due · {formatCaReviewDate(review.due_on)}
                  </span>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-black/5 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="ca-reader-note"
                    className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400"
                  >
                    My Notes
                  </label>
                  {noteStatus === 'saving' && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Saving…
                    </span>
                  )}
                  {noteStatus === 'saved' && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Saved
                    </span>
                  )}
                </div>
                <textarea
                  id="ca-reader-note"
                  value={noteDraft}
                  onChange={(e) => handleNoteChange(e.target.value)}
                  placeholder="Write a memory cue…"
                  rows={4}
                  className="w-full min-h-[120px] rounded-2xl p-3.5 text-sm bg-white/70 dark:bg-white/[0.05] border-[1.2px] border-black/10 dark:border-white/12 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)] resize-y"
                />
              </div>
            </GlassCard>

            {/* Card 3: Cue Question & Full-Width Choices */}
            {topic.cue.prompt && (
              <GlassCard className="rounded-[2.2rem] p-[18px] sm:p-6 space-y-4">
                <div className="space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-slate-500 dark:text-slate-400">
                    Check your recall
                  </p>
                  <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white whitespace-pre-line break-words">
                    {cleanCaText(topic.cue.prompt)} …
                  </p>
                </div>

                <div className="space-y-2.5">
                  {cueOptions.map((option, idx) => {
                    const isSelected = selectedOptionIndex === option.index
                    const showCorrect = revealed && option.isCorrect
                    const showWrong = revealed && isSelected && !option.isCorrect

                    return (
                      <button
                        key={option.index}
                        type="button"
                        onClick={() => setSelectedOptionIndex(option.index)}
                        className={cn(
                          'w-full text-left px-4 py-3.5 rounded-2xl border-[1.2px] text-sm font-medium transition-all flex items-center justify-between gap-3 cursor-pointer',
                          !revealed &&
                            'border-black/5 dark:border-white/10 bg-white/55 dark:bg-white/[0.05] text-slate-800 dark:text-slate-100 hover:bg-white/85 dark:hover:bg-white/10 active:scale-[0.99]',
                          showCorrect &&
                            'border-emerald-500/70 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold',
                          showWrong &&
                            'border-red-500/70 bg-red-50/90 dark:bg-red-950/40 text-red-900 dark:text-red-200',
                          revealed &&
                            !showCorrect &&
                            !showWrong &&
                            'border-black/5 dark:border-white/10 bg-white/35 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400'
                        )}
                      >
                        <span className="flex items-start gap-2.5 min-w-0">
                          <span className="font-bold shrink-0">
                            ({OPTION_LETTERS[idx]})
                          </span>
                          <span className="whitespace-pre-line break-words">
                            {cleanCaText(option.text)}
                          </span>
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
                  <GlassCardInner className="rounded-[1.8rem] p-4 space-y-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Answer: {cleanCaText(topic.cue.answer)}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                      {cleanCaText(topic.cue.prompt)}{' '}
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {cleanCaText(topic.cue.answer)}
                      </span>
                      .
                    </p>
                  </GlassCardInner>
                )}
              </GlassCard>
            )}

            {/* Previous / Next within the same subject */}
            <div className="flex items-center justify-between gap-3 pt-1">
              {prev ? (
                <Link
                  href={`/current-affairs/${prev.id}`}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold border-[1.2px] border-white/70 dark:border-white/14 bg-white/70 dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-white/10 transition-all max-w-[48%] min-w-0"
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
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-2xl text-sm font-semibold shadow-sm transition-all max-w-[48%] min-w-0"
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
