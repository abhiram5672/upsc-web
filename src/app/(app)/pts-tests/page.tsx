'use client'

import React, { Suspense } from 'react'
import { PtsView } from '@/components/features/pts/pts-view'

export default function PtsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#E6ECF5] dark:bg-[#0B1220]">
          <div className="size-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      }
    >
      <PtsView />
    </Suspense>
  )
}
