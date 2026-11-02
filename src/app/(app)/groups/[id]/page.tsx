'use client'

import React, { use, Suspense } from 'react'
import { GroupDetailView } from '@/components/features/groups/group-detail-view'

function GroupDetailContent({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  return <GroupDetailView groupId={id} />
}

export default function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#E6ECF5] dark:bg-[#0B1220]">
          <div className="size-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      }
    >
      <GroupDetailContent params={params} />
    </Suspense>
  )
}
