'use client'

import React, { useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  Edit2,
  MoreVertical,
  Trash2,
  Undo2,
  ChevronDown,
  ChevronUp,
  Award,
  Layers,
  Check,
} from 'lucide-react'
import {
  type PtsCard,
  type PtsTopic,
  addDaysToDateString,
  isExamNoticeDismissed,
  dismissExamNotice,
} from '@/lib/pts'
import { ShowAllList } from '@/components/shared/show-all-list'
import { usePtsMutations } from '@/hooks/use-pts-data'
import { cn } from '@/lib/utils'
import { showError } from '@/components/shared/error-message'
import { scheduleRevisionNotification } from '@/lib/firebase/notifications'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { useIsTourRunning } from '@/components/tour/tours'

interface PtsTestCardProps {
  card: PtsCard
  onEdit: (card: PtsCard) => void
  isFirstCard?: boolean
}

export function PtsTestCard({ card, onEdit, isFirstCard = false }: PtsTestCardProps) {
  const isTourRunning = useIsTourRunning()
  const [expanded, setExpanded] = useState(false)
  const isExpanded = expanded || (isFirstCard && isTourRunning)
  const [newTopicLabel, setNewTopicLabel] = useState('')
  const [addingTopic, setAddingTopic] = useState(false)
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null)
  const [editingTopicLabel, setEditingTopicLabel] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [topicMenuId, setTopicMenuId] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [dismissedExamId, setDismissedExamId] = useState<string | null>(null)

  const {
    setTestCompleted,
    deleteTest,
    addTopic,
    editTopic,
    deleteTopic,
    setTopicDone,
    completeRevision,
    undoRevision,
  } = usePtsMutations()

  const isArt = card.type === 'Revision (ART)' || card.type === 'ART'
  const isMockOrComp =
    card.type === 'Mock test' ||
    card.type === 'MOCK' ||
    card.type === 'Comprehensive test' ||
    card.type === 'COMP'

  // Velmo PTS state design colors
  let stateBorder = '#D97706'
  let stateBg = 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
  let stateLabel = 'Pending'

  if (card.cardState === 'upcoming') {
    stateBorder = '#2563EB'
    stateBg = 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-300'
    stateLabel = 'Upcoming'
  } else if (card.cardState === 'completed') {
    stateBorder = '#16A34A'
    stateBg = 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
    stateLabel = 'Completed'
  }

  // Format date DD/MM/YYYY
  let dateFormatted = 'No date'
  if (card.testDate) {
    const [y, m, d] = card.testDate.split('-')
    if (y && m && d) dateFormatted = `${d}/${m}/${y}`
  }

  const handleToggleCompleted = async () => {
    try {
      await setTestCompleted({ id: card.id, completed: !card.completed })
    } catch (e) {
      showError(e, 'Toggle exam completed')
    }
  }

  const today = getKolkataTodayString()
  const isDismissed = dismissedExamId === card.id || isExamNoticeDismissed(card.id)
  const showNotice =
    Boolean(card.testDate) &&
    Boolean(card.testDate && card.testDate < today) &&
    !card.completed &&
    !isDismissed

  const handleNoticeMarkCompleted = async () => {
    try {
      await setTestCompleted({ id: card.id, completed: true })
    } catch (e) {
      showError(e, 'Mark exam completed')
    }
  }

  const handleNoticeDismiss = () => {
    dismissExamNotice(card.id)
    setDismissedExamId(card.id)
  }

  const handleConfirmDelete = async () => {
    setIsDeleting(true)
    try {
      await deleteTest(card.id)
      setDeleteDialogOpen(false)
    } catch (e) {
      showError(e, 'Delete exam')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTopicLabel.trim()) return
    setAddingTopic(true)
    try {
      await addTopic({ testId: card.id, label: newTopicLabel.trim() })
      setNewTopicLabel('')
    } catch (e) {
      showError(e, 'Add exam topic')
    } finally {
      setAddingTopic(false)
    }
  }

  const handleSaveEditTopic = async (topicId: string) => {
    if (!editingTopicLabel.trim()) return
    try {
      await editTopic({ id: topicId, label: editingTopicLabel.trim() })
      setEditingTopicId(null)
    } catch (e) {
      showError(e, 'Edit exam topic')
    }
  }

  const handleDeleteTopic = async (topicId: string, label: string) => {
    if (confirm(`Remove topic "${label}"?`)) {
      try {
        await deleteTopic(topicId)
      } catch (e) {
        showError(e, 'Delete exam topic')
      }
    }
  }

  const handleToggleTopicDone = async (topicId: string, currentDone: boolean) => {
    try {
      await setTopicDone({ id: topicId, done: !currentDone })
    } catch (e) {
      showError(e, 'Update topic status')
    }
  }

  const handleCompleteRevision = async (tp: PtsTopic) => {
    try {
      await completeRevision(tp.id)
      const todayStr = getKolkataTodayString()
      const nextStage = tp.revisionStage + 1
      const defaultPtsGaps = [1, 2, 4, 7]
      if (nextStage < tp.totalRevisions) {
        const gapDays = defaultPtsGaps[nextStage] ?? 2
        const nextDueDate = addDaysToDateString(todayStr, gapDays)
        scheduleRevisionNotification({
          topicTitle: `${tp.label} (${card.testNo})`,
          nextDueDate,
          stage: nextStage,
          totalStages: tp.totalRevisions,
          isExam: true,
        })
      } else {
        scheduleRevisionNotification({
          topicTitle: `${tp.label} (${card.testNo})`,
          stage: tp.totalRevisions,
          totalStages: tp.totalRevisions,
          isExam: true,
        })
      }
    } catch (e) {
      showError(e, 'Complete revision')
    }
  }

  const handleUndoRevision = async (topicId: string) => {
    try {
      await undoRevision(topicId)
    } catch (e) {
      showError(e, 'Undo revision')
    }
  }

  return (
    <div
      id={isFirstCard ? 'tour-exams-list' : undefined}
      className={cn(
        'relative flex flex-col rounded-3xl transition-all duration-200',
        'bg-white/80 dark:bg-slate-900/80 backdrop-blur-md',
        'border border-slate-200/80 dark:border-slate-800/80',
        'shadow-[0_8px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.3)]',
        'overflow-hidden'
      )}
      style={{
        borderLeft: `6px solid ${stateBorder}`,
      }}
    >
      {/* ========================================================= */}
      {/* 1. Header Bar                                            */}
      {/* ========================================================= */}
      <div className="p-6 pb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Test No Badge */}
          <span className="px-2.5 py-1 rounded-xl text-[13px] font-bold tracking-wide bg-[#1B1A4B] text-white shadow-sm tabular-nums">
            {card.testNo}
          </span>
          {/* Type Badge */}
          <span className="px-2.5 py-0.5 rounded-lg text-[13px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {card.type === 'PTS test' ? 'Exam test' : card.type}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* State Pill */}
          <span className={cn('px-2.5 py-0.5 rounded-full text-[13px] font-semibold tracking-wide', stateBg)}>
            {stateLabel}
          </span>

          {/* More options menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="size-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <MoreVertical className="size-4" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-9 w-44 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50 text-[13px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      handleToggleCompleted()
                    }}
                    className="w-full px-4 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                  >
                    <CheckCircle2
                      className={cn(
                        'size-4',
                        card.completed ? 'text-amber-500' : 'text-emerald-500'
                      )}
                    />
                    <span>{card.completed ? 'Reopen exam' : 'Mark completed'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onEdit(card)
                    }}
                    className="w-full px-4 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200"
                  >
                    <Edit2 className="size-4 text-slate-400" />
                    <span>Edit exam</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      setDeleteDialogOpen(true)
                    }}
                    className="w-full px-4 py-2 text-left flex items-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400"
                  >
                    <Trash2 className="size-4" />
                    <span>Delete exam</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. Title & Details                                       */}
      {/* ========================================================= */}
      <div className="px-6 pb-3">
        <h3 className="text-[18px] sm:text-[20px] font-semibold text-slate-900 dark:text-white leading-snug">
          {card.title}
        </h3>

        {/* Date, Score, Covers Chips */}
        <div className="flex flex-wrap items-center gap-2 mt-2.5">
          <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 dark:text-slate-400">
            <Calendar className="size-3.5" />
            <span className="tabular-nums">{dateFormatted}</span>
          </div>

          {card.score != null && (
            <span
              id={isFirstCard ? 'tour-exams-score' : undefined}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[13px] font-semibold bg-[#FFD93B] text-[#1B1A4B] tabular-nums"
            >
              <Award className="size-3.5" />
              Score: {card.score}
            </span>
          )}

          {card.score == null && isFirstCard && isTourRunning && (
            <div
              id="tour-exams-score"
              className="inline-flex items-center"
            >
              <button
                type="button"
                onClick={() => onEdit(card)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[13px] font-semibold tabular-nums transition-all cursor-pointer bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/10 dark:hover:bg-white/15"
              >
                <Award className="size-3.5" />
                <span>Record score</span>
              </button>
            </div>
          )}

          {isArt && card.covers.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[13px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
              <Layers className="size-3.5" />
              Covers: {card.covers.join(', ')}
            </span>
          )}
        </div>

        {/* Notes */}
        {card.notes && (
          <p className="mt-2 text-[14px] font-normal italic text-slate-500 dark:text-slate-400 line-clamp-2">
            &ldquo;{card.notes}&rdquo;
          </p>
        )}
      </div>

      {/* ========================================================= */}
      {/* 2b. Passed Exam Notice                                    */}
      {/* ========================================================= */}
      {showNotice && (
        <div
          data-testid="exam-passed-notice"
          className="mx-6 mb-3 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 dark:text-amber-200"
        >
          <p className="text-[13px] sm:text-[14px] font-medium leading-relaxed">
            This exam date has passed. Have you completed this exam?
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleNoticeMarkCompleted}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors cursor-pointer"
            >
              Mark as completed
            </button>
            <button
              type="button"
              onClick={handleNoticeDismiss}
              className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Not yet
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. Progress Bar & Accordion Toggle                       */}
      {/* ========================================================= */}
      <div className="px-6 pb-4 pt-2 mt-auto border-t border-slate-100 dark:border-slate-800/60">
        <div className="flex items-center justify-between text-[13px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
          <span>Syllabus Coverage</span>
          <span className="tabular-nums font-semibold">
            {card.topicsDone}/{card.topicsTotal} studied
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-300 rounded-full"
            style={{ width: `${Math.round(card.progress * 100)}%` }}
          />
        </div>

        {/* Toggle Topics Button */}
        <button
          type="button"
          onClick={() => setExpanded(!isExpanded)}
          className="w-full mt-3 h-[38px] rounded-xl flex items-center justify-center gap-1.5 text-[14px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
        >
          <span>{isExpanded ? 'Hide Topics' : `Show Topics (${card.topics.length})`}</span>
          {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>
      </div>

      {/* ========================================================= */}
      {/* 4. Expanded Topics Section                               */}
      {/* ========================================================= */}
      {isExpanded && (
        <div
          id={isFirstCard ? 'tour-exams-topics' : undefined}
          className="px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2"
        >
          {isMockOrComp ? (
            <p className="text-center py-3 text-xs text-slate-500 font-medium">
              Whole UPSC Syllabus Coverage
            </p>
          ) : isArt ? (
            <p className="text-center py-3 text-xs text-slate-500 font-medium">
              Topics inherited from covered exams ({card.covers.join(', ') || 'None specified'})
            </p>
          ) : card.topics.length === 0 ? (
            <p className="text-center py-3 text-xs text-slate-500 font-medium">
              No topics added yet. Add key syllabus topics below to track coverage and spaced revisions.
            </p>
          ) : (
            <ShowAllList
              items={card.topics}
              initialLimit={5}
              listClassName="space-y-2"
              keyExtractor={(tp) => tp.id}
              renderItem={(tp) => {
              // Status text color
              let statusColorClass = 'text-slate-500 dark:text-slate-400'
              if (tp.isOverdue) {
                statusColorClass = 'text-red-600 dark:text-red-400 font-semibold'
              } else if (tp.isDueToday) {
                statusColorClass = 'text-blue-600 dark:text-blue-400 font-semibold'
              } else if (tp.statusText === 'All revisions done') {
                statusColorClass = 'text-emerald-600 dark:text-emerald-400 font-semibold'
              }

              const isEditing = editingTopicId === tp.id

              return (
                <div
                  key={tp.id}
                  className={cn(
                    'flex items-center justify-between gap-3 p-2.5 rounded-2xl transition-all',
                    'bg-white dark:bg-slate-800/70 border',
                    tp.isOverdue
                      ? 'border-red-200 dark:border-red-900/50'
                      : 'border-slate-200/60 dark:border-slate-700/60'
                  )}
                >
                  {/* Left: Checkbox & Title */}
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <button
                      type="button"
                      disabled={card.completed}
                      onClick={() => handleToggleTopicDone(tp.id, tp.done)}
                      className={cn(
                        'size-5 rounded-lg flex items-center justify-center border transition-all cursor-pointer',
                        tp.done
                          ? 'bg-[#1B1A4B] dark:bg-blue-600 border-[#1B1A4B] text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-transparent hover:border-slate-400'
                      )}
                    >
                      {tp.done && <Check className="size-3.5 stroke-[3]" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingTopicLabel}
                            onChange={(e) => setEditingTopicLabel(e.target.value)}
                            className="px-2 py-0.5 rounded text-xs border border-blue-400 bg-white dark:bg-slate-900 flex-1"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEditTopic(tp.id)}
                            className="px-2 py-0.5 text-xs bg-blue-600 text-white rounded font-bold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTopicId(null)}
                            className="px-2 py-0.5 text-xs text-slate-500"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <p
                            className={cn(
                              'text-xs sm:text-sm font-semibold truncate',
                              tp.done
                                ? 'text-slate-800 dark:text-slate-200'
                                : 'text-slate-600 dark:text-slate-400'
                            )}
                          >
                            {tp.label}
                          </p>
                          <p className={cn('text-[11px]', statusColorClass)}>
                            {tp.statusText}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {!card.completed && tp.done && tp.statusText !== 'All revisions done' && (
                      <button
                        type="button"
                        onClick={() => handleCompleteRevision(tp)}
                        title="Complete revision cycle"
                        className="p-1 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
                      >
                        <CheckCircle2 className="size-4" />
                      </button>
                    )}

                    {!card.completed && tp.revisionStage > 0 && (
                      <button
                        type="button"
                        onClick={() => handleUndoRevision(tp.id)}
                        title="Undo revision"
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                      >
                        <Undo2 className="size-3.5" />
                      </button>
                    )}

                    {/* Topic item options */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setTopicMenuId(topicMenuId === tp.id ? null : tp.id)
                        }
                        className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                      >
                        <MoreVertical className="size-3.5" />
                      </button>

                      {topicMenuId === tp.id && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setTopicMenuId(null)}
                          />
                          <div className="absolute right-0 top-6 w-32 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-50 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTopicId(tp.id)
                                setEditingTopicLabel(tp.label)
                                setTopicMenuId(null)
                              }}
                              className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700"
                            >
                              <Edit2 className="size-3 text-slate-400" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTopicMenuId(null)
                                handleDeleteTopic(tp.id, tp.label)
                              }}
                              className="w-full px-3 py-1.5 text-left flex items-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                            >
                              <Trash2 className="size-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )
            }}
          />
        )}
          

          {/* Inline Add Topic Input */}
          {!isArt && !isMockOrComp && !card.completed && (
            <form onSubmit={handleAddTopic} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                placeholder="Add new topic..."
                value={newTopicLabel}
                onChange={(e) => setNewTopicLabel(e.target.value)}
                disabled={addingTopic}
                className="flex-1 px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={addingTopic || !newTopicLabel.trim()}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#1B1A4B] text-white hover:opacity-90 disabled:opacity-40 transition-opacity"
              >
                {addingTopic ? 'Adding...' : 'Add'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 overflow-hidden"
          >
            <h3 className="text-[18px] sm:text-[20px] font-semibold text-slate-900 dark:text-white">
              Delete this exam?
            </h3>
            <p className="mt-2 text-[14px] font-semibold text-slate-800 dark:text-slate-200">
              {card.testNo ? `${card.testNo} - ${card.title}` : card.title}
            </p>
            <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
              This also removes its topics and revision schedule. This can&apos;t be undone.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteDialogOpen(false)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#FF5A5F] hover:bg-[#e0484d] transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
