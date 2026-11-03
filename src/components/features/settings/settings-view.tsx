'use client'

import React, { useState, useEffect } from 'react'
import {
  Sparkles,
  Save,
  RotateCcw,
  User,
  LogOut,
  CheckCircle2,
  Loader2,
  Plus,
  X,
  Bell,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { ThemeSwitcher } from '@/components/shared/theme-switcher'
import { useAppTheme } from '@/context/theme-context'
import { useSettingsData } from '@/hooks/use-settings'
import { signOut } from '@/lib/auth'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'
import { EnableNotifications } from '@/components/features/notifications/enable-notifications'

export function SettingsView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { settings, userEmail, isLoading, updateSettings, isSaving, refetch } =
    useSettingsData()

  const [savedSuccess, setSavedSuccess] = useState(false)
  const [syllabusGaps, setSyllabusGaps] = useState<(number | '')[]>([1, 7, 30])
  const [ptsGaps, setPtsGaps] = useState<(number | '')[]>([1, 2, 4, 7])
  const [error, setError] = useState<TranslatedError | null>(null)

  useEffect(() => {
    if (settings?.revisionGaps && settings.revisionGaps.length > 0) {
      setSyllabusGaps(settings.revisionGaps)
    }
    if (settings?.ptsRevisionGaps && settings.ptsRevisionGaps.length > 0) {
      setPtsGaps(settings.ptsRevisionGaps)
    }
  }, [settings])

  const handleSyllabusGapChange = (index: number, val: string) => {
    setError(null)
    setSavedSuccess(false)
    setSyllabusGaps((prev) => {
      const next = [...prev]
      next[index] = val === '' ? '' : parseInt(val, 10)
      return next
    })
  }

  const handleRemoveSyllabusGap = (index: number) => {
    setError(null)
    setSavedSuccess(false)
    setSyllabusGaps((prev) => prev.filter((_, i) => i !== index))
  }

  const handleAddSyllabusGap = () => {
    setError(null)
    setSavedSuccess(false)
    setSyllabusGaps((prev) => [...prev, 7])
  }

  const handlePtsGapChange = (index: number, val: string) => {
    setError(null)
    setSavedSuccess(false)
    setPtsGaps((prev) => {
      const next = [...prev]
      next[index] = val === '' ? '' : parseInt(val, 10)
      return next
    })
  }

  const handleRemovePtsGap = (index: number) => {
    setError(null)
    setSavedSuccess(false)
    setPtsGaps((prev) => prev.filter((_, i) => i !== index))
  }

  const handleAddPtsGap = () => {
    setError(null)
    setSavedSuccess(false)
    setPtsGaps((prev) => [...prev, 7])
  }

  const handleSave = async () => {
    setError(null)
    setSavedSuccess(false)

    // 1. Validate Syllabus list
    if (syllabusGaps.length === 0) {
      setError({
        title: 'Invalid revision gaps',
        message: 'Add at least one gap for Syllabus.',
        action: 'Click + Add gap to set a revision interval.',
      })
      return
    }

    const syllabusNumbers: number[] = []
    for (const item of syllabusGaps) {
      if (item === '' || item === null || item === undefined) {
        setError({
          title: 'Invalid gap duration',
          message: 'Each gap must be at least 1 day.',
          action: 'Enter a valid number of days.',
        })
        return
      }
      const num = typeof item === 'number' ? item : parseInt(String(item), 10)
      if (isNaN(num) || !Number.isInteger(num) || num < 1) {
        setError({
          title: 'Invalid gap duration',
          message: 'Each gap must be at least 1 day.',
          action: 'Enter a number greater than or equal to 1.',
        })
        return
      }
      syllabusNumbers.push(num)
    }

    const validSyllabus = Array.from(new Set(syllabusNumbers)).sort((a, b) => a - b)
    if (validSyllabus.length === 0) {
      setError({
        title: 'Invalid revision gaps',
        message: 'Add at least one gap for Syllabus.',
        action: 'Click + Add gap to set a revision interval.',
      })
      return
    }

    // 2. Validate PTS tests list
    if (ptsGaps.length === 0) {
      setError({
        title: 'Invalid PTS gaps',
        message: 'Add at least one gap for PTS tests.',
        action: 'Click + Add gap to set a test revision interval.',
      })
      return
    }

    const ptsNumbers: number[] = []
    for (const item of ptsGaps) {
      if (item === '' || item === null || item === undefined) {
        setError({
          title: 'Invalid gap duration',
          message: 'Each gap must be at least 1 day.',
          action: 'Enter a valid number of days.',
        })
        return
      }
      const num = typeof item === 'number' ? item : parseInt(String(item), 10)
      if (isNaN(num) || !Number.isInteger(num) || num < 1) {
        setError({
          title: 'Invalid gap duration',
          message: 'Each gap must be at least 1 day.',
          action: 'Enter a number greater than or equal to 1.',
        })
        return
      }
      ptsNumbers.push(num)
    }

    const validPts = Array.from(new Set(ptsNumbers)).sort((a, b) => a - b)
    if (validPts.length === 0) {
      setError({
        title: 'Invalid PTS gaps',
        message: 'Add at least one gap for PTS tests.',
        action: 'Click + Add gap to set a test revision interval.',
      })
      return
    }

    try {
      await updateSettings({
        revisionGaps: validSyllabus,
        ptsRevisionGaps: validPts,
      })
      // Reload both lists from database
      const refetched = await refetch()
      if (refetched.data?.settings) {
        setSyllabusGaps(refetched.data.settings.revisionGaps)
        setPtsGaps(refetched.data.settings.ptsRevisionGaps)
      } else {
        setSyllabusGaps(validSyllabus)
        setPtsGaps(validPts)
      }
      setSavedSuccess(true)
      setTimeout(() => setSavedSuccess(false), 3000)
    } catch (err) {
      setError(translateError(err, 'Settings'))
    }
  }

  return (
    <AppLayout>
      <div className="space-y-[24px] animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Configuration &amp; Personalization
              </span>
              <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span
                className="text-[13px] font-medium px-2.5 py-0.5 rounded-full tabular-nums"
                style={{
                  backgroundColor: `${currentAccentColor}1F`,
                  color: currentAccentColor,
                }}
              >
                Settings v2.0
              </span>
            </div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              App Settings
            </h1>
            <p className="text-[16px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
              Customize spaced repetition gaps, themes, daily study targets, and account
            </p>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isLoading}
            className="h-[40px] px-6 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 shadow-md hover:opacity-95 active:scale-95 transition-all cursor-pointer self-start sm:self-auto disabled:opacity-50"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            {isSaving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : savedSuccess ? (
              <CheckCircle2 className="size-4" />
            ) : (
              <Save className="size-4" />
            )}
            <span>
              {isSaving ? 'Saving...' : savedSuccess ? 'Saved!' : 'Save Settings'}
            </span>
          </button>
        </div>

        {/* 1. Theme & Appearance */}
        <GlassCard className="p-[24px]">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="size-5" style={{ color: currentAccentColor }} />
            <h3 className="font-semibold text-[20px] text-slate-900 dark:text-white">
              Appearance &amp; Palette
            </h3>
          </div>
          <p className="text-[15px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mb-6">
            Choose System, Light, or Dark mode with one of the 5 UPSC Flutter accent palettes.
          </p>
          <ThemeSwitcher />
        </GlassCard>

        {/* 2. Revision gaps */}
        <GlassCard className="p-[24px]">
          <div className="flex items-center gap-2 mb-6 pb-3 border-b border-black/5 dark:border-white/10">
            <RotateCcw className="size-5" style={{ color: currentAccentColor }} />
            <h3 className="font-semibold text-[20px] text-slate-900 dark:text-white">
              Revision gaps
            </h3>
          </div>

          <div>
            {/* Section 1: Syllabus */}
            <div>
              <div className="mb-3">
                <h4 className="font-semibold text-[16px] text-slate-900 dark:text-white">
                  Syllabus
                </h4>
                <p className="text-[13px] font-normal text-slate-600 dark:text-slate-400 mt-0.5">
                  Days between each revision after a syllabus topic is completed
                </p>
              </div>

              {/* List of syllabus gap values with 12px gap between rows */}
              <div className="flex flex-col gap-[12px]">
                {syllabusGaps.map((gap, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      value={gap}
                      onChange={(e) => handleSyllabusGapChange(index, e.target.value)}
                      placeholder="e.g. 7"
                      className="h-10 w-28 text-sm font-normal tabular-nums"
                    />
                    <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                      days
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSyllabusGap(index)}
                      aria-label={`Remove syllabus gap ${index + 1}`}
                      title="Remove gap"
                      className="size-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}

                {/* + Add gap button */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleAddSyllabusGap}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    <span>+ Add gap</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Thin divider between sections (24px spacing) */}
            <div className="border-t border-black/5 dark:border-white/10 my-[24px]" />

            {/* Section 2: PTS tests */}
            <div>
              <div className="mb-3">
                <h4 className="font-semibold text-[16px] text-slate-900 dark:text-white">
                  PTS tests
                </h4>
                <p className="text-[13px] font-normal text-slate-600 dark:text-slate-400 mt-0.5">
                  Days between each revision for Prelims Test Series topics
                </p>
              </div>

              {/* List of PTS gap values with 12px gap between rows */}
              <div className="flex flex-col gap-[12px]">
                {ptsGaps.map((gap, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      value={gap}
                      onChange={(e) => handlePtsGapChange(index, e.target.value)}
                      placeholder="e.g. 7"
                      className="h-10 w-28 text-sm font-normal tabular-nums"
                    />
                    <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                      days
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemovePtsGap(index)}
                      aria-label={`Remove PTS gap ${index + 1}`}
                      title="Remove gap"
                      className="size-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}

                {/* + Add gap button */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleAddPtsGap}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    <span>+ Add gap</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Save Button at the bottom right of the card */}
            <div className="pt-4 flex flex-col gap-3 border-t border-black/5 dark:border-white/10 mt-[24px]">
              {error && (
                <ErrorMessage
                  title={error.title}
                  message={error.message}
                  action={error.action}
                />
              )}
              {savedSuccess && (
                <p className="text-xs font-medium text-green-600 dark:text-green-400 flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 shrink-0" />
                  <span>Revision gaps saved</span>
                </p>
              )}
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving || isLoading}
                  className="h-[38px] px-5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  {isSaving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : savedSuccess ? (
                    <CheckCircle2 className="size-3.5" />
                  ) : (
                    <Save className="size-3.5" />
                  )}
                  <span>
                    {isSaving ? 'Saving...' : savedSuccess ? 'Saved!' : 'Save'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* 3. Notifications */}
        <GlassCard className="p-[24px]">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div
                className="size-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
                style={{
                  backgroundColor: `${currentAccentColor}1A`,
                  color: currentAccentColor,
                }}
              >
                <Bell className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Notifications
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Allow push notifications on this device for study reminders and revision alerts.
                </p>
              </div>
            </div>

            <EnableNotifications />
          </div>
        </GlassCard>

        {/* 4. Account Information */}
        <GlassCard className="p-[24px]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-500">
                <User className="size-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Signed in as
                </h4>
                <p className="text-xs text-slate-500">{userEmail || 'Aspirant'}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await signOut()
                window.location.href = '/login'
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200/50 dark:border-red-900/30 bg-red-50/40 hover:bg-red-100/50 transition-colors cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </GlassCard>
      </div>
    </AppLayout>
  )
}
