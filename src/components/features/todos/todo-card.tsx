'use client'

import React, { useState, useMemo } from 'react'
import {
  ListTodo,
  Check,
  Trash2,
  Plus,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { useTodos, type UnifiedTodoItem } from '@/hooks/use-todos'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { TodoPopup } from './todo-popup'
import { ShowAllList } from '@/components/shared/show-all-list'
import type { TodoItem } from '@/lib/rpc/todos'
import { cn } from '@/lib/utils'

interface TodoCardProps {
  id?: string
  className?: string
  defaultFilter?: 'today' | 'all' | 'done'
  title?: string
}

export function TodoCard({
  id,
  className,
  defaultFilter = 'today',
  title = 'To-Do Topics',
}: TodoCardProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    todos,
    todayItems,
    isLoading,
    isError,
    toggleItem,
    activeItemId,
    deleteTodo,
  } = useTodos()

  const [filter, setFilter] = useState<'today' | 'all' | 'done'>(defaultFilter)
  const [isPopupOpen, setIsPopupOpen] = useState(false)

  const todayStr = useMemo(() => getKolkataTodayString(), [])

  // Filtered lists for manual todos tabs
  const activeTodos = useMemo(() => todos.filter((t) => !t.done), [todos])
  const doneTodos = useMemo(() => todos.filter((t) => t.done), [todos])

  const pendingTodayCount = useMemo(
    () => todayItems.filter((t) => !t.done).length,
    [todayItems]
  )

  const handleDelete = async (id: string) => {
    try {
      await deleteTodo({ id })
    } catch {
      // error handled in hook
    }
  }

  return (
    <>
      <GlassCard id={id} className={cn('p-6 sm:p-7 flex flex-col', className)}>
        {/* Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-4 border-b border-black/5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div
              className="size-8 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <ListTodo className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-[14px] tracking-[0.06em] uppercase text-slate-800 dark:text-slate-200">
                  {title}
                </h3>
                <span
                  className="text-xs font-semibold px-2 py-0.5 rounded-full tabular-nums"
                  style={{
                    backgroundColor: `${currentAccentColor}1A`,
                    color: currentAccentColor,
                  }}
                >
                  {pendingTodayCount} due today
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Topics, subtopics, and revisions scheduled for today
              </p>
            </div>
          </div>

          {/* Header Controls: Filters & Add Button */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {/* Filter pills */}
            <div className="inline-flex p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setFilter('today')}
                className={cn(
                  'px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer',
                  filter === 'today'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                Today ({todayItems.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={cn(
                  'px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer',
                  filter === 'all'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                All Active ({activeTodos.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('done')}
                className={cn(
                  'px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer',
                  filter === 'done'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                Done ({doneTodos.length})
              </button>
            </div>

            {/* Quick Add button */}
            <button
              type="button"
              onClick={() => setIsPopupOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] h-11 sm:h-[32px] px-3.5 sm:px-3 rounded-xl text-xs font-semibold shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
              title="Add a new to-do topic"
            >
              <Plus className="size-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-3 py-4 animate-pulse">
            <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
            <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          </div>
        )}

        {/* Error State */}
        {isError && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>Could not load to-dos. Please refresh the page to retry.</span>
          </div>
        )}

        {/* Empty State */}
        {!isLoading &&
          !isError &&
          ((filter === 'today' && todayItems.length === 0) ||
            (filter === 'all' && activeTodos.length === 0) ||
            (filter === 'done' && doneTodos.length === 0)) && (
            <div className="py-10 text-center space-y-3 flex-1 flex flex-col items-center justify-center">
              <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400">
                <ListTodo className="size-6" />
              </div>
              <div className="space-y-1">
                <p className="text-[15px] font-semibold text-slate-700 dark:text-slate-300">
                  {filter === 'today'
                    ? 'No to-dos or revisions scheduled for today'
                    : filter === 'all'
                    ? 'No active to-do topics'
                    : 'No completed to-dos yet'}
                </p>
                <p className="text-xs text-slate-400 max-w-sm">
                  {filter === 'today'
                    ? 'All scheduled revisions and topics for today are complete.'
                    : 'Add topics and subtopics to keep your daily UPSC prep structured.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPopupOpen(true)}
                className="inline-flex items-center gap-1.5 h-[36px] px-4 rounded-xl text-xs font-semibold shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                <Plus className="size-3.5" />
                <span>Add To-do Topic</span>
              </button>
            </div>
          )}

        {/* ============================================================= */}
        {/* VIEW 1: Filter = 'today' (Unified: Syllabus, Exam, Manual)    */}
        {/* ============================================================= */}
        {!isLoading && !isError && filter === 'today' && todayItems.length > 0 && (
          <ShowAllList
            items={todayItems}
            initialLimit={5}
            listClassName="space-y-2.5"
            keyExtractor={(item) => item.id}
            renderItem={(item) => {
              const isOperating = activeItemId === item.id

              return (
                <GlassCardInner
                  key={item.id}
                  className={cn(
                    'p-3.5 sm:p-4 flex items-center justify-between gap-3 group transition-all',
                    item.done && 'opacity-65'
                  )}
                >
                  {/* Left: Checkbox & Info */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleItem(item)}
                      disabled={isOperating}
                      aria-label={item.done ? 'Mark as incomplete' : 'Mark as complete'}
                      className="size-11 sm:size-7 -m-2.5 sm:-m-0.5 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <span
                        className={cn(
                          'size-6 rounded-full border flex items-center justify-center transition-all',
                          item.done
                            ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                            : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500 text-transparent hover:text-emerald-500'
                        )}
                      >
                        {isOperating ? (
                          <Loader2 className="size-3 animate-spin text-slate-500" />
                        ) : (
                          <Check className="size-3.5 stroke-[3]" />
                        )}
                      </span>
                    </button>

                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {item.badge && (
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0"
                            style={{
                              backgroundColor: `${currentAccentColor}14`,
                              color: currentAccentColor,
                            }}
                          >
                            {item.badge}
                          </span>
                        )}
                        <span
                          className={cn(
                            'text-[10px] font-semibold px-1.5 py-0.5 rounded-md uppercase tracking-wider',
                            item.itemType === 'syllabus_revision'
                              ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                              : item.itemType === 'exam_revision'
                              ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          )}
                        >
                          {item.itemType === 'syllabus_revision'
                            ? 'Syllabus Rev'
                            : item.itemType === 'exam_revision'
                            ? 'Exam Rev'
                            : 'To-Do'}
                        </span>
                        {item.subtitle && (
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate max-w-[200px]">
                            {item.subtitle}
                          </span>
                        )}
                      </div>

                      <h4
                        className={cn(
                          'text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white truncate',
                          item.done && 'line-through text-slate-500 dark:text-slate-400'
                        )}
                      >
                        {item.title}
                      </h4>
                    </div>
                  </div>

                  {/* Right side: Delete button if manual */}
                  {item.manualTodo && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.manualTodo!.id)}
                      className="size-11 sm:size-7 -m-2 sm:m-0 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer shrink-0"
                      title="Delete this to-do"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </GlassCardInner>
              )
}}
          />
        )}

        {/* ============================================================= */}
        {/* VIEW 2: Filter = 'all' or 'done' (Manual to-do items)          */}
        {/* ============================================================= */}
        {!isLoading && !isError && filter !== 'today' && (
          <ShowAllList
            items={filter === 'all' ? activeTodos : doneTodos}
            initialLimit={5}
            listClassName="space-y-2.5"
            keyExtractor={(t) => t.id}
            renderItem={(t) => {
              const isOperating = activeItemId === `manual-${t.id}`
              const isOverdue = !t.done && t.due_date < todayStr
              const isDueToday = t.due_date === todayStr

              const isExam = Boolean(t.pts_topic_id)
              const topicName = isExam
                ? t.pts_topic?.label || 'Exam Topic'
                : t.topic?.topic || 'General Topic'
              const examName = t.pts_topic?.test?.test_no && t.pts_topic?.test?.title
                ? `${t.pts_topic.test.test_no} · ${t.pts_topic.test.title}`
                : t.pts_topic?.test?.title || t.pts_topic?.test?.test_no || 'Exam'
              const subjectName = isExam ? examName : t.topic?.subject
              const paperName = isExam ? t.pts_topic?.test?.test_no || 'PTS' : t.topic?.paper
              const subtopicName = isExam ? undefined : t.subtopic?.name

              const unifiedItem: UnifiedTodoItem = {
                id: `manual-${t.id}`,
                itemType: isExam ? 'exam_revision' : 'manual',
                title: topicName,
                subtitle: isExam ? examName : (subtopicName ? `${subjectName || ''} · ${subtopicName}` : subjectName),
                badge: paperName || (isExam ? 'PTS' : 'To-Do'),
                dueDate: t.due_date,
                done: Boolean(t.done),
                doneOn: t.done_on,
                manualTodo: t,
                ptsItem: isExam
                  ? {
                      topicId: t.pts_topic_id!,
                      testId: t.pts_topic?.test_id,
                      isStudied: Boolean(t.pts_topic?.done || t.pts_topic?.done_on),
                    }
                  : undefined,
              }

              return (
                <GlassCardInner
                  key={t.id}
                  className={cn(
                    'p-3.5 sm:p-4 flex items-center justify-between gap-3 group transition-all',
                    t.done && 'opacity-65'
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleItem(unifiedItem)}
                      disabled={isOperating}
                      aria-label={t.done ? 'Mark as incomplete' : 'Mark as completed'}
                      className="size-11 sm:size-7 -m-2.5 sm:-m-0.5 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <span
                        className={cn(
                          'size-6 rounded-full border flex items-center justify-center transition-all',
                          t.done
                            ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                            : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500 text-transparent hover:text-emerald-500'
                        )}
                      >
                        {isOperating ? (
                          <Loader2 className="size-3 animate-spin text-slate-500" />
                        ) : (
                          <Check className="size-3.5 stroke-[3]" />
                        )}
                      </span>
                    </button>

                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {paperName && (
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0"
                            style={{
                              backgroundColor: `${currentAccentColor}14`,
                              color: currentAccentColor,
                            }}
                          >
                            {paperName}
                          </span>
                        )}
                        {subjectName && (
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate max-w-[200px]">
                            {subjectName}
                          </span>
                        )}
                      </div>

                      <h4
                        className={cn(
                          'text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white truncate',
                          t.done && 'line-through text-slate-500 dark:text-slate-400'
                        )}
                      >
                        {topicName}
                      </h4>

                      {subtopicName && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                          <span className="size-1 rounded-full bg-slate-400" />
                          <span className="font-normal truncate">{subtopicName}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        'text-xs font-semibold px-2.5 py-1 rounded-full tabular-nums shrink-0',
                        t.done
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : isOverdue
                          ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                          : isDueToday
                          ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                          : 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
                      )}
                    >
                      {t.done
                        ? 'Done'
                        : isOverdue
                        ? 'Overdue'
                        : isDueToday
                        ? 'Today'
                        : t.due_date}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDelete(t.id)}
                      disabled={isOperating}
                      aria-label="Delete to-do"
                      className="size-11 sm:size-8 -m-1.5 sm:m-0 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
                      title="Delete to-do"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </GlassCardInner>
              )
}}
          />
        )}
      </GlassCard>

      {/* Add To-Do Popup Form */}
      {isPopupOpen && (
        <TodoPopup
          isOpen={isPopupOpen}
          onClose={() => setIsPopupOpen(false)}
          initialMode="add"
        />
      )}
    </>
  )
}
