'use client'

import React from 'react'
import { RotateCcw, Check, Loader2 } from 'lucide-react'
import { getKolkataTodayString } from '@/lib/kolkata-date'

export interface RevisionActionButtonProps {
  id?: string
  nextDue: string | null
  revisionLog?: string[]
  isLoading?: boolean
  onLog: () => void | Promise<void>
  currentAccentColor: string
  currentAccentForeground: string
  className?: string
}

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return '-'
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    const day = String(d.getDate()).padStart(2, '0')
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const year = d.getFullYear()
    return `${day}/${month}/${year}`
  } catch {
    return dateStr
  }
}

export function getUtcTodayString(): string {
  return new Date().toISOString().split('T')[0]
}

export function toUtcDatePart(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null
  return dateStr.split('T')[0]
}

export type RevisionActionState =
  | { type: 'DONE' }
  | { type: 'UPCOMING'; formattedDate: string }
  | { type: 'DUE_TODAY' }

export function getRevisionActionState(
  nextDue: string | null,
  revisionLog: string[] = []
): RevisionActionState {
  const today = getKolkataTodayString()

  // 1. Already logged today (the last revision_log entry is today in Kolkata time)
  if (revisionLog.length > 0) {
    const lastLog = toUtcDatePart(revisionLog[revisionLog.length - 1])
    if (lastLog === today) {
      return { type: 'DONE' }
    }
  }

  // 2. Due on a later date in Kolkata time
  const due = toUtcDatePart(nextDue)
  if (due && due > today) {
    return {
      type: 'UPCOMING',
      formattedDate: formatDate(due),
    }
  }

  // 3. Due today (or overdue) and not yet logged today
  return { type: 'DUE_TODAY' }
}

export function RevisionActionButton({
  id,
  nextDue,
  revisionLog = [],
  isLoading = false,
  onLog,
  currentAccentColor,
  currentAccentForeground,
  className = '',
}: RevisionActionButtonProps) {
  const state = getRevisionActionState(nextDue, revisionLog)

  // State 2: Already logged today (the last revision_log entry is today)
  if (state.type === 'DONE') {
    return (
      <button
        id={id}
        type="button"
        disabled
        aria-disabled="true"
        title="Already logged today"
        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] h-11 sm:h-[38px] px-3.5 rounded-xl text-[14px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 cursor-not-allowed opacity-90 shrink-0 select-none ${className}`}
      >
        <Check className="size-4 stroke-[2.5]" />
        <span>Done</span>
      </button>
    )
  }

  // State 3: Due on a later date
  if (state.type === 'UPCOMING') {
    return (
      <span
        id={id}
        aria-disabled="true"
        className={`inline-flex items-center min-h-[44px] sm:min-h-0 text-[13px] font-medium text-slate-400 dark:text-slate-500 cursor-not-allowed select-none shrink-0 ${className}`}
      >
        Upcoming · {state.formattedDate}
      </span>
    )
  }

  // State 1: Due today and not yet logged today
  return (
    <button
      id={id}
      type="button"
      onClick={onLog}
      disabled={isLoading}
      className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] h-11 sm:h-[38px] px-3.5 rounded-xl text-[14px] font-semibold shadow-xs hover:opacity-90 active:scale-95 cursor-pointer disabled:opacity-50 transition-all shrink-0 ${className}`}
      style={{
        backgroundColor: currentAccentColor,
        color: currentAccentForeground,
      }}
    >
      {isLoading ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <RotateCcw className="size-3.5" />
      )}
      <span>Log Revision</span>
    </button>
  )
}
