'use client'

import React, { Suspense } from 'react'
import { SettingsView } from '@/components/features/settings/settings-view'
import { CoreTour } from '@/components/tour/core-tour'

export default function SettingsPage() {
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
      <SettingsView />
      <CoreTour page="settings" />
    </Suspense>
  )
}
