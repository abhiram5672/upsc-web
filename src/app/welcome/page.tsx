'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Compass, Layers, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react'
import { useAppTheme } from '@/context/theme-context'
import { GlassCard } from '@/components/ui/glass-card'
import { markWelcomeSeen } from '@/lib/welcome'

type WelcomeStep = 'splash' | 'start' | 'tour_placeholder' | 'features_placeholder'

export default function WelcomePage() {
  const router = useRouter()
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [step, setStep] = useState<WelcomeStep>('splash')
  const [isMarkingSeen, setIsMarkingSeen] = useState(false)

  // 1. Splash auto-advance after 1.5 seconds (or on user tap)
  useEffect(() => {
    if (step !== 'splash') return
    const timer = setTimeout(() => {
      setStep('start')
    }, 1500)
    return () => clearTimeout(timer)
  }, [step])

  const advanceFromSplash = () => {
    if (step === 'splash') {
      setStep('start')
    }
  }

  // Helper to mark welcome seen and transition
  const handleOption = useCallback(
    async (nextStep: WelcomeStep | 'navigate_today') => {
      if (isMarkingSeen) return
      setIsMarkingSeen(true)
      try {
        await markWelcomeSeen()
      } catch {
        // Continue even if network error so user is never blocked
      } finally {
        setIsMarkingSeen(false)
        if (nextStep === 'navigate_today') {
          router.push('/today')
        } else {
          setStep(nextStep)
        }
      }
    },
    [isMarkingSeen, router]
  )

  const handleSkip = useCallback(() => {
    handleOption('navigate_today')
  }, [handleOption])

  return (
    <main className="min-h-screen relative flex items-center justify-center p-4 sm:p-6 overflow-hidden select-none">
      {/* ---------------------------------------------------- */}
      {/* SCREEN 1: SPLASH SCREEN                              */}
      {/* ---------------------------------------------------- */}
      {step === 'splash' && (
        <div
          role="button"
          tabIndex={0}
          onClick={advanceFromSplash}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') advanceFromSplash()
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center cursor-pointer transition-opacity duration-300"
          style={{ backgroundColor: currentAccentColor }}
          aria-label="Tap to skip splash screen"
        >
          {/* Top-Right Skip Button */}
          <div className="absolute top-5 right-5 sm:top-7 sm:right-7 z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                handleSkip()
              }}
              disabled={isMarkingSeen}
              aria-label="Skip welcome"
              className="px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold tracking-wide bg-black/15 hover:bg-black/25 text-white/90 hover:text-white transition-all cursor-pointer backdrop-blur-md"
            >
              Skip
            </button>
          </div>

          {/* BrainGenie-Style Logo Text Centred on Accent Colour */}
          <div className="flex flex-col items-center justify-center px-6 text-center animate-in zoom-in-95 duration-500">
            <div className="relative inline-block">
              <span className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tight text-white drop-shadow-sm font-sans">
                Revizora
              </span>
              <span className="block mt-2 h-1 w-24 mx-auto rounded-full bg-white/40" />
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* SCREEN 2: START SCREEN                               */}
      {/* ---------------------------------------------------- */}
      {step === 'start' && (
        <div className="w-full max-w-md mx-auto z-10 animate-in fade-in zoom-in-95 duration-300">
          <GlassCard className="p-6 sm:p-8 shadow-2xl relative border-white/40 dark:border-white/10">
            {/* Top-Right Skip Button */}
            <div className="absolute top-5 right-5 sm:top-6 sm:right-6">
              <button
                type="button"
                onClick={handleSkip}
                disabled={isMarkingSeen}
                aria-label="Skip welcome"
                className="px-3 py-1 rounded-full text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                Skip
              </button>
            </div>

            {/* Brand Header */}
            <div className="pt-2 pb-6 text-center">
              <div
                className="size-12 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-sm"
                style={{
                  backgroundColor: `${currentAccentColor}1A`,
                  color: currentAccentColor,
                }}
              >
                <Sparkles className="size-6" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Welcome to Revizora
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
                {"Let's get your study plan set up."}
              </p>
            </div>

            {/* Three Full-Width Action Buttons */}
            <div className="space-y-3 pt-2">
              {/* Option 1: Quick Tour */}
              <button
                type="button"
                onClick={() => handleOption('tour_placeholder')}
                disabled={isMarkingSeen}
                className="w-full min-h-[52px] sm:min-h-[56px] px-5 py-3 rounded-2xl font-semibold text-sm sm:text-base flex items-center justify-between gap-3 shadow-md transition-all active:scale-[0.99] hover:opacity-95 cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                <span className="flex items-center gap-2.5">
                  <Compass className="size-5 shrink-0" />
                  <span>Take a quick tour</span>
                </span>
                <ArrowRight className="size-4 shrink-0 opacity-80" />
              </button>

              {/* Option 2: Explore Features */}
              <button
                type="button"
                onClick={() => handleOption('features_placeholder')}
                disabled={isMarkingSeen}
                className="w-full min-h-[52px] sm:min-h-[56px] px-5 py-3 rounded-2xl font-semibold text-sm sm:text-base flex items-center justify-between gap-3 border border-slate-200 dark:border-slate-700/80 bg-white/60 dark:bg-slate-800/60 hover:bg-white/90 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                <span className="flex items-center gap-2.5">
                  <Layers className="size-5 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>Explore features</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-slate-400" />
              </button>

              {/* Option 3: Start Using the App */}
              <button
                type="button"
                onClick={() => handleOption('navigate_today')}
                disabled={isMarkingSeen}
                className="w-full min-h-[52px] sm:min-h-[56px] px-5 py-3 rounded-2xl font-semibold text-sm sm:text-base flex items-center justify-between gap-3 border border-slate-200/70 dark:border-slate-700/50 bg-slate-100/70 dark:bg-slate-900/60 hover:bg-slate-200/80 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-200 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                <span className="flex items-center gap-2.5">
                  <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
                  <span>Start using the app</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-slate-400" />
              </button>
            </div>
          </GlassCard>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* PLACEHOLDER: TOUR (PHASE 2)                          */}
      {/* ---------------------------------------------------- */}
      {step === 'tour_placeholder' && (
        <div className="w-full max-w-md mx-auto z-10 animate-in fade-in zoom-in-95 duration-200">
          <GlassCard className="p-6 sm:p-8 shadow-2xl relative border-white/40 dark:border-white/10 text-center">
            {/* Top-Right Skip */}
            <div className="absolute top-5 right-5 sm:top-6 sm:right-6">
              <button
                type="button"
                onClick={handleSkip}
                aria-label="Skip to dashboard"
                className="px-3 py-1 rounded-full text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                Skip
              </button>
            </div>

            <div
              className="size-14 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-sm"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
            >
              <Compass className="size-7" />
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Quick Tour (Phase 2)
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Interactive tour steps will be built in Phase 2. Your study command center is ready.
            </p>

            <button
              type="button"
              onClick={() => router.push('/today')}
              className="mt-6 w-full min-h-[50px] px-5 py-3 rounded-2xl font-semibold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99] cursor-pointer"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="size-4" />
            </button>
          </GlassCard>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* PLACEHOLDER: FEATURES (PHASE 3)                      */}
      {/* ---------------------------------------------------- */}
      {step === 'features_placeholder' && (
        <div className="w-full max-w-md mx-auto z-10 animate-in fade-in zoom-in-95 duration-200">
          <GlassCard className="p-6 sm:p-8 shadow-2xl relative border-white/40 dark:border-white/10 text-center">
            {/* Top-Right Skip */}
            <div className="absolute top-5 right-5 sm:top-6 sm:right-6">
              <button
                type="button"
                onClick={handleSkip}
                aria-label="Skip to dashboard"
                className="px-3 py-1 rounded-full text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                Skip
              </button>
            </div>

            <div
              className="size-14 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-sm"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
            >
              <Layers className="size-7" />
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Feature Explorer (Phase 3)
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              The guided feature explorer is coming in Phase 3. Dive into your syllabus and revision queues right now.
            </p>

            <button
              type="button"
              onClick={() => router.push('/today')}
              className="mt-6 w-full min-h-[50px] px-5 py-3 rounded-2xl font-semibold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99] cursor-pointer"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="size-4" />
            </button>
          </GlassCard>
        </div>
      )}
    </main>
  )
}
