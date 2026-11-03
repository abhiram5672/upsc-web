'use client'

import React from 'react'
import Link from 'next/link'
import {
  Timer,
  RotateCcw,
  BarChart3,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  X,
  Sparkles,
  Link2,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react'
import { useTour, TOUR_STEPS } from '@/context/tour-context'
import { useAppTheme } from '@/context/theme-context'

export function ProductTourModal() {
  const {
    isOpen,
    currentStep,
    totalSteps,
    currentStepData,
    nextStep,
    prevStep,
    skipTour,
    completeTour,
    goToStep,
  } = useTour()

  const { currentAccentColor, currentAccentForeground } = useAppTheme()

  if (!isOpen) return null

  const isFirstStep = currentStep === 0
  const isLastStep = currentStep === totalSteps - 1

  const getStepIcon = (iconName: string) => {
    switch (iconName) {
      case 'timer':
        return <Timer className="size-5" />
      case 'rotate-ccw':
        return <RotateCcw className="size-5" />
      case 'barchart':
        return <BarChart3 className="size-5" />
      case 'book-open':
        return <BookOpen className="size-5" />
      default:
        return <Sparkles className="size-5" />
    }
  }

  const getPrimaryStepIcon = (stepIndex: number) => {
    switch (stepIndex) {
      case 0:
        return <Timer className="size-6 sm:size-7" />
      case 1:
        return <RotateCcw className="size-6 sm:size-7" />
      case 2:
        return <BarChart3 className="size-6 sm:size-7" />
      case 3:
        return <BookOpen className="size-6 sm:size-7" />
      default:
        return <Sparkles className="size-6 sm:size-7" />
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 dark:bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
    >
      {/* Click outside backdrop to exit/skip */}
      <div className="absolute inset-0" onClick={skipTour} aria-hidden="true" />

      {/* Main Glassmorphic Tour Dialog */}
      <div
        className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-3xl border border-white/60 dark:border-white/10 bg-white/90 dark:bg-[#0B1220]/95 backdrop-blur-2xl shadow-2xl text-slate-900 dark:text-white overflow-hidden animate-in zoom-in-95 duration-200"
        style={{
          boxShadow: '0 24px 64px -12px rgba(0, 0, 0, 0.35)',
        }}
      >
        {/* Progress Bar Line at Very Top */}
        <div className="h-1.5 w-full bg-black/5 dark:bg-white/10">
          <div
            className="h-full transition-all duration-300 ease-out"
            style={{
              width: `${((currentStep + 1) / totalSteps) * 100}%`,
              backgroundColor: currentAccentColor,
            }}
          />
        </div>

        {/* Header Bar */}
        <div className="px-6 pt-5 pb-3 flex items-center justify-between border-b border-black/5 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wider uppercase tabular-nums"
              style={{
                backgroundColor: `${currentAccentColor}1F`,
                color: currentAccentColor,
              }}
            >
              Step {currentStep + 1} of {totalSteps}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 hidden sm:inline">
              {currentStepData.priorityBadge}
            </span>
          </div>

          <button
            type="button"
            onClick={skipTour}
            className="text-xs font-semibold px-2.5 py-1.5 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer inline-flex items-center gap-1"
            title="Skip Tour (Esc)"
          >
            <span>Skip Walkthrough</span>
            <X className="size-4" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Main Title & Hero Banner */}
          <div className="flex items-start gap-4">
            <div
              className="size-12 sm:size-14 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
            >
              {getPrimaryStepIcon(currentStep)}
            </div>

            <div className="space-y-1 min-w-0">
              <span className="text-[11px] sm:text-xs font-bold tracking-wider uppercase text-slate-400 block sm:hidden">
                {currentStepData.priorityBadge}
              </span>
              <h2
                id="tour-modal-title"
                className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight"
              >
                {currentStepData.title}
              </h2>
              <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                {currentStepData.subtitle}
              </p>
            </div>
          </div>

          {/* Description */}
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {currentStepData.description}
          </p>

          {/* Core Highlights Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {currentStepData.highlights.map((h, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-black/5 dark:border-white/5 bg-black/[0.02] dark:bg-white/[0.03] space-y-1.5 transition-all hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
              >
                <div
                  className="size-7 rounded-xl flex items-center justify-center"
                  style={{
                    backgroundColor: `${currentAccentColor}1F`,
                    color: currentAccentColor,
                  }}
                >
                  {getStepIcon(h.iconName)}
                </div>
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                  {h.title}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {h.detail}
                </p>
              </div>
            ))}
          </div>

          {/* Connection Mapping Section (Requirement 3) */}
          <div
            className="p-4 rounded-2xl border transition-all"
            style={{
              borderColor: `${currentAccentColor}33`,
              backgroundColor: `${currentAccentColor}0A`,
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className="size-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                style={{
                  backgroundColor: `${currentAccentColor}20`,
                  color: currentAccentColor,
                }}
              >
                <Link2 className="size-4" />
              </div>
              <div className="space-y-1">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider block"
                  style={{ color: currentAccentColor }}
                >
                  How This Connects Across Modules
                </span>
                <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                  {currentStepData.connectionText}
                </p>
              </div>
            </div>
          </div>

          {/* Direct Feature Deep-Dive Shortcut */}
          {currentStepData.actionHref && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Want to explore right away?
              </span>
              <Link
                href={currentStepData.actionHref}
                onClick={skipTour}
                className="text-xs font-semibold inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:underline transition-colors ml-auto"
              >
                <span>{currentStepData.actionLabel}</span>
                <ExternalLink className="size-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Footer Navigation Bar */}
        <div className="px-6 py-4 border-t border-black/5 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 bg-black/[0.01] dark:bg-white/[0.01] shrink-0">
          {/* Step Dots Indicators */}
          <div className="flex items-center gap-2">
            {TOUR_STEPS.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => goToStep(idx)}
                aria-label={`Jump to step ${idx + 1}`}
                className={`transition-all rounded-full cursor-pointer ${
                  currentStep === idx
                    ? 'w-7 h-2.5 rounded-full'
                    : 'size-2.5 bg-black/20 dark:bg-white/20 hover:bg-black/40 dark:hover:bg-white/40'
                }`}
                style={
                  currentStep === idx
                    ? { backgroundColor: currentAccentColor }
                    : undefined
                }
              />
            ))}
            <span className="text-[11px] font-medium text-slate-400 ml-1.5 hidden sm:inline">
              Use ← / → keys
            </span>
          </div>

          {/* Stepper Buttons */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            {!isFirstStep && (
              <button
                type="button"
                onClick={prevStep}
                className="h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold border border-black/10 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="size-4" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={isLastStep ? completeTour : nextStep}
              className="flex-1 sm:flex-none h-10 px-5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-all hover:opacity-95 active:scale-95 cursor-pointer"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              {isLastStep ? (
                <>
                  <CheckCircle2 className="size-4" />
                  <span>Get Started</span>
                </>
              ) : (
                <>
                  <span>Next Step</span>
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
