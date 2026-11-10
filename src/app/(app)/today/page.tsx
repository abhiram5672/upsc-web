'use client'

import React, { Suspense } from 'react'
import { TodayView } from '@/components/features/today/today-view'
import { StartWelcomeTour } from '@/components/onboarding/start-welcome-tour'

export default function TodayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#E6ECF5] dark:bg-[#0B1220] flex items-center justify-center p-6">
          <div className="w-full max-w-5xl space-y-4 animate-pulse">
            <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
            <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-3xl" />
          </div>
        </div>
      }
    >
      <TodayView />
      <StartWelcomeTour />
    </Suspense>
  )
}
