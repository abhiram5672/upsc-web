import React from 'react'
import { cn } from '@/lib/utils'

export interface OfflineNoticeProps {
  className?: string
}

export function OfflineNotice({ className }: OfflineNoticeProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl',
        'border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
        'text-sm font-medium shadow-xs',
        className
      )}
    >
      <span aria-hidden="true" className="select-none text-base">
        📡
      </span>
      <span>You seem to be offline. Check your connection and try again.</span>
    </div>
  )
}
