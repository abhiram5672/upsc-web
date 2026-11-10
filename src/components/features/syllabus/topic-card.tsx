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
  Pencil,
  Trash2,
  Plus,
  X,
  Loader2,
} from 'lucide-react'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { ShowAllList } from '@/components/shared/show-all-list'
import { useAppTheme } from '@/context/theme-context'
import { showError } from '@/components/shared/error-message'
import type { TopicItem } from '@/hooks/use-syllabus'

interface TopicCardProps {
  isFirstTopic?: boolean
  topic: TopicItem
  onToggleTopicDone: (topicId: string, done: boolean) => Promise<void>
  onToggleSubtopicDone: (subtopicId: string, done: boolean) => Promise<void>
  onAddSubtopic: (topicId: string, name: string) => Promise<void>
  onUpdateSubtopic: (subtopicId: string, name: string) => Promise<void>
  onDeleteSubtopic: (subtopicId: string, topicId: string) => Promise<void>
  onCompleteRevision: (topicId: string) => Promise<void>
  onUndoRevision: (topicId: string) => Promise<void>
  onCompleteSubtopicRevision?: (subtopicId: string, topicId: string) => Promise<void>
  onUndoSubtopicRevision?: (subtopicId: string, topicId: string) => Promise<void>
  onEditTopic?: (topic: TopicItem) => void
  onDeleteTopic?: (topic: TopicItem) => void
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
  isFirstTopic,
  topic,
  onToggleTopicDone,
  onToggleSubtopicDone,
  onAddSubtopic,
  onUpdateSubtopic,
  onDeleteSubtopic,
  onCompleteRevision,
  onUndoRevision,
  onCompleteSubtopicRevision,
  onUndoSubtopicRevision,
  onEditTopic,
  onDeleteTopic,
}: TopicCardProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [expanded, setExpanded] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)

  // Subtopic local state
  const [newSubtopicName, setNewSubtopicName] = useState('')
  const [isAddingSubtopic, setIsAddingSubtopic] = useState(false)
  const [editingSubtopicId, setEditingSubtopicId] = useState<string | null>(null)
  const [editingSubtopicName, setEditingSubtopicName] = useState('')
  const [subtopicActionId, setSubtopicActionId] = useState<string | null>(null)

  const { subsDone, subsTotal, hasSubtopics, isDone, stage } = topic
  const progressRatio = subsTotal > 0 ? subsDone / subsTotal : isDone ? 1 : 0
  const progressPercent = Math.round(progressRatio * 100)

  // Status string logic mirroring Flutter TopicTile._status
  let statusText = 'Not finished'
  if (topic.completed_on != null && topic.next_due == null) {
    statusText = hasSubtopics ? `Completed · ${subsTotal} subtopics mapped` : 'All revisions done'
  } else if (topic.completed_on != null && !hasSubtopics) {
    statusText = `Revision ${stage + 1} · next ${formatDate(topic.next_due)}`
  } else if (hasSubtopics) {
    statusText = isDone ? `All ${subsTotal} subtopics done` : `${subsDone}/${subsTotal} subtopics done`
  }

  const handleToggleDone = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setActionLoading(true)
    try {
      await onToggleTopicDone(topic.id, !isDone)
    } catch (err) {
      showError(err, 'Toggle topic done')
    } finally {
      setActionLoading(false)
    }
  }

  const handleCompleteRev = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setActionLoading(true)
    try {
      await onCompleteRevision(topic.id)
    } catch (err) {
      showError(err, 'Complete revision')
    } finally {
      setActionLoading(false)
    }
  }

  const handleUndoRev = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setActionLoading(true)
    try {
      await onUndoRevision(topic.id)
    } catch (err) {
      showError(err, 'Undo revision')
    } finally {
      setActionLoading(false)
    }
  }

  const handleAddSubtopic = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const trimmed = newSubtopicName.trim()
    if (!trimmed || isAddingSubtopic) return

    setIsAddingSubtopic(true)
    try {
      await onAddSubtopic(topic.id, trimmed)
      setNewSubtopicName('')
    } catch (err) {
      showError(err, 'Add subtopic')
    } finally {
      setIsAddingSubtopic(false)
    }
  }

  const handleStartEdit = (sub: { id: string; name: string }, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingSubtopicId(sub.id)
    setEditingSubtopicName(sub.name)
  }

  const handleCancelEdit = (e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation()
    setEditingSubtopicId(null)
    setEditingSubtopicName('')
  }

  const handleSaveEdit = async (subId: string, e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation()
    const trimmed = editingSubtopicName.trim()
    if (!trimmed) return
    setSubtopicActionId(subId)
    try {
      await onUpdateSubtopic(subId, trimmed)
      setEditingSubtopicId(null)
      setEditingSubtopicName('')
    } catch (err) {
      showError(err, 'Update subtopic')
    } finally {
      setSubtopicActionId(null)
    }
  }

  const handleDeleteSub = async (subId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setSubtopicActionId(subId)
    try {
      await onDeleteSubtopic(subId, topic.id)
    } catch (err) {
      showError(err, 'Delete subtopic')
    } finally {
      setSubtopicActionId(null)
    }
  }

  return (
    <GlassCard className="transition-all duration-200 overflow-hidden">
      {/* Clickable Header for Collapsing/Expanding */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="p-4 sm:p-5 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5 flex-1 min-w-0">
            {/* Topic Title & Subtopic Count */}
            <div className="flex items-baseline gap-2 flex-wrap">
              <h4 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-snug break-words">
                {topic.topic}
              </h4>
              {hasSubtopics && (
                <span className="text-xs font-medium text-slate-400 tabular-nums shrink-0">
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
            <div className="flex items-center gap-2 pt-0.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  isDone
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {statusText}
              </span>

              {stage > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/5 dark:bg-white/5 text-slate-600 dark:text-slate-300 tabular-nums">
                  <RotateCcw className="size-3" />
                  <span>Stage {stage}</span>
                </span>
              )}
            </div>
          </div>

          {/* Quick Action Button & Expand Chevron */}
          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-black/5 dark:border-white/5">
            <button
              type="button"
              onClick={handleToggleDone}
              disabled={actionLoading}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] sm:min-h-0 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer ${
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

            {onEditTopic && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onEditTopic(topic)
                }}
                aria-label="Edit topic"
                title="Edit topic"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <Pencil className="size-3.5" />
              </button>
            )}

            {onDeleteTopic && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onDeleteTopic(topic)
                }}
                aria-label="Delete topic"
                title="Delete topic"
                className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}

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
              {/* Complete Revision Action (standalone topic mode) */}
              {isDone && !hasSubtopics && (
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

              {/* Undo Revision Action (standalone topic mode) */}
              {stage > 0 && !hasSubtopics && (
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

          {/* Subtopics Checklist & Add Input */}
          <div
            id={isFirstTopic ? 'tour-syllabus-subtopics' : undefined}
            className="space-y-2.5 pt-2 border-t border-black/5 dark:border-white/10"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-400">
                Subtopics Checklist
              </span>
              <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                {subsDone}/{subsTotal} completed
              </span>
            </div>

            {topic.subtopics.length > 0 ? (
              <ShowAllList
                items={topic.subtopics}
                initialLimit={5}
                listClassName="space-y-1.5"
                keyExtractor={(sub) => sub.id}
                renderItem={(sub) => (
                  <GlassCardInner
                    key={sub.id}
                    onClick={() => {
                      if (editingSubtopicId !== sub.id) {
                        onToggleSubtopicDone(sub.id, !sub.done)
                      }
                    }}
                    className="p-2.5 sm:p-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onToggleSubtopicDone(sub.id, !sub.done)
                        }}
                        className={`size-5 rounded-md flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                          sub.done
                            ? 'bg-emerald-500 text-white shadow-xs'
                            : 'border border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 hover:border-slate-400'
                        }`}
                        aria-label={
                          sub.done
                            ? 'Mark subtopic incomplete'
                            : 'Mark subtopic complete'
                        }
                      >
                        {sub.done && <Check className="size-3.5 stroke-[3]" />}
                      </button>

                      {editingSubtopicId === sub.id ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-2 flex-1 min-w-0"
                        >
                          <input
                            type="text"
                            value={editingSubtopicName}
                            onChange={(e) => setEditingSubtopicName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                handleSaveEdit(sub.id, e)
                              } else if (e.key === 'Escape') {
                                handleCancelEdit(e)
                              }
                            }}
                            autoFocus
                            disabled={subtopicActionId === sub.id}
                            className="flex-1 min-w-0 h-8 px-2.5 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20"
                          />
                          <button
                            type="button"
                            onClick={(e) => handleSaveEdit(sub.id, e)}
                            disabled={
                              subtopicActionId === sub.id ||
                              !editingSubtopicName.trim()
                            }
                            title="Save rename"
                            className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                          >
                            {subtopicActionId === sub.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Check className="size-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            title="Cancel"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`text-xs sm:text-sm font-normal transition-colors break-words flex-1 min-w-0 ${
                            sub.done
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {sub.name}
                        </span>
                      )}
                    </div>

                    {editingSubtopicId !== sub.id && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {sub.done && (
                          <div className="flex items-center gap-1 mr-1">
                            {sub.next_due ? (
                              <span
                                className="text-[10px] px-2 py-0.5 rounded-full font-semibold tabular-nums"
                                style={{
                                  backgroundColor: `${currentAccentColor}1A`,
                                  color: currentAccentColor,
                                }}
                                title={`Next revision due on ${formatDate(sub.next_due)}`}
                              >
                                Rev {(sub.stage ?? 0) + 1} · {formatDate(sub.next_due)}
                              </span>
                            ) : sub.stage && sub.stage > 0 ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold">
                                All revs done
                              </span>
                            ) : sub.done_on ? (
                              <span className="text-[10px] text-slate-400 font-medium tabular-nums">
                                {formatDate(sub.done_on)}
                              </span>
                            ) : null}

                            {onCompleteSubtopicRevision && sub.next_due && (
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation()
                                  setSubtopicActionId(sub.id)
                                  try {
                                    await onCompleteSubtopicRevision(sub.id, topic.id)
                                  } catch (err) {
                                    showError(err, 'Complete subtopic revision')
                                  } finally {
                                    setSubtopicActionId(null)
                                  }
                                }}
                                disabled={subtopicActionId === sub.id}
                                title="Log next revision for this subtopic"
                                className="p-1 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                              >
                                {subtopicActionId === sub.id ? (
                                  <Loader2 className="size-3 animate-spin" />
                                ) : (
                                  <RotateCcw className="size-3" />
                                )}
                              </button>
                            )}

                            {onUndoSubtopicRevision && (sub.stage ?? 0) > 0 && (
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation()
                                  setSubtopicActionId(sub.id)
                                  try {
                                    await onUndoSubtopicRevision(sub.id, topic.id)
                                  } catch (err) {
                                    showError(err, 'Undo subtopic revision')
                                  } finally {
                                    setSubtopicActionId(null)
                                  }
                                }}
                                disabled={subtopicActionId === sub.id}
                                title="Undo last revision for this subtopic"
                                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                              >
                                <Undo2 className="size-3" />
                              </button>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={(e) => handleStartEdit(sub, e)}
                          title="Rename subtopic"
                          aria-label="Rename subtopic"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                        >
                          <Pencil className="size-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDeleteSub(sub.id, e)}
                          disabled={subtopicActionId === sub.id}
                          title="Delete subtopic"
                          aria-label="Delete subtopic"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                        >
                          {subtopicActionId === sub.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                  </GlassCardInner>
)}
              />
            ) : (
              <p className="text-xs text-slate-400 italic py-1">
                No subtopics yet. Add one below to start mapping this topic.
              </p>
            )}

            {/* Add Subtopic Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleAddSubtopic()
              }}
              className="pt-1.5 flex items-center gap-2"
            >
              <div className="relative flex-1">
                <input
                  type="text"
                  value={newSubtopicName}
                  onChange={(e) => setNewSubtopicName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddSubtopic()
                    }
                  }}
                  placeholder="Add subtopic… (press Enter)"
                  disabled={isAddingSubtopic}
                  className="w-full h-9 px-3 text-xs sm:text-sm rounded-xl border border-black/10 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={isAddingSubtopic || !newSubtopicName.trim()}
                className="h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                {isAddingSubtopic ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Plus className="size-3.5" />
                )}
                <span>Add</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </GlassCard>
  )
}
