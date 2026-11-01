'use client'

import React, { useState } from 'react'
import { X, Plus, Sparkles, Loader2 } from 'lucide-react'
import { useAppTheme } from '@/context/theme-context'
import { GlassCard } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'

interface AddTopicModalProps {
  isOpen: boolean
  onClose: () => void
  existingPapers: string[]
  onAdd: (data: { paper: string; subject: string; topic: string }) => Promise<void>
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
  onAdd,
}: AddTopicModalProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [paper, setPaper] = useState('')
  const [subject, setSubject] = useState('')
  const [topic, setTopic] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  // Combine existing papers with standard UPSC papers without duplicates
  const paperSuggestions = Array.from(
    new Set([...existingPapers, ...DEFAULT_PAPER_PRESETS])
  ).filter((p) => p.trim().length > 0)

  const filteredPapers = paper.trim().length === 0
    ? paperSuggestions
    : paperSuggestions.filter((p) =>
        p.toLowerCase().includes(paper.trim().toLowerCase())
      )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!paper.trim() || !subject.trim() || !topic.trim()) {
      setError('Please fill in Paper, Subject, and Topic fields.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      await onAdd({
        paper: paper.trim(),
        subject: subject.trim(),
        topic: topic.trim(),
      })
      setPaper('')
      setSubject('')
      setTopic('')
      onClose()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to add topic'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      {/* Background click to dismiss */}
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-lg z-10 animate-in zoom-in-95 duration-200">
        <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 mb-5 border-b border-black/5 dark:border-white/10">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                <span>Add to syllabus</span>
                <Sparkles className="size-4" style={{ color: currentAccentColor }} />
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Add a micro-topic to track preparation and spaced revisions
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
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
                className="text-xs font-bold tracking-wider uppercase text-slate-600 dark:text-slate-300"
              >
                Paper
              </label>
              <Input
                id="topic-paper"
                value={paper}
                onChange={(e) => setPaper(e.target.value)}
                placeholder="e.g. GS 1, GS 2, GS 3, GS 4, Essay, Optional"
                disabled={loading}
                className="h-10 text-sm"
              />

              {/* Quick Select Chips */}
              <div className="flex flex-wrap gap-1.5 pt-1.5 max-h-24 overflow-y-auto">
                {filteredPapers.slice(0, 8).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPaper(p)}
                    className={`text-xs px-2.5 py-1 rounded-lg border transition-all ${
                      paper === p
                        ? 'font-bold border-transparent shadow-xs'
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
                className="text-xs font-bold tracking-wider uppercase text-slate-600 dark:text-slate-300"
              >
                Subject
              </label>
              <Input
                id="topic-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Indian Polity, Modern History, Economy"
                disabled={loading}
                className="h-10 text-sm"
              />
            </div>

            {/* Topic Field */}
            <div className="space-y-1.5">
              <label
                htmlFor="topic-name"
                className="text-xs font-bold tracking-wider uppercase text-slate-600 dark:text-slate-300"
              >
                Topic
              </label>
              <Input
                id="topic-name"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Preamble & Basic Structure, Fundamental Rights"
                disabled={loading}
                className="h-10 text-sm"
              />
            </div>

            {/* Error Message */}
            {error && (
              <p className="text-xs text-red-600 dark:text-red-400 font-semibold">
                {error}
              </p>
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
                disabled={loading || !paper.trim() || !subject.trim() || !topic.trim()}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 active:scale-[0.98]"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Adding...</span>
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
