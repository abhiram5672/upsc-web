'use client'

import React, { useState } from 'react'
import { BookOpen, Sparkles, Loader2, Check } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import {
  UPSC_OPTIONAL_SUBJECTS,
  getAvailableOptionalSubjects,
  type OptionalSubject,
  loadUpscSyllabus,
} from '@/lib/rpc/syllabus'
import { createClient } from '@/lib/supabase/client'
import { ErrorMessage } from '@/components/shared/error-message'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { CustomSelect, type SelectOption } from '@/components/ui/custom-select'

export const START_OWN_TOPICS_STORAGE_KEY = 'upsc_syllabus_start_own_topics'

interface FirstVisitCardProps {
  id?: string
  onSuccess: (result: {
    count: number
    gsCount?: number
    optionalCount?: number
    note?: string
  }) => void
  onStartOwnTopics: () => void
}

export function FirstVisitCard({
  id,
  onSuccess,
  onStartOwnTopics,
}: FirstVisitCardProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [selectedOptional, setSelectedOptional] =
    useState<OptionalSubject>('Not decided yet')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)

  const handleLoadSyllabus = async () => {
    setLoading(true)
    setError(null)

    try {
      const supabase = createClient()
      const result = await loadUpscSyllabus(supabase, {
        optionalSubject: selectedOptional,
      })

      onSuccess({
        count: result.count,
        gsCount: result.gsCount,
        optionalCount: result.optionalCount,
        note: result.note,
      })
    } catch (err: unknown) {
      setError(translateError(err, 'Load UPSC syllabus'))
    } finally {
      setLoading(false)
    }
  }

  const handleStartOwn = () => {
    try {
      localStorage.setItem(START_OWN_TOPICS_STORAGE_KEY, 'true')
    } catch {
      // Ignore localStorage restrictions
    }
    onStartOwnTopics()
  }

  const optionalOptions: SelectOption[] = React.useMemo(
    () =>
      getAvailableOptionalSubjects().map((subj) => ({
        value: subj,
        label: subj,
      })),
    []
  )

  return (
    <GlassCard id={id} className="p-6 sm:p-8 max-w-2xl mx-auto shadow-xl border-white/60 dark:border-white/10 space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div
          className="size-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
          style={{
            backgroundColor: `${currentAccentColor}1A`,
            color: currentAccentColor,
          }}
        >
          <Sparkles className="size-6" />
        </div>

        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Welcome to your UPSC Syllabus
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Get started by loading the official UPSC syllabus (General Studies Paper
            1 to 4), plus your optional subject if available.
          </p>
        </div>
      </div>

      {/* Error Message if failed (keeps buttons visible for retry) */}
      {error && (
        <ErrorMessage
          title={error.title}
          message={error.message}
          action={error.action}
          onRetry={handleLoadSyllabus}
        />
      )}

      {/* Dropdown: Your optional subject */}
      <div className="space-y-1.5">
        <label
          htmlFor="optional-subject-select"
          className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-700 dark:text-slate-300"
        >
          Your optional subject
        </label>
        <CustomSelect
          id="optional-subject-select"
          value={selectedOptional}
          disabled={loading}
          onChange={(val) => setSelectedOptional(val as OptionalSubject)}
          options={optionalOptions}
          placeholder="Select optional subject"
          searchable={true}
          searchPlaceholder="Search optional subject..."
        />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          If your optional syllabus template is not yet available, the GS
          topics will still be loaded and your choice saved to your profile.
        </p>
      </div>

      {/* Two Buttons: Load UPSC syllabus & Start with my own topics */}
      <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
        <button
          type="button"
          onClick={handleLoadSyllabus}
          disabled={loading}
          className="w-full sm:w-auto px-6 h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition-all hover:opacity-95 active:scale-95 disabled:opacity-50 cursor-pointer"
          style={{
            backgroundColor: currentAccentColor,
            color: currentAccentForeground,
          }}
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Loading syllabus...</span>
            </>
          ) : (
            <>
              <BookOpen className="size-4" />
              <span>Load UPSC syllabus</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleStartOwn}
          disabled={loading}
          className="w-full sm:w-auto px-5 h-11 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
        >
          Start with my own topics
        </button>
      </div>
    </GlassCard>
  )
}
