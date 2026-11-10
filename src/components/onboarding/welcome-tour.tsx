'use client'

import React from 'react'
import {
  Onborda,
  OnbordaProvider,
  useOnborda,
  type CardComponentProps,
  type OnbordaProps,
} from 'onborda'
import { Sparkles, Target, GraduationCap, CheckSquare, X } from 'lucide-react'
import { useAppTheme } from '@/context/theme-context'
import { cn } from '@/lib/utils'

export type Tour = OnbordaProps['steps'][number]

export const WELCOME_TOUR_STEPS: Tour[] = [
  {
    tour: 'welcome',
    steps: [
      {
        icon: <Sparkles className="size-4" />,
        title: 'Welcome to Revizora',
        content: 'A quick tour of your daily study dashboard.',
        selector: '#onborda-today-banner',
        side: 'bottom',
        pointerPadding: 16,
        pointerRadius: 16,
      },
      {
        icon: <Target className="size-4" />,
        title: 'Your daily targets',
        content: 'Progress rings compare your logged hours with your allocation.',
        selector: '#onborda-today-progress',
        side: 'bottom',
        pointerPadding: 16,
        pointerRadius: 16,
      },
      {
        icon: <GraduationCap className="size-4" />,
        title: "Today's classes",
        content: 'Mark attendance here. Your study targets update automatically.',
        selector: '#onborda-today-classes',
        side: 'top',
        pointerPadding: 16,
        pointerRadius: 16,
      },
      {
        icon: <CheckSquare className="size-4" />,
        title: 'To-Do list',
        content: 'Add syllabus items, exam topics and custom tasks from here.',
        selector: '#onborda-todo-fab',
        side: 'top',
        pointerPadding: 12,
        pointerRadius: 999,
      },
    ],
  },
]

function WelcomeCard({
  step,
  currentStep,
  totalSteps,
  nextStep,
  prevStep,
  arrow,
}: CardComponentProps) {
  const { closeOnborda } = useOnborda()
  const { currentAccentColor, currentAccentForeground } = useAppTheme()

  const isLast = currentStep === totalSteps - 1

  const handleDone = () => {
    try {
      localStorage.setItem('revizora_welcome_done', '1')
    } catch {
      // ignore in incognito / restricted environments
    }
    closeOnborda()
  }

  const handleDismiss = () => {
    try {
      localStorage.setItem('revizora_welcome_done', '1')
    } catch {
      // ignore
    }
    closeOnborda()
  }

  return (
    <div
      className={cn(
        'relative max-w-[300px] w-[min(300px,calc(100vw-32px))]',
        'rounded-2xl p-4 sm:p-5',
        'border-[1.2px] border-white/70 dark:border-white/15',
        'bg-white/95 dark:bg-slate-900/95',
        'backdrop-blur-xl',
        'shadow-[0_12px_40px_0_rgba(11,18,32,0.18)] dark:shadow-[0_12px_40px_0_rgba(0,0,0,0.6)]',
        'text-slate-900 dark:text-slate-100',
        'transition-all duration-200'
      )}
    >
      {/* Arrow element from Onborda styled with background-matching currentColor */}
      <div className="text-white/95 dark:text-slate-900/95 pointer-events-none">
        {arrow}
      </div>

      {/* Header: Icon, Step Counter, and Close Button */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          {step.icon && (
            <div
              className="size-8 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              {typeof step.icon === 'string' ? (
                <span className="text-sm font-bold">{step.icon}</span>
              ) : (
                step.icon
              )}
            </div>
          )}
          <span className="text-xs font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400 tabular-nums">
            {currentStep + 1} / {totalSteps}
          </span>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="size-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          aria-label="Close tour"
          title="Close tour"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {/* Title */}
      <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight leading-snug mb-1.5">
        {step.title}
      </h3>

      {/* Content */}
      <div className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
        {step.content}
      </div>

      {/* Controls: Back & Next/Done */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5 dark:border-white/10">
        <div>
          {currentStep > 0 ? (
            <button
              type="button"
              onClick={prevStep}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 transition-all cursor-pointer"
            >
              Back
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDismiss}
              className="text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
            >
              Skip
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={isLast ? handleDone : nextStep}
          className="px-4 py-1.5 rounded-xl text-xs font-semibold shadow-sm transition-all duration-150 transform-gpu active:scale-95 cursor-pointer"
          style={{
            backgroundColor: currentAccentColor,
            color: currentAccentForeground,
          }}
        >
          {isLast ? 'Done' : 'Next'}
        </button>
      </div>
    </div>
  )
}

export function WelcomeTour({ children }: { children: React.ReactNode }) {
  return (
    <OnbordaProvider>
      <Onborda
        steps={WELCOME_TOUR_STEPS}
        cardComponent={WelcomeCard}
        shadowOpacity="0.6"
      >
        {children}
      </Onborda>
    </OnbordaProvider>
  )
}
