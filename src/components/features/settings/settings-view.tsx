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
  Clock,
  Send,
  AlertCircle,
  Tag,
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
import { cn } from '@/lib/utils'
import { DEFAULT_MANDATORY_RULE_LABELS, type MandatoryRuleLabels } from '@/lib/settings'
import { SUPPORT_TELEGRAM_URL } from '@/lib/constants/support'
import { useRouter } from 'next/navigation'
import { setTourRunState } from '@/components/tour/tours'

export function hasDuplicateClassHours(
  rows: Array<{ fromHours: number | string | '' }>
): boolean {
  const seen = new Set<number>()
  for (let i = 0; i < rows.length; i++) {
    const val = i === 0 ? 0 : rows[i].fromHours
    if (val !== '' && val !== null && val !== undefined) {
      const num = typeof val === 'number' ? val : parseFloat(String(val))
      if (!isNaN(num)) {
        if (seen.has(num)) {
          return true
        }
        seen.add(num)
      }
    }
  }
  return false
}

export function getDuplicateClassHoursIndices(
  rows: Array<{ fromHours: number | string | '' }>
): Set<number> {
  const seen = new Map<number, number>()
  const duplicates = new Set<number>()
  rows.forEach((row, idx) => {
    const val = idx === 0 ? 0 : row.fromHours
    if (val !== '' && val !== null && val !== undefined) {
      const num = typeof val === 'number' ? val : parseFloat(String(val))
      if (!isNaN(num)) {
        if (seen.has(num)) {
          duplicates.add(seen.get(num)!)
          duplicates.add(idx)
        } else {
          seen.set(num, idx)
        }
      }
    }
  })
  return duplicates
}

interface RuleInputRow {
  fromHours: number | ''
  ca: number | ''
  aw: number | ''
  rev: number | ''
}

