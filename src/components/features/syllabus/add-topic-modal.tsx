'use client'

import React, { useState, useEffect } from 'react'
import { X, Plus, Sparkles, Loader2, Save } from 'lucide-react'
import { z } from 'zod'
import { useAppTheme } from '@/context/theme-context'
import { GlassCard } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'
import type { TopicItem } from '@/hooks/use-syllabus'

const topicFormSchema = z.object({
  paper: z.string().trim().min(1, 'Please enter a paper.'),
  subject: z.string().trim().min(1, 'Please enter a subject.'),
  topic: z.string().trim().min(1, 'Please enter a topic.'),
})

interface AddTopicModalProps {
  isOpen: boolean
  onClose: () => void
  existingPapers: string[]
  existingTopics?: TopicItem[]
  topicToEdit?: TopicItem | null
  onSave: (data: { paper: string; subject: string; topic: string }) => Promise<void>
}

const DEFAULT_PAPER_PRESETS = [
  'GS 1',
  'GS 2',
  'GS 3',
  'GS 4',
  'Essay',
  'Optional 1',
  'Optional 2',
  'CSAT',
]

export function AddTopicModal({
  isOpen,
  onClose,
  existingPapers,
  existingTopics = [],
  topicToEdit,
  onSave,
}: AddTopicModalProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [paper, setPaper] = useState('')
  const [subject, setSubject] = useState('')
  const [topic, setTopic] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)

  useEffect(() => {
    queueMicrotask(() => {
      if (topicToEdit) {
        setPaper(topicToEdit.paper)
        setSubject(topicToEdit.subject)
        setTopic(topicToEdit.topic)
      } else {
        setPaper('')
        setSubject('')
        setTopic('')
      }
      setError(null)
    })
  }, [topicToEdit, isOpen])

  if (!isOpen) return null

  // Combine existing papers with standard UPSC papers without duplicates
  const paperSuggestions = Array.from(
    new Set([...existingPapers, ...DEFAULT_PAPER_PRESETS])
  ).filter((p) => p.trim().length > 0)

  const filteredPapers =
    paper.trim().length === 0
      ? paperSuggestions
      : paperSuggestions.filter((p) =>
          p.toLowerCase().includes(paper.trim().toLowerCase())
        )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // 1. Zod validation
    const parsed = topicFormSchema.safeParse({ paper, subject, topic })
    if (!parsed.success) {
      setError(translateError(parsed.error, 'Topic form'))
      return
    }

    // 2. Duplicate check (case-insensitive across active topics)
    if (existingTopics.length > 0) {
      const isDuplicate = existingTopics.some(
        (t) =>
          t.id !== topicToEdit?.id &&
          !t.archived &&
          t.paper.trim().toLowerCase() === parsed.data.paper.toLowerCase() &&
          t.subject.trim().toLowerCase() === parsed.data.subject.toLowerCase() &&
          t.topic.trim().toLowerCase() === parsed.data.topic.toLowerCase()
      )

      if (isDuplicate) {
        setError(
          translateError(
            {
              code: '23505',
              message: 'duplicate key value violates unique constraint',
            },
            'Topic duplicate check'
          )
        )
        return
      }
    }

    setLoading(true)
    setError(null)

    try {
      await onSave({
        paper: parsed.data.paper,
        subject: parsed.data.subject,
        topic: parsed.data.topic,
      })
      onClose()
    } catch (err: unknown) {
      setError(translateError(err, 'Add topic'))
    } finally {
      setLoading(false)
    }
  }

  const isEditing = Boolean(topicToEdit)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      {/* Background click to dismiss */}
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-lg z-10 animate-in zoom-in-95 duration-200">
        <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 mb-5 border-b border-black/5 dark:border-white/10">
            <div>
              <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white flex items-center gap-2">
                <span>{isEditing ? 'Edit topic' : 'Add to syllabus'}</span>
                <Sparkles
                  className="size-4"
                  style={{ color: currentAccentColor }}
                />
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                {isEditing
                  ? 'Update topic title, subject, or assigned paper'
                  : 'Add a micro-topic to track preparation and spaced revisions'}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Paper Field with Quick Chips */}
            <div className="space-y-1.5">
              <label
                htmlFor="topic-paper"
                className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300"
              >
                Paper
              </label>
              <Input
                id="topic-paper"
                value={paper}
                onChange={(e) => {
                  setPaper(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="e.g. GS 1, GS 2, GS 3, GS 4, Essay, Optional"
                disabled={loading}
                className="h-10 text-sm font-normal"
              />

              {/* Quick Select Chips */}
              <div className="flex flex-wrap gap-1.5 pt-1.5 max-h-24 overflow-y-auto">
                {filteredPapers.slice(0, 8).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setPaper(p)
                      if (error) setError(null)
                    }}
                    className={`text-xs px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                      paper === p
                        ? 'font-semibold border-transparent shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 border-black/5 dark:border-white/10 bg-black/5 dark:bg-white/5 hover:bg-black/10'
                    }`}
                    style={
                      paper === p
                        ? {
                            backgroundColor: `${currentAccentColor}22`,
                            color: currentAccentColor,
                            borderColor: `${currentAccentColor}55`,
                          }
                        : undefined
                    }
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Subject Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="topic-subject"
                className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300"
              >
                Subject
              </label>
              <Input
                id="topic-subject"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="e.g. Indian Polity, Modern History, Economy"
                disabled={loading}
                className="h-10 text-sm font-normal"
              />
            </div>

            {/* Topic Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="topic-name"
                className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300"
              >
                Topic
              </label>
              <Input
                id="topic-name"
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="e.g. Preamble & Basic Structure, Fundamental Rights"
                disabled={loading}
                className="h-10 text-sm font-normal"
              />
            </div>

            {/* Error Message */}
            {error && (
              <ErrorMessage
                title={error.title}
                message={error.message}
                action={error.action}
              />
            )}

            {/* Submit Action Button */}
            <div className="pt-3 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 active:scale-[0.98]"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>{isEditing ? 'Saving…' : 'Adding…'}</span>
                  </>
                ) : isEditing ? (
                  <>
                    <Save className="size-4" />
                    <span>Save changes</span>
                  </>
                ) : (
                  <>
                    <Plus className="size-4" />
                    <span>Add topic</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </GlassCard>
      </div>
    </div>
  )
}
