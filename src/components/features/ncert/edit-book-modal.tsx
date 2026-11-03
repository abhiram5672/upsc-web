'use client'

import React, { useState, useEffect } from 'react'
import { BookOpen, Loader2, X } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { CLASS_LEVELS } from '@/hooks/use-ncert-data'
import { useAppTheme } from '@/context/theme-context'
import { ErrorMessage } from '@/components/shared/error-message'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'

interface EditBookModalProps {
  isOpen: boolean
  currentClassLevel: string
  currentSubject: string
  onClose: () => void
  onSave: (newClassLevel: string, newSubject: string) => Promise<void>
}

function EditBookModalContent({
  currentClassLevel,
  currentSubject,
  onClose,
  onSave,
}: Omit<EditBookModalProps, 'isOpen'>) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [classLevel, setClassLevel] = useState(currentClassLevel)
  const [subject, setSubject] = useState(currentSubject)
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
    const trimmed = subject.trim()
    if (!trimmed) {
      setFormError({
        title: 'Subject name required',
        message: 'Please provide a valid subject or book name.',
        action: 'Enter a subject name.',
      })
      return
    }

    setSubmitting(true)
    setFormError(null)

    try {
      await onSave(classLevel, trimmed)
      onClose()
    } catch (err: unknown) {
      setFormError(translateError(err, 'Edit NCERT book'))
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
            <h2 className="text-[20px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="size-5" style={{ color: currentAccentColor }} />
              <span>Edit NCERT Book</span>
            </h2>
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
                Class Level
              </label>
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                disabled={submitting}
                className="w-full h-10 px-3 text-sm font-normal rounded-xl border border-black/10 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200 focus:outline-none"
              >
                {CLASS_LEVELS.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                Subject / Book Title
              </label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Our Pasts - I (History)"
                disabled={submitting}
                className="h-10 text-sm font-normal"
                autoFocus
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
                disabled={submitting || !subject.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50 cursor-pointer"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Saving Changes…</span>
                  </>
                ) : (
                  <span>Save Changes</span>
                )}
              </button>
            </div>
          </form>
        </GlassCard>
      </div>
    </div>
  )
}

export function EditBookModal({
  isOpen,
  currentClassLevel,
  currentSubject,
  onClose,
  onSave,
}: EditBookModalProps) {
  if (!isOpen) return null

  return (
    <EditBookModalContent
      key={`${currentClassLevel}::${currentSubject}`}
      currentClassLevel={currentClassLevel}
      currentSubject={currentSubject}
      onClose={onClose}
      onSave={onSave}
    />
  )
}
