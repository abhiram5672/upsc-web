'use client'

import React, { useState, useEffect } from 'react'
import {
  Settings as SettingsIcon,
  Sparkles,
  Save,
  RotateCcw,
  Clock,
  User,
  LogOut,
  Plus,
  Trash2,
  CheckCircle2,
  Loader2,
  Sliders,
  Award,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { ThemeSwitcher } from '@/components/theme-switcher'
import { useAppTheme } from '@/context/theme-context'
import { createClient } from '@/lib/supabase/client'
import { parseAppSettings, DEFAULT_APP_SETTINGS, type AppSettings } from '@/lib/settings'
import { signOut } from '@/lib/auth'

function SettingsContent() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [userEmail, setUserEmail] = useState<string | null>(null)

  // Settings state
  const [gaps, setGaps] = useState<number[]>([1, 7, 30])
  const [ptsGaps, setPtsGaps] = useState<number[]>([1, 2, 4, 7])
  const [newGapInput, setNewGapInput] = useState('')
  const [newPtsGapInput, setNewPtsGapInput] = useState('')

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          setUserEmail(user.email || user.phone || 'Aspirant')
          const { data } = await supabase
            .from('settings')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle()

          if (data) {
            const parsed = parseAppSettings(data)
            setGaps(parsed.revisionGaps)
            setPtsGaps(parsed.ptsRevisionGaps)
          }
        }
      } catch {
        // Fallback
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setSavedSuccess(false)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase.from('settings').upsert({
          user_id: user.id,
          revision_gaps: gaps,
          pts_revision_gaps: ptsGaps,
          mandatory_rules: DEFAULT_APP_SETTINGS.rules,
        })
      }
      setSavedSuccess(true)
      setTimeout(() => setSavedSuccess(false), 3000)
    } catch {
      // Error handling
    } finally {
      setSaving(false)
    }
  }

  const handleAddGap = () => {
    const val = parseInt(newGapInput, 10)
    if (!isNaN(val) && val > 0 && !gaps.includes(val)) {
      const updated = [...gaps, val].sort((a, b) => a - b)
      setGaps(updated)
      setNewGapInput('')
    }
  }

  const handleRemoveGap = (index: number) => {
    if (gaps.length <= 1) return
    const updated = gaps.filter((_, i) => i !== index)
    setGaps(updated)
  }

  const handleAddPtsGap = () => {
    const val = parseInt(newPtsGapInput, 10)
    if (!isNaN(val) && val > 0 && !ptsGaps.includes(val)) {
      const updated = [...ptsGaps, val].sort((a, b) => a - b)
      setPtsGaps(updated)
      setNewPtsGapInput('')
    }
  }

  const handleRemovePtsGap = (index: number) => {
    if (ptsGaps.length <= 1) return
    const updated = ptsGaps.filter((_, i) => i !== index)
    setPtsGaps(updated)
  }

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xs font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Configuration &amp; Personalization
              </span>
              <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: `${currentAccentColor}1F`,
                  color: currentAccentColor,
                }}
              >
                Settings v2.0
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              App Settings
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Customize spaced repetition gaps, themes, daily study targets, and account
            </p>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold shadow-md hover:opacity-95 active:scale-95 transition-all cursor-pointer self-start sm:self-auto disabled:opacity-50"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : savedSuccess ? (
              <CheckCircle2 className="size-4" />
            ) : (
              <Save className="size-4" />
            )}
            <span>{saving ? 'Saving...' : savedSuccess ? 'Saved!' : 'Save Settings'}</span>
          </button>
        </div>

        {/* 1. Theme & Appearance */}
        <GlassCard className="p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="size-5" style={{ color: currentAccentColor }} />
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
              Appearance &amp; Palette
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
            Choose System, Light, or Dark mode with one of the 5 UPSC Flutter accent palettes.
          </p>
          <ThemeSwitcher />
        </GlassCard>

        {/* 2. Spaced Repetition Gaps */}
        <GlassCard className="p-6 sm:p-8">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2">
              <RotateCcw className="size-5" style={{ color: currentAccentColor }} />
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  Syllabus Revision Gaps
                </h3>
                <p className="text-xs text-slate-500">
                  Days between each revision cycle after marking a topic complete
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {gaps.map((gap, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5"
                >
                  <span className="text-xs font-bold text-slate-500">Rev {index + 1}:</span>
                  <span className="text-sm font-black text-slate-900 dark:text-white">{gap}d</span>
                  {gaps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveGap(index)}
                      className="text-slate-400 hover:text-red-500 p-0.5"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 max-w-xs">
              <Input
                type="number"
                min={1}
                value={newGapInput}
                onChange={(e) => setNewGapInput(e.target.value)}
                placeholder="Days (e.g. 60)"
                className="h-10 text-sm"
              />
              <button
                type="button"
                onClick={handleAddGap}
                disabled={!newGapInput}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl text-xs font-bold border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/90 disabled:opacity-40"
              >
                <Plus className="size-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </GlassCard>

        {/* 2b. PTS Revision Gaps */}
        <GlassCard className="p-6 sm:p-8">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Award className="size-5" style={{ color: currentAccentColor }} />
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  PTS Revision Gaps
                </h3>
                <p className="text-xs text-slate-500">
                  Days between each revision cycle for Prelims Test Series topics (default: 1, 2, 4, 7 days)
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {ptsGaps.map((gap, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5"
                >
                  <span className="text-xs font-bold text-slate-500">Rev {index + 1}:</span>
                  <span className="text-sm font-black text-slate-900 dark:text-white">{gap}d</span>
                  {ptsGaps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePtsGap(index)}
                      className="text-slate-400 hover:text-red-500 p-0.5"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 max-w-xs">
              <Input
                type="number"
                min={1}
                value={newPtsGapInput}
                onChange={(e) => setNewPtsGapInput(e.target.value)}
                placeholder="Days (e.g. 14)"
                className="h-10 text-sm"
              />
              <button
                type="button"
                onClick={handleAddPtsGap}
                disabled={!newPtsGapInput}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl text-xs font-bold border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/90 disabled:opacity-40"
              >
                <Plus className="size-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </GlassCard>

        {/* 3. Account Information */}
        <GlassCard className="p-6 sm:p-8">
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

export default function SettingsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#E6ECF5] dark:bg-[#0B1220] flex items-center justify-center p-6">
          <div className="w-full max-w-5xl space-y-4 animate-pulse">
            <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
            <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-3xl" />
          </div>
        </div>
      }
    >
      <SettingsContent />
    </React.Suspense>
  )
}
