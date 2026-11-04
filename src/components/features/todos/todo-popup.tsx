'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import {
  X,
  Calendar,
  BookOpen,
  ListTodo,
  Check,
  Loader2,
  AlertCircle,
  Plus,
  Trash2,
  ArrowLeft,
} from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAppTheme } from '@/context/theme-context'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { createClient } from '@/lib/supabase/client'
import { createTodo } from '@/lib/rpc/todos'
import { ErrorMessage } from '@/components/shared/error-message'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { CustomSelect, type SelectOption } from '@/components/ui/custom-select'
import { DatePicker } from '@/components/ui/date-picker'
import { useTodos, type UnifiedTodoItem } from '@/hooks/use-todos'
import { cn } from '@/lib/utils'

export interface TodoPopupProps {
  isOpen: boolean
  onClose: () => void
  initialDate?: string
  initialMode?: 'list' | 'add'
}

interface SubtopicOption {
  id: string
  topic_id: string
  name: string
  done: boolean
}

interface TopicOption {
  id: string
  paper: string
  subject: string
  topic: string
  manual_done?: boolean
  completed_on?: string | null
  subtopics?: SubtopicOption[]
}

export function TodoPopup({
  isOpen,
  onClose,
  initialDate,
  initialMode = 'list',
}: TodoPopupProps) {
  const queryClient = useQueryClient()
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    todayItems,
    toggleItem,
    activeItemId,
    deleteTodo,
    isLoading: loadingTodos,
  } = useTodos()

  const [mode, setMode] = useState<'list' | 'add'>(initialMode)
  const [dueDate, setDueDate] = useState(initialDate || '')
  const [selectedPaper, setSelectedPaper] = useState('')
  const [selectedSubject, setSelectedSubject] = useState('')
  const [selectedTopicId, setSelectedTopicId] = useState('')
  const [selectedSubtopicId, setSelectedSubtopicId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)

  // Initialize or reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode || 'list')
      setDueDate(initialDate || getKolkataTodayString())
      setSelectedPaper('')
      setSelectedSubject('')
      setSelectedTopicId('')
      setSelectedSubtopicId('')
      setError(null)
    }
  }, [isOpen, initialDate, initialMode])

  // Fetch uncompleted syllabus topics and subtopics for adding a manual to-do
  const {
    data: topics = [],
    isLoading: loadingTopics,
  } = useQuery<TopicOption[]>({
    queryKey: ['todos-topic-options'],
    enabled: isOpen && mode === 'add',
    staleTime: 60 * 1000,
    queryFn: async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        return []
      }

      const { data, error } = await supabase
        .from('topics')
        .select(
          `
          id,
          paper,
          subject,
          topic,
          manual_done,
          completed_on,
          subtopics (
            id,
            topic_id,
            name,
            done
          )
        `
        )
        .eq('user_id', user.id)
        .order('paper', { ascending: true })
        .order('subject', { ascending: true })
        .order('topic', { ascending: true })

      if (error) throw error

      // Filter out topics that have already been marked completed from syllabus
      const uncompletedTopics = ((data as unknown as TopicOption[]) || []).filter(
        (t) => {
          const subs = Array.isArray(t.subtopics) ? t.subtopics : []
          if (subs.length > 0) {
            // A topic with subtopics is complete only if ALL subtopics are done
            return !subs.every((s) => s.done)
          }
          // A topic without subtopics is complete if manual_done is true or completed_on is present
          return !t.manual_done && !t.completed_on
        }
      )

      return uncompletedTopics
    },
  })

  // 1. Available uncompleted Papers (unique, sorted)
  const availablePapers = useMemo(() => {
    const set = new Set<string>()
    topics.forEach((t) => {
      if (t.paper && t.paper.trim()) set.add(t.paper.trim())
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [topics])

  // 2. Available Subjects for the chosen Paper (unique, sorted)
  const availableSubjects = useMemo(() => {
    if (!selectedPaper) return []
    const set = new Set<string>()
    topics.forEach((t) => {
      if (t.paper === selectedPaper && t.subject && t.subject.trim()) {
        set.add(t.subject.trim())
      }
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [topics, selectedPaper])

  // 3. Available Topics for the chosen Paper & Subject
  const availableTopics = useMemo(() => {
    if (!selectedPaper || !selectedSubject) return []
    return topics.filter(
      (t) => t.paper === selectedPaper && t.subject === selectedSubject
    )
  }, [topics, selectedPaper, selectedSubject])

  // 4. Selected Topic entity
  const selectedTopic = useMemo(
    () => topics.find((t) => t.id === selectedTopicId),
    [topics, selectedTopicId]
  )

  // 5. Subtopics of the selected topic that have NOT been completed from syllabus
  const availableSubtopics = useMemo(() => {
    if (!selectedTopic || !Array.isArray(selectedTopic.subtopics)) return []
    return selectedTopic.subtopics.filter((s) => !s.done)
  }, [selectedTopic])

  // Select options for CustomSelect
  const paperOptions = useMemo<SelectOption[]>(
    () => availablePapers.map((paper) => ({ value: paper, label: paper })),
    [availablePapers]
  )

  const subjectOptions = useMemo<SelectOption[]>(
    () => availableSubjects.map((sub) => ({ value: sub, label: sub })),
    [availableSubjects]
  )

  const topicOptions = useMemo<SelectOption[]>(
    () =>
      availableTopics.map((t) => ({
        value: t.id,
        label: t.topic,
      })),
    [availableTopics]
  )

  const subtopicOptions = useMemo<SelectOption[]>(() => {
    return [
      { value: '', label: 'Entire topic (no specific subtopic)' },
      ...availableSubtopics.map((s) => ({ value: s.id, label: s.name })),
    ]
  }, [availableSubtopics])

  const pendingCount = useMemo(
    () => todayItems.filter((i) => !i.done).length,
    [todayItems]
  )

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!dueDate.trim()) {
      setError({
        title: 'Missing Date',
        message: 'Please choose a due date for this to-do.',
        action: 'Select a valid date.',
      })
      return
    }

    if (!selectedPaper) {
      setError({
        title: 'Missing Paper',
        message: 'Please select a paper first.',
        action: 'Choose a paper from the dropdown.',
      })
      return
    }

    if (!selectedSubject) {
      setError({
        title: 'Missing Subject',
        message: 'Please select a subject from the list.',
        action: 'Choose a subject.',
      })
      return
    }

    if (!selectedTopicId) {
      setError({
        title: 'Missing Topic',
        message: 'Please select a syllabus topic.',
        action: 'Choose a topic from the list.',
      })
      return
    }

    setSubmitting(true)
    try {
      await createTodo({
        dueDate,
        topicId: selectedTopicId,
        subtopicId: selectedSubtopicId || null,
      })

      // Invalidate relevant queries so all views update immediately
      await queryClient.invalidateQueries({ queryKey: ['todos'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      await queryClient.invalidateQueries({ queryKey: ['todos-topic-options'] })

      // Return to today's list view
      setMode('list')
    } catch (err: unknown) {
      setError(translateError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="todo-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <GlassCard className="w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden bg-white/95 dark:bg-slate-900/95 shadow-2xl border-white/60 dark:border-white/10">
        {/* Header */}
        <div className="flex items-center justify-between p-5 sm:p-6 border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div
              className="size-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
            >
              <ListTodo className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="todo-popup-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  {mode === 'add' ? 'Add To-Do' : 'Today’s To-Dos'}
                </h2>
                {mode === 'list' && (
                  <span
                    className="text-xs font-semibold px-2 py-0.5 rounded-full tabular-nums"
                    style={{
                      backgroundColor: `${currentAccentColor}1A`,
                      color: currentAccentColor,
                    }}
                  >
                    {pendingCount} due
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {mode === 'add'
                  ? 'Plan a syllabus topic or subtopic for your daily schedule'
                  : 'Syllabus revisions, exam revisions, and scheduled to-dos'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {mode === 'list' ? (
              <button
                type="button"
                onClick={() => setMode('add')}
                className="inline-flex items-center gap-1.5 h-[32px] px-3 rounded-xl text-xs font-semibold shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                style={{
                  backgroundColor: `${currentAccentColor}1A`,
                  color: currentAccentColor,
                }}
                title="Add a manual to-do topic"
              >
                <Plus className="size-3.5" />
                <span>Add</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMode('list')}
                className="inline-flex items-center gap-1.5 h-[32px] px-3 rounded-xl text-xs font-medium border border-black/5 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                <span>List</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="size-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Close dialog"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* VIEW 1: TO-DO LIST (Everything due today)                      */}
        {/* ------------------------------------------------------------- */}
        {mode === 'list' && (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-3 flex-1">
            {loadingTodos ? (
              <div className="space-y-3 py-4 animate-pulse">
                <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                <div className="h-16 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
              </div>
            ) : todayItems.length === 0 ? (
              <div className="py-12 text-center space-y-3 flex flex-col items-center justify-center">
                <div className="size-14 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400">
                  <ListTodo className="size-7" />
                </div>
                <div className="space-y-1">
                  <p className="text-[16px] font-semibold text-slate-800 dark:text-slate-200">
                    No to-dos or revisions due today
                  </p>
                  <p className="text-xs text-slate-400 max-w-xs">
                    All syllabus revisions, exam revisions, and scheduled to-dos for today are
                    complete.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMode('add')}
                  className="inline-flex items-center gap-1.5 h-[36px] px-4 rounded-xl text-xs font-semibold shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer mt-2"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  <Plus className="size-3.5" />
                  <span>Add To-do Topic</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {todayItems.map((item) => {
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
                        {/* Checkbox button */}
                        <button
                          type="button"
                          onClick={() => toggleItem(item)}
                          disabled={isOperating || (item.itemType !== 'manual' && item.done)}
                          aria-label={item.done ? 'Marked complete' : 'Mark as complete'}
                          className={cn(
                            'size-6 mt-0.5 rounded-full border flex items-center justify-center shrink-0 transition-all cursor-pointer',
                            item.done
                              ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs cursor-default'
                              : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500 text-transparent hover:text-emerald-500'
                          )}
                        >
                          {isOperating ? (
                            <Loader2 className="size-3 animate-spin text-slate-500" />
                          ) : (
                            <Check className="size-3.5 stroke-[3]" />
                          )}
                        </button>

                        {/* Title, Badges & Subtitle */}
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

                      {/* Right side: Delete button for manual to-dos */}
                      {item.itemType === 'manual' && item.manualTodo && (
                        <button
                          type="button"
                          onClick={() => deleteTodo({ id: item.manualTodo!.id })}
                          className="size-7 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer shrink-0"
                          title="Delete this to-do"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </GlassCardInner>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 2: ADD TO-DO FORM                                        */}
        {/* ------------------------------------------------------------- */}
        {mode === 'add' && (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
            {error && (
              <ErrorMessage
                title={error.title}
                message={error.message}
                action={error.action}
              />
            )}

            {/* Due Date */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="todo-due-date"
                  className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <Calendar className="size-3.5" />
                  Due Date (Asia/Kolkata) *
                </label>
                <button
                  type="button"
                  onClick={() => setDueDate(getKolkataTodayString())}
                  className="text-xs font-medium px-2 py-0.5 rounded-md hover:underline cursor-pointer"
                  style={{ color: currentAccentColor }}
                >
                  Set to Today
                </button>
              </div>
              <DatePicker
                id="todo-due-date"
                value={dueDate}
                onChange={(val) => setDueDate(val)}
              />
            </div>

            {loadingTopics ? (
              <div className="flex items-center gap-2 p-3 text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <Loader2 className="size-4 animate-spin" />
                Loading your syllabus topics...
              </div>
            ) : topics.length === 0 ? (
              <div className="p-3 text-xs text-slate-500 dark:text-slate-400 bg-amber-500/10 border border-amber-500/20 rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
                  <AlertCircle className="size-4" />
                  No uncompleted topics found
                </div>
                <p>
                  All your syllabus topics are marked completed or you haven&apos;t added any yet.{' '}
                  <Link
                    href="/syllabus"
                    onClick={onClose}
                    className="underline font-semibold"
                    style={{ color: currentAccentColor }}
                  >
                    Go to Syllabus
                  </Link>{' '}
                  to add or manage topics.
                </p>
              </div>
            ) : (
              <>
                {/* Paper & Subject Dropdowns side by side */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* 1. Paper Dropdown */}
                  <div>
                    <label
                      htmlFor="todo-paper-select"
                      className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      1. Paper *
                    </label>
                    <CustomSelect
                      id="todo-paper-select"
                      value={selectedPaper}
                      onChange={(val) => {
                        setSelectedPaper(val)
                        setSelectedSubject('')
                        setSelectedTopicId('')
                        setSelectedSubtopicId('')
                      }}
                      options={paperOptions}
                      placeholder="-- Select Paper --"
                    />
                  </div>

                  {/* 2. Subject Dropdown */}
                  <div>
                    <label
                      htmlFor="todo-subject-select"
                      className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      2. Subject *
                    </label>
                    <CustomSelect
                      id="todo-subject-select"
                      value={selectedSubject}
                      disabled={!selectedPaper}
                      onChange={(val) => {
                        setSelectedSubject(val)
                        setSelectedTopicId('')
                        setSelectedSubtopicId('')
                      }}
                      options={subjectOptions}
                      placeholder={
                        selectedPaper ? '-- Select Subject --' : '-- Choose Paper first --'
                      }
                    />
                  </div>
                </div>

                {/* 3. Topic Dropdown */}
                <div>
                  <label
                    htmlFor="todo-topic-select"
                    className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1.5"
                  >
                    <BookOpen className="size-3.5" />
                    3. Topic *
                  </label>
                  <CustomSelect
                    id="todo-topic-select"
                    value={selectedTopicId}
                    disabled={!selectedSubject}
                    onChange={(val) => {
                      setSelectedTopicId(val)
                      setSelectedSubtopicId('')
                    }}
                    options={topicOptions}
                    placeholder={
                      selectedSubject ? '-- Select Topic --' : '-- Choose Subject first --'
                    }
                    searchable={true}
                    searchPlaceholder="Search topic keywords..."
                    emptyMessage="No uncompleted topics found in this subject"
                  />
                </div>

                {/* 4. Subtopic Dropdown (Optional, displayed once topic is selected) */}
                {selectedTopicId && (
                  <div className="animate-in fade-in duration-150">
                    <label
                      htmlFor="todo-subtopic-select"
                      className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      4. Subtopic (Optional)
                    </label>

                    {availableSubtopics.length === 0 ? (
                      <div className="p-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                        No uncompleted subtopics in this topic. This to-do will be assigned to the entire topic.
                      </div>
                    ) : (
                      <CustomSelect
                        id="todo-subtopic-select"
                        value={selectedSubtopicId}
                        onChange={(val) => setSelectedSubtopicId(val)}
                        options={subtopicOptions}
                        placeholder="Entire topic (no specific subtopic)"
                      />
                    )}
                  </div>
                )}
              </>
            )}

            {/* Action buttons */}
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setMode('list')}
                disabled={submitting}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !selectedTopicId}
                className="px-5 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-sm transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <Check className="size-4" />
                    Add To-Do
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </GlassCard>
    </div>
  )
}
