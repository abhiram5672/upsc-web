'use client'

import React, { useState, useEffect } from 'react'
import { FileText, Loader2, X, Plus } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import { ErrorMessage } from '@/components/shared/error-message'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import type { NcertChapter } from '@/hooks/use-ncert-data'

interface ChapterModalProps {
  isOpen: boolean
  mode: 'add' | 'edit'
  classLevel: string
  subject: string
  initialChapter?: NcertChapter | null
  suggestedChapterNo?: number
  onClose: () => void
  onSave: (data: { chapterNo: number; topic: string }) => Promise<void>
}

function ChapterModalContent({
  mode,
  classLevel,
  subject,
  initialChapter,
  suggestedChapterNo = 1,
  onClose,
  onSave,
}: Omit<ChapterModalProps, 'isOpen'>) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [chapterNo, setChapterNo] = useState(() =>
    mode === 'edit' && initialChapter
      ? String(initialChapter.chapterNo)
      : String(suggestedChapterNo)
  )
  const [topic, setTopic] = useState(() =>
    mode === 'edit' && initialChapter ? initialChapter.topic || '' : ''
  )
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<TranslatedError | null>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [submitting, onClose])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const num = parseInt(chapterNo, 10)
    if (isNaN(num) || num < 1) {
      setFormError({
        title: 'Invalid Chapter Number',
        message: 'Please provide a valid chapter number (≥ 1).',
        action: 'Enter a valid chapter number.',
      })
      return
    }

    setSubmitting(true)
    setFormError(null)

    try {
      await onSave({
        chapterNo: num,
        topic: topic.trim(),
      })
      onClose()
    } catch (err: unknown) {
      setFormError(translateError(err, mode === 'add' ? 'Add Chapter' : 'Edit Chapter'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={submitting ? undefined : onClose} />
      <div className="relative w-full max-w-md z-10 animate-in zoom-in-95 duration-200">
        <GlassCard className="p-6 sm:p-7 shadow-2xl border-white/20 dark:border-white/10">
          <div className="flex items-center justify-between pb-4 mb-5 border-b border-black/5 dark:border-white/10">
            <div>
              <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white flex items-center gap-2">
                {mode === 'add' ? (
                  <>
                    <Plus className="size-5" style={{ color: currentAccentColor }} />
                    <span>Add Chapter</span>
                  </>
                ) : (
                  <>
                    <FileText className="size-5" style={{ color: currentAccentColor }} />
                    <span>Edit Chapter</span>
                  </>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-xs">
                {subject} &middot; {classLevel}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 disabled:opacity-50 cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                Chapter Number
              </label>
              <Input
                type="number"
                min={1}
                value={chapterNo}
                onChange={(e) => setChapterNo(e.target.value)}
                placeholder="1"
                disabled={submitting}
                className="h-10 text-sm font-normal"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                Chapter Title / Topic (Optional)
              </label>
              <Input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. The Earth in the Solar System"
                disabled={submitting}
                className="h-10 text-sm font-normal"
              />
            </div>

            {formError && (
              <ErrorMessage
                title={formError.title}
                message={formError.message}
                action={formError.action}
              />
            )}

            <div className="pt-3 flex items-center justify-end gap-3 border-t border-black/5 dark:border-white/10">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !chapterNo.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50 cursor-pointer"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <span>{mode === 'add' ? 'Add Chapter' : 'Save Changes'}</span>
                )}
              </button>
            </div>
          </form>
        </GlassCard>
      </div>
    </div>
  )
}

export function ChapterModal({
  isOpen,
  mode,
  classLevel,
  subject,
  initialChapter,
  suggestedChapterNo = 1,
  onClose,
  onSave,
}: ChapterModalProps) {
  if (!isOpen) return null

  return (
    <ChapterModalContent
      key={`${mode}::${initialChapter?.id || 'new'}::${suggestedChapterNo}`}
      mode={mode}
      classLevel={classLevel}
      subject={subject}
      initialChapter={initialChapter}
      suggestedChapterNo={suggestedChapterNo}
      onClose={onClose}
      onSave={onSave}
    />
  )
}