export function SettingsView() {
  const router = useRouter()
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    settings,
    userEmail,
    isLoading,
    updateSettings,
    isSaving,
    refetch,
    saveMandatoryRules,
    isSavingRules,
  } = useSettingsData()

  const [savedSuccess, setSavedSuccess] = useState(false)
  const [notificationsEnabled, setNotificationsEnabled] = useState(settings?.notifications_enabled ?? true)
  const [syllabusGaps, setSyllabusGaps] = useState<(number | '')[]>([1, 7, 30])
  const [ptsGaps, setPtsGaps] = useState<(number | '')[]>([1, 2, 4, 7])
  const [error, setError] = useState<TranslatedError | null>(null)

  // Mandatory time rules state
  const [rules, setRules] = useState<RuleInputRow[]>([
    { fromHours: 0, ca: 2.5, aw: 1.5, rev: 0.5 },
    { fromHours: 4, ca: 1.5, aw: 1.0, rev: 0.5 },
    { fromHours: 6, ca: 1.5, aw: 1.0, rev: 0.5 },
    { fromHours: 8, ca: 1.0, aw: 0.5, rev: 0.5 },
  ])
  const [rulesSavedSuccess, setRulesSavedSuccess] = useState(false)
  const [rulesError, setRulesError] = useState<TranslatedError | null>(null)
  const [ruleLabels, setRuleLabels] = useState<MandatoryRuleLabels>(DEFAULT_MANDATORY_RULE_LABELS)
  const duplicateIndices = getDuplicateClassHoursIndices(rules)
  const hasDuplicateFromHours = duplicateIndices.size > 0

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleHashScroll = () => {
      const hash = window.location.hash
      if (hash) {
        const id = hash.replace(/^#/, '')
        const el = document.getElementById(id)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' })
        }
      }
    }

    const timer = setTimeout(handleHashScroll, 100)
    window.addEventListener('hashchange', handleHashScroll)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('hashchange', handleHashScroll)
    }
  }, [])

  useEffect(() => {
    if (!settings) return
    const timer = requestAnimationFrame(() => {
      if (settings.notifications_enabled !== undefined) {
        setNotificationsEnabled(settings.notifications_enabled)
      }
      if (settings.revisionGaps && settings.revisionGaps.length > 0) {
        setSyllabusGaps(settings.revisionGaps)
      }
      if (settings.ptsRevisionGaps && settings.ptsRevisionGaps.length > 0) {
        setPtsGaps(settings.ptsRevisionGaps)
      }
      if (settings.rules && settings.rules.length > 0) {
        setRules(
          settings.rules.map((r) => ({
            fromHours: r.fromHours,
            ca: r.ca,
            aw: r.aw,
            rev: r.rev,
          }))
        )
      }
      if (settings.mandatory_rule_labels || settings.mandatoryRuleLabels) {
        setRuleLabels(
          settings.mandatory_rule_labels ??
            settings.mandatoryRuleLabels ??
            DEFAULT_MANDATORY_RULE_LABELS
        )
      }
    })
    return () => cancelAnimationFrame(timer)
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

    // 2. Validate Exam tests list
    if (ptsGaps.length === 0) {
      setError({
        title: 'Invalid Exam gaps',
        message: 'Add at least one gap for Exam tests.',
        action: 'Click + Add gap to set an exam revision interval.',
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
        title: 'Invalid Exam gaps',
        message: 'Add at least one gap for Exam tests.',
        action: 'Click + Add gap to set an exam revision interval.',
      })
      return
    }

    try {
      await updateSettings({
        revisionGaps: validSyllabus,
        ptsRevisionGaps: validPts,
        notifications_enabled: notificationsEnabled,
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

  const handleRuleChange = (
    index: number,
    field: 'fromHours' | 'ca' | 'aw' | 'rev',
    val: string
  ) => {
    if (index === 0 && field === 'fromHours') {
      return
    }
    setRulesError(null)
    setRulesSavedSuccess(false)
    setRules((prev) => {
      const next = [...prev]
      const parsed = val === '' ? '' : parseFloat(val)
      next[index] = {
        ...next[index],
        [field]: parsed,
      }
      return next
    })
  }

  const handleRemoveRule = (index: number) => {
    if (index === 0) return
    setRulesError(null)
    setRulesSavedSuccess(false)
    setRules((prev) => prev.filter((_, i) => i !== index))
  }

  const handleLabelChange = (field: keyof MandatoryRuleLabels, value: string) => {
    setRulesError(null)
    setRulesSavedSuccess(false)
    setRuleLabels((prev) => ({
      ...prev,
      [field]: value.slice(0, 30),
    }))
  }

  const handleLabelBlur = (field: keyof MandatoryRuleLabels) => {
    setRuleLabels((prev) => {
      const trimmed = prev[field].trim().slice(0, 30)
      return {
        ...prev,
        [field]: trimmed || DEFAULT_MANDATORY_RULE_LABELS[field],
      }
    })
  }

  const handleAddRule = () => {
    setRulesError(null)
    setRulesSavedSuccess(false)
    setRules((prev) => {
      let nextFrom = 0
      if (prev.length > 0) {
        const existing = new Set<number>()
        prev.forEach((r, i) => {
          const val = i === 0 ? 0 : r.fromHours
          if (typeof val === 'number' && !isNaN(val)) existing.add(val)
        })
        const lastRow = prev[prev.length - 1]
        const lastFrom = typeof lastRow.fromHours === 'number' ? lastRow.fromHours : 0
        nextFrom = lastFrom + 2
        while (existing.has(nextFrom)) {
          nextFrom += 2
        }
      }
      return [
        ...prev,
        {
          fromHours: nextFrom,
          ca: 0,
          aw: 0,
          rev: 0,
        },
      ]
    })
  }

  const handleSaveRules = async () => {
    setRulesError(null)
    setRulesSavedSuccess(false)

    // At least one rule is required
    if (rules.length === 0) {
      setRulesError({
        title: 'Missing rules',
        message: 'Add at least one rule',
        action: 'Click + Add rule to configure daily targets.',
      })
      return
    }

    // Prevent duplicate class-hour values before save
    if (hasDuplicateClassHours(rules)) {
      setRulesError({
        title: 'Duplicate class hours',
        message: 'Each row needs a different number of class hours.',
        action: 'Enter a unique number of class hours for each row.',
      })
      return
    }

    // Every value must be a number of 0 or more
    for (const r of rules) {
      const values = [r.fromHours, r.ca, r.aw, r.rev]
      for (const v of values) {
        if (v === '' || v === null || v === undefined) {
          setRulesError({
            title: 'Invalid rule value',
            message: 'Every value must be a number of 0 or more.',
            action: 'Fill in all fields with numbers 0 or greater.',
          })
          return
        }
        const num = typeof v === 'number' ? v : parseFloat(String(v))
        if (isNaN(num) || num < 0) {
          setRulesError({
            title: 'Invalid rule value',
            message: 'Every value must be a number of 0 or more.',
            action: 'Enter 0 or a positive number.',
          })
          return
        }
      }
    }

    // Rows must be sorted by From. Sort them on save, and remove duplicate From values.
    const ruleMap = new Map<number, { fromHours: number; ca: number; aw: number; rev: number }>()
    for (const r of rules) {
      const fromVal = Number(r.fromHours)
      ruleMap.set(fromVal, {
        fromHours: fromVal,
        ca: Number(r.ca),
        aw: Number(r.aw),
        rev: Number(r.rev),
      })
    }

    const sortedRules = Array.from(ruleMap.values()).sort(
      (a, b) => a.fromHours - b.fromHours
    )

    if (sortedRules.length === 0) {
      setRulesError({
        title: 'Missing rules',
        message: 'Add at least one rule',
        action: 'Click + Add rule to configure daily targets.',
      })
      return
    }

    // Lock first row From value at 0
    sortedRules[0].fromHours = 0

    const finalLabels: MandatoryRuleLabels = {
      ca: ruleLabels.ca.trim().slice(0, 30) || DEFAULT_MANDATORY_RULE_LABELS.ca,
      aw: ruleLabels.aw.trim().slice(0, 30) || DEFAULT_MANDATORY_RULE_LABELS.aw,
      rev: ruleLabels.rev.trim().slice(0, 30) || DEFAULT_MANDATORY_RULE_LABELS.rev,
    }
    setRuleLabels(finalLabels)

    try {
      await saveMandatoryRules({ rules: sortedRules, labels: finalLabels })
      const refetched = await refetch()
      if (refetched.data?.settings?.rules) {
        setRules(
          refetched.data.settings.rules.map((r) => ({
            fromHours: r.fromHours,
            ca: r.ca,
            aw: r.aw,
            rev: r.rev,
          }))
        )
      } else {
        setRules(sortedRules)
      }
      if (refetched.data?.settings?.mandatory_rule_labels || refetched.data?.settings?.mandatoryRuleLabels) {
        setRuleLabels(
          refetched.data.settings.mandatory_rule_labels ??
            refetched.data.settings.mandatoryRuleLabels ??
            DEFAULT_MANDATORY_RULE_LABELS
        )
      }
      setRulesSavedSuccess(true)
      setTimeout(() => setRulesSavedSuccess(false), 3000)
    } catch (err) {
      setRulesError(translateError(err, 'Mandatory time rules'))
    }
  }

  const handleToggleNotifications = async () => {
    const nextVal = !notificationsEnabled
    setNotificationsEnabled(nextVal)
    try {
      await updateSettings({
        notifications_enabled: nextVal,
      })
    } catch (err) {
      setError(translateError(err, 'Notifications'))
    }
  }

  return (
    <AppLayout>
      <div className="space-y-[24px] animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              App Settings
            </h1>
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
          <div className="flex items-center gap-2 mb-6">
            <Sparkles className="size-5" style={{ color: currentAccentColor }} />
            <h3 className="font-semibold text-[20px] text-slate-900 dark:text-white">
              Appearance &amp; Palette
            </h3>
          </div>
          <ThemeSwitcher />
        </GlassCard>

        {/* 2. Revision gaps */}
        <div id="revision-gaps" className="scroll-mt-24">
          <GlassCard id="tour-settings-gaps" className="p-[24px] scroll-mt-24">
            <div className="flex items-center gap-2 mb-2 pb-3 border-b border-black/5 dark:border-white/10">
            <RotateCcw className="size-5" style={{ color: currentAccentColor }} />
            <h3 className="font-semibold text-[20px] text-slate-900 dark:text-white">
              Revision gaps
            </h3>
          </div>
          <p className="text-[13px] font-normal text-slate-600 dark:text-slate-400 mb-6">
            These are the days between your revisions. Syllabus and Exam tests use separate lists (defaults: 1, 7, 30 and 1, 2, 4, 7 days).
          </p>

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

            {/* Section 2: Exam tests */}
            <div>
              <div className="mb-3">
                <h4 className="font-semibold text-[16px] text-slate-900 dark:text-white">
                  Exam tests
                </h4>
                <p className="text-[13px] font-normal text-slate-600 dark:text-slate-400 mt-0.5">
                  Days between each revision for Exam topics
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
                      aria-label={`Remove Exam gap ${index + 1}`}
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
        </div>

        {/* 3. Mandatory time rules */}
        <div id="tour-settings-rules" className="scroll-mt-24">
          <GlassCard id="mandatory-time-rules" className="p-[24px] scroll-mt-24">
            <div className="flex items-center gap-2 mb-2 pb-3 border-b border-black/5 dark:border-white/10">
              <Clock className="size-5" style={{ color: currentAccentColor }} />
              <div>
                <h3 className="font-semibold text-[20px] text-slate-900 dark:text-white">
                  Mandatory time rules
                </h3>
              </div>
            </div>
            <p className="text-[13px] font-normal text-slate-600 dark:text-slate-400 mb-6">
              You can change the class hours, the study time for each section, and the names of the sections to suit your schedule. The first row (0) is for days with no class and stays fixed. Your study time for the day is picked automatically: the app adds up the class time you attend in the Classes section, and uses the last row whose class hours are at or below that total. Use a different number for each row.
            </p>

            <div>
              {/* Study section labels card (tour target for step 18) */}
              <div
                id="tour-settings-labels"
                className="p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/10 mb-6 scroll-mt-24"
              >
                <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <Tag className="size-4" style={{ color: currentAccentColor }} />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      Study section labels
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                    Rename CA, AW and Rev to match your routine
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Section 1 (CA)
                    </label>
                    <Input
                      type="text"
                      maxLength={30}
                      value={ruleLabels.ca}
                      onChange={(e) => handleLabelChange('ca', e.target.value)}
                      onBlur={() => handleLabelBlur('ca')}
                      placeholder="Current Affairs"
                      aria-label="Current Affairs column title"
                      title="Click to edit column title (max 30 chars)"
                      className="h-9 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 bg-white/70 dark:bg-slate-800/70"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Section 2 (AW)
                    </label>
                    <Input
                      type="text"
                      maxLength={30}
                      value={ruleLabels.aw}
                      onChange={(e) => handleLabelChange('aw', e.target.value)}
                      onBlur={() => handleLabelBlur('aw')}
                      placeholder="Answer Writing"
                      aria-label="Answer Writing column title"
                      title="Click to edit column title (max 30 chars)"
                      className="h-9 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 bg-white/70 dark:bg-slate-800/70"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Section 3 (Rev)
                    </label>
                    <Input
                      type="text"
                      maxLength={30}
                      value={ruleLabels.rev}
                      onChange={(e) => handleLabelChange('rev', e.target.value)}
                      onBlur={() => handleLabelBlur('rev')}
                      placeholder="Revision"
                      aria-label="Revision column title"
                      title="Click to edit column title (max 30 chars)"
                      className="h-9 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 bg-white/70 dark:bg-slate-800/70"
                    />
                  </div>
                </div>
              </div>

              {/* Table Column Labels */}
              <div className="grid grid-cols-[1fr_1fr_1fr_1fr_32px] gap-2 sm:gap-3 items-center mb-2 px-1">
                <div
                  className="text-[11px] sm:text-xs font-semibold tracking-wider text-slate-600 dark:text-slate-400 uppercase text-center truncate px-1"
                  title="Attended class hours"
                >
                  Attended class hours
                </div>
                <div
                  className="text-[11px] sm:text-xs font-semibold tracking-wider text-slate-600 dark:text-slate-400 uppercase text-center truncate px-1"
                  title={ruleLabels.ca}
                >
                  {ruleLabels.ca || 'CA'} (hrs)
                </div>
                <div
                  className="text-[11px] sm:text-xs font-semibold tracking-wider text-slate-600 dark:text-slate-400 uppercase text-center truncate px-1"
                  title={ruleLabels.aw}
                >
                  {ruleLabels.aw || 'AW'} (hrs)
                </div>
                <div
                  className="text-[11px] sm:text-xs font-semibold tracking-wider text-slate-600 dark:text-slate-400 uppercase text-center truncate px-1"
                  title={ruleLabels.rev}
                >
                  {ruleLabels.rev || 'Rev'} (hrs)
                </div>
                <div className="w-8 shrink-0" aria-hidden="true" />
              </div>

            {/* List of rules */}
            <div className="flex flex-col gap-[12px]">
              {rules.map((rule, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[1fr_1fr_1fr_1fr_32px] gap-2 sm:gap-3 items-center"
                >
                  <div>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={index === 0 ? 0 : rule.fromHours}
                      disabled={index === 0}
                      readOnly={index === 0}
                      onChange={(e) => handleRuleChange(index, 'fromHours', e.target.value)}
                      placeholder="0"
                      className={`h-10 text-xs sm:text-sm text-center font-normal tabular-nums ${
                        index === 0
                          ? 'bg-black/[0.03] dark:bg-white/[0.03] cursor-not-allowed text-slate-500 font-medium'
                          : duplicateIndices.has(index)
                          ? 'border-red-500 dark:border-red-500 focus:border-red-500 ring-1 ring-red-500/20'
                          : ''
                      }`}
                    />
                  </div>
                  <div>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={rule.ca}
                      onChange={(e) => handleRuleChange(index, 'ca', e.target.value)}
                      placeholder="0"
                      className="h-10 text-xs sm:text-sm text-center font-normal tabular-nums"
                    />
                  </div>
                  <div>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={rule.aw}
                      onChange={(e) => handleRuleChange(index, 'aw', e.target.value)}
                      placeholder="0"
                      className="h-10 text-xs sm:text-sm text-center font-normal tabular-nums"
                    />
                  </div>
                  <div>
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      value={rule.rev}
                      onChange={(e) => handleRuleChange(index, 'rev', e.target.value)}
                      placeholder="0"
                      className="h-10 text-xs sm:text-sm text-center font-normal tabular-nums"
                    />
                  </div>
                  {index === 0 ? (
                    <div className="size-8 shrink-0" aria-hidden="true" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRemoveRule(index)}
                      aria-label={`Remove rule ${index + 1}`}
                      title="Remove rule"
                      className="size-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer shrink-0"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Inline duplicate error near table */}
            {hasDuplicateFromHours && (
              <div
                className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                role="alert"
              >
                <AlertCircle className="size-3.5 shrink-0" />
                <span>Each row needs a different number of class hours.</span>
              </div>
            )}

            {/* + Add rule button */}
            <div className="pt-3">
              <button
                type="button"
                onClick={handleAddRule}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>+ Add rule</span>
              </button>
            </div>

            {/* Save Button at the bottom right of the card */}
            <div className="pt-4 flex flex-col gap-3 border-t border-black/5 dark:border-white/10 mt-[24px]">
              {rulesError && (
                <ErrorMessage
                  title={rulesError.title}
                  message={rulesError.message}
                  action={rulesError.action}
                />
              )}
              {rulesSavedSuccess && (
                <p className="text-xs font-medium text-green-600 dark:text-green-400 flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 shrink-0" />
                  <span>Mandatory time rules saved</span>
                </p>
              )}
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleSaveRules}
                  disabled={isSavingRules || isLoading || hasDuplicateFromHours}
                  className="h-[38px] px-5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  {isSavingRules ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : rulesSavedSuccess ? (
                    <CheckCircle2 className="size-3.5" />
                  ) : (
                    <Save className="size-3.5" />
                  )}
                  <span>
                    {isSavingRules ? 'Saving...' : rulesSavedSuccess ? 'Saved!' : 'Save'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </GlassCard>
        </div>

        {/* 4. Notifications */}
        <GlassCard className="p-[24px]">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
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
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Master switch for all Revizora notifications
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={notificationsEnabled}
                aria-label="Toggle notifications"
                onClick={handleToggleNotifications}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none',
                  notificationsEnabled ? 'bg-[var(--app-accent)]' : 'bg-slate-300 dark:bg-slate-700'
                )}
                style={{
                  backgroundColor: notificationsEnabled ? currentAccentColor : undefined,
                }}
              >
                <span
                  className={cn(
                    'pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out',
                    notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                  )}
                />
              </button>
            </div>

            <div className="pt-3 border-t border-black/5 dark:border-white/10 flex items-center justify-between">
              <div>
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Device Push Registration
                </span>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Allow push alerts on this browser
                </p>
              </div>
              <EnableNotifications />
            </div>
          </div>
        </GlassCard>

        {/* 6. Community & Telegram Support */}
        <GlassCard className="p-[24px]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <div
                className="size-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
                style={{
                  backgroundColor: `${currentAccentColor}1A`,
                  color: currentAccentColor,
                }}
              >
                <Send className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Join our Telegram group
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Connect with fellow aspirants, ask questions, and share study updates.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1 sm:pt-0 shrink-0">
              <a
                href={SUPPORT_TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all hover:opacity-95 active:scale-95 cursor-pointer w-full sm:w-auto"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                <Send className="size-3.5" />
                <span>Join Group</span>
              </a>
            </div>
          </div>
        </GlassCard>

        {/* 7. Guided Tour */}
        <GlassCard className="p-[24px]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className="size-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
                style={{
                  backgroundColor: `${currentAccentColor}1A`,
                  color: currentAccentColor,
                }}
              >
                <Sparkles className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Welcome walkthrough
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Replay the full interactive guided tour from Today through to Settings.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTourRunState({ status: 'running', step: 0 })
                if (typeof localStorage !== 'undefined') {
                  try {
                    const keysToRemove: string[] = []
                    for (let i = 0; i < localStorage.length; i++) {
                      const k = localStorage.key(i)
                      if (k && k.startsWith('revizora_tour_status_')) {
                        keysToRemove.push(k)
                      }
                    }
                    keysToRemove.forEach((k) => localStorage.removeItem(k))
                  } catch {}
                }
                router.push('/today')
              }}
              className="h-[40px] px-5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all cursor-pointer shrink-0 text-slate-800 dark:text-slate-200"
            >
              <Sparkles className="size-4" />
              <span>Replay tour</span>
            </button>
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
                router.push('/login')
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
