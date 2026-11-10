'use client'

import React, { use, Suspense } from 'react'
import { GroupDetailView } from '@/components/features/groups/group-detail-view'
import { CoreTour } from '@/components/tour/core-tour'

export default function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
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
      <GroupDetailView groupId={id} />
      <CoreTour page="groups" />
    </Suspense>
  )
}
