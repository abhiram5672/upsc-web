'use client'

import React, { useState } from 'react'
import {
  CheckCircle2,
  Circle,
  RotateCcw,
  Undo2,
  ChevronDown,
  ChevronUp,
  Check,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import type { TopicItem } from '@/hooks/use-syllabus'

interface TopicCardProps {
  topic: TopicItem
  onToggleTopicDone: (topicId: string, done: boolean) => Promise<void>
  onToggleSubtopicDone: (subtopicId: string, done: boolean) => Promise<void>
  onCompleteRevision: (topicId: string) => Promise<void>
  onUndoRevision: (topicId: string) => Promise<void>
}

function formatDate(dateStr: string | null): string {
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

export function TopicCard({
  topic,
  onToggleTopicDone,
  onToggleSubtopicDone,
  onCompleteRevision,
  onUndoRevision,
}: TopicCardProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [expanded, setExpanded] = useState(topic.hasSubtopics && !topic.isDone)
  const [actionLoading, setActionLoading] = useState(false)

  const { subsDone, subsTotal, hasSubtopics, isDone, stage } = topic
  const progressRatio = subsTotal > 0 ? subsDone / subsTotal : isDone ? 1 : 0
  const progressPercent = Math.round(progressRatio * 100)

  // Status string logic mirroring Flutter TopicTile._status
  let statusText = 'Not finished'
  if (topic.completed_on != null && topic.next_due == null) {
    statusText = 'All revisions done'
  } else if (topic.completed_on != null) {
    statusText = `Revision ${stage + 1} · next ${formatDate(topic.next_due)}`
  } else if (hasSubtopics) {
    statusText = `${subsDone}/${subsTotal} subtopics done`
  }

  const handleToggleDone = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setActionLoading(true)
    try {
      await onToggleTopicDone(topic.id, !isDone)
    } finally {
      setActionLoading(false)
    }
  }

  const handleCompleteRev = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setActionLoading(true)
    try {
      await onCompleteRevision(topic.id)
    } finally {
      setActionLoading(false)
    }
  }

  const handleUndoRev = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setActionLoading(true)
    try {
      await onUndoRevision(topic.id)
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <GlassCard className="transition-all duration-200 overflow-hidden">
      {/* Clickable Header for Collapsing/Expanding */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="p-4 sm:p-5 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5 flex-1 min-w-0">
            {/* Topic Title & Subtopic Count */}
            <div className="flex items-baseline gap-2 flex-wrap">
              <h4 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {topic.topic}
              </h4>
              {hasSubtopics && (
                <span className="text-xs font-semibold text-slate-400">
                  {subsDone}/{subsTotal}
                </span>
              )}
            </div>

            {/* Subtopic Progress Bar */}
            {hasSubtopics && (
              <div className="w-full max-w-xs h-1.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: `${progressPercent}%`,
                    backgroundColor: isDone ? '#10B981' : currentAccentColor,
                  }}
                />
              </div>
            )}

            {/* Status Text & Badges */}
            <div className="flex items-center gap-2 pt-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  isDone
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {statusText}
              </span>

              {stage > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-black/5 dark:bg-white/5 text-slate-600 dark:text-slate-300">
                  <RotateCcw className="size-3" />
                  <span>Stage {stage}</span>
                </span>
              )}
            </div>
          </div>

          {/* Quick Action Button & Expand Chevron */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleDone}
              disabled={actionLoading}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs ${
                isDone
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                  : 'bg-black/5 dark:bg-white/5 text-slate-700 dark:text-slate-300 border border-black/10 dark:border-white/10 hover:bg-black/10'
              }`}
            >
              {isDone ? (
                <>
                  <Check className="size-3.5 stroke-[3]" />
                  <span>Completed</span>
                </>
              ) : (
                <>
                  <Circle className="size-3.5" />
                  <span>Mark complete</span>
                </>
              )}
            </button>

            <button
              type="button"
              aria-label={expanded ? 'Collapse' : 'Expand'}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            >
              {expanded ? (
                <ChevronUp className="size-4" />
              ) : (
                <ChevronDown className="size-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Expanded Details: Actions & Subtopics */}
      {expanded && (
        <div className="px-4 pb-5 sm:px-5 border-t border-black/5 dark:border-white/10 pt-4 space-y-4 animate-in slide-in-from-top-1 duration-200">
          {/* Action Row */}
          <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Layers className="size-3.5" />
              <span>
                {hasSubtopics
                  ? `${subsTotal} subtopics mapped`
                  : 'Single topic mode'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Complete Revision Action */}
              {isDone && (
                <button
                  type="button"
                  onClick={handleCompleteRev}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs transition-all hover:opacity-90 active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: `${currentAccentColor}1A`,
                    color: currentAccentColor,
                    borderColor: `${currentAccentColor}33`,
                    borderWidth: '1px',
                  }}
                  title="Log next revision spaced interval"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Log Revision</span>
                </button>
              )}

              {/* Undo Revision Action */}
              {stage > 0 && (
                <button
                  type="button"
                  onClick={handleUndoRev}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                  title="Undo last revision interval"
                >
                  <Undo2 className="size-3.5" />
                  <span>Undo Revision</span>
                </button>
              )}
            </div>
          </div>

          {/* Subtopics List */}
          {hasSubtopics ? (
            <div className="space-y-2 pt-2 border-t border-black/5 dark:border-white/10">
              <span className="text-[11px] font-bold tracking-wider uppercase text-slate-400">
                Subtopics Checklist
              </span>
              <div className="space-y-1.5">
                {topic.subtopics.map((sub) => (
                  <GlassCardInner
                    key={sub.id}
                    onClick={() => onToggleSubtopicDone(sub.id, !sub.done)}
                    className="p-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onToggleSubtopicDone(sub.id, !sub.done)
                        }}
                        className={`size-5 rounded-md flex items-center justify-center transition-all ${
                          sub.done
                            ? 'bg-emerald-500 text-white shadow-xs'
                            : 'border border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 hover:border-slate-400'
                        }`}
                      >
                        {sub.done && <Check className="size-3.5 stroke-[3]" />}
                      </button>

                      <span
                        className={`text-xs sm:text-sm font-medium transition-colors truncate ${
                          sub.done
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {sub.name}
                      </span>
                    </div>

                    {sub.done && sub.done_on && (
                      <span className="text-[10px] text-slate-400 font-semibold shrink-0">
                        {formatDate(sub.done_on)}
                      </span>
                    )}
                  </GlassCardInner>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic pt-1">
              No subtopics attached. This topic is tracked as a single unit.
            </p>
          )}
        </div>
      )}
    </GlassCard>
  )
}
