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
import {
  SearchableMultiSelect,
  type MultiSelectOption,
} from '@/components/ui/searchable-multi-select'
import { useTodos, invalidateExamTodoQueries, type UnifiedTodoItem } from '@/hooks/use-todos'
import { usePtsRevisionsDue } from '@/hooks/use-pts-data'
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

interface PtsTopicOption {
  id: string
  label: string
  test_id: string
  created_at?: string
  done?: boolean
  done_on?: string | null
}

interface ExamTestOption {
  id: string
  test_no: string
  title: string
  test_date: string | null
  completed: boolean
  pts_topics?: PtsTopicOption[]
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
    todos,
    todayItems,
    toggleItem,
    activeItemId,
    deleteTodo,
    isLoading: loadingTodos,
  } = useTodos()
  const { data: ptsRevisions = [] } = usePtsRevisionsDue()

  const [mode, setMode] = useState<'list' | 'add'>(initialMode)
  const [todoType, setTodoType] = useState<'syllabus' | 'exam'>('syllabus')
  const [dueDate, setDueDate] = useState(initialDate || '')

  // Form selection states
  const [selectedPaper, setSelectedPaper] = useState('')
  const [selectedTopicId, setSelectedTopicId] = useState('')
  const [selectedTestId, setSelectedTestId] = useState('')

  // Batch selection states (IDs for SearchableMultiSelect)
  const [selectedSyllabusIds, setSelectedSyllabusIds] = useState<string[]>([])
  const [selectedExamIds, setSelectedExamIds] = useState<string[]>([])

  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)

  // Initialize or reset form when modal opens
  useEffect(() => {
    queueMicrotask(() => {
      if (isOpen) {
        setMode(initialMode || 'list')
        setTodoType('syllabus')
        setDueDate(initialDate || getKolkataTodayString())
        setSelectedPaper('')
        setSelectedTopicId('')
        setSelectedTestId('')
        setSelectedSyllabusIds([])
        setSelectedExamIds([])
        setFeedbackMessage(null)
        setError(null)
      }
    })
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

  // Category options: Syllabus or Exam (default Syllabus)
  const todoTypeOptions: SelectOption[] = [
    { value: 'syllabus', label: 'Syllabus' },
    { value: 'exam', label: 'Exam' },
  ]

  // Interface for data attached to multi-select options
  interface SyllabusItemData {
    topicId: string
    subtopicId: string | null
    label: string
  }

  interface ExamItemData {
    ptsTopicId: string
    label: string
  }

  // 1. Available uncompleted Papers (unique, sorted)
  const availablePapers = useMemo(() => {
    const set = new Set<string>()
    topics.forEach((t) => {
      if (t.paper && t.paper.trim()) set.add(t.paper.trim())
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [topics])

  const paperOptions = useMemo<SelectOption[]>(
    () => availablePapers.map((paper) => ({ value: paper, label: paper })),
    [availablePapers]
  )

  // 2. Available Topics for chosen Paper
  const availableTopics = useMemo(() => {
    if (!selectedPaper) return []
    return topics.filter((t) => t.paper === selectedPaper)
  }, [topics, selectedPaper])

  const topicOptions = useMemo<SelectOption[]>(() => {
    return availableTopics.map((t) => ({
      value: t.id,
      label: t.topic,
      badge: t.subject && t.subject !== t.paper ? t.subject : undefined,
    }))
  }, [availableTopics])

  const selectedTopic = useMemo(
    () => availableTopics.find((t) => t.id === selectedTopicId),
    [availableTopics, selectedTopicId]
  )

  // 3. Subtopics for chosen Topic to select via SearchableMultiSelect
  const syllabusSubtopicOptions = useMemo<MultiSelectOption<SyllabusItemData>[]>(() => {
    if (!selectedTopic) return []
    const uncompletedSubs = (selectedTopic.subtopics || []).filter((s) => !s.done)

    if (uncompletedSubs.length > 0) {
      return uncompletedSubs.map((sub) => ({
        id: `sub-${sub.id}`,
        label: sub.name,
        subtitle: selectedTopic.topic,
        data: {
          topicId: selectedTopic.id,
          subtopicId: sub.id,
          label: sub.name,
        },
      }))
    }

    if (!selectedTopic.manual_done && !selectedTopic.completed_on) {
      return [
        {
          id: `topic-${selectedTopic.id}`,
          label: `${selectedTopic.topic} (Entire topic)`,
          subtitle: selectedTopic.subject,
          data: {
            topicId: selectedTopic.id,
            subtopicId: null,
            label: selectedTopic.topic,
          },
        },
      ]
    }

    return []
  }, [selectedTopic])

  // Query uncompleted exams from pts_tests with their topics
  const {
    data: examTests = [],
    isLoading: loadingExams,
  } = useQuery<ExamTestOption[]>({
    queryKey: ['todo-exam-tests'],
    enabled: isOpen && mode === 'add' && todoType === 'exam',
    staleTime: 30 * 1000,
    queryFn: async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return []

      const { data, error } = await supabase
        .from('pts_tests')
        .select(`
          id,
          test_no,
          title,
          test_date,
          completed,
          pts_topics (
            id,
            test_id,
            label,
            created_at,
            done,
            done_on
          )
        `)
        .eq('user_id', user.id)
        .eq('completed', false)
        .order('test_date', { ascending: true })

      if (error) throw error
      return (data as unknown as ExamTestOption[]) || []
    },
  })

  // Exam dropdown options: test number and title
  const examOptions = useMemo<SelectOption[]>(() => {
    return examTests.map((t) => ({
      value: t.id,
      label: t.test_no ? `${t.test_no} · ${t.title}` : t.title,
    }))
  }, [examTests])

  const selectedTest = useMemo(
    () => examTests.find((t) => t.id === selectedTestId),
    [examTests, selectedTestId]
  )

  // Exam topics for chosen Exam to select via SearchableMultiSelect
  const examTopicOptions = useMemo<MultiSelectOption<ExamItemData>[]>(() => {
    if (!selectedTest) return []
    const uncompletedTopics = (selectedTest.pts_topics || []).filter((tp) => !tp.done)
    const testTitle = selectedTest.test_no
      ? `${selectedTest.test_no} · ${selectedTest.title}`
      : selectedTest.title

    return uncompletedTopics.map((tp) => ({
      id: tp.id,
      label: tp.label,
      subtitle: testTitle,
      data: {
        ptsTopicId: tp.id,
        label: tp.label,
      },
    }))
  }, [selectedTest])

  // Fast map lookup for selected items
  const syllabusOptionsMap = useMemo(() => {
    const map = new Map<string, MultiSelectOption<SyllabusItemData>>()
    syllabusSubtopicOptions.forEach((opt) => map.set(opt.id, opt))
    return map
  }, [syllabusSubtopicOptions])

  const examOptionsMap = useMemo(() => {
    const map = new Map<string, MultiSelectOption<ExamItemData>>()
    examTopicOptions.forEach((opt) => map.set(opt.id, opt))
    return map
  }, [examTopicOptions])

  // Count of selected items
  const selectedCount =
    todoType === 'syllabus' ? selectedSyllabusIds.length : selectedExamIds.length

  const pendingCount = useMemo(
    () => todayItems.filter((i) => !i.done).length,
    [todayItems]
  )

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setFeedbackMessage(null)

    if (!dueDate.trim()) {
      setError({
        title: 'Missing Date',
        message: 'Please choose a due date for this to-do.',
        action: 'Select a valid date.',
      })
      return
    }

    const isToday = dueDate === getKolkataTodayString()

    // 1. Prepare items to process
    interface BatchTodoItem {
      label: string
      topicId: string | null
      subtopicId: string | null
      ptsTopicId: string | null
    }

    const itemsToProcess: BatchTodoItem[] = []

    if (todoType === 'exam') {
      if (!selectedTestId) {
        setError({
          title: 'Missing Exam',
          message: 'Please select an exam first.',
          action: 'Choose an exam from the dropdown.',
        })
        return
      }

      if (selectedExamIds.length === 0) {
        setError({
          title: 'Missing Exam Topic',
          message: 'Please select at least one exam topic to add.',
          action: 'Select at least one exam topic from the list.',
        })
        return
      }

      for (const id of selectedExamIds) {
        const item = examOptionsMap.get(id)
        if (item?.data) {
          itemsToProcess.push({
            label: item.data.label,
            topicId: null,
            subtopicId: null,
            ptsTopicId: item.data.ptsTopicId,
          })
        }
      }
    } else {
      if (!selectedPaper) {
        setError({
          title: 'Missing Paper',
          message: 'Please select a paper first.',
          action: 'Choose a paper from the dropdown.',
        })
        return
      }

      if (!selectedTopicId) {
        setError({
          title: 'Missing Topic',
          message: 'Please select a topic first.',
          action: 'Choose a topic from the dropdown.',
        })
        return
      }

      if (selectedSyllabusIds.length === 0) {
        setError({
          title: 'Missing Subtopic',
          message: 'Please select at least one subtopic or topic to add.',
          action: 'Select at least one subtopic from the list.',
        })
        return
      }

      for (const id of selectedSyllabusIds) {
        const item = syllabusOptionsMap.get(id)
        if (item?.data) {
          itemsToProcess.push({
            label: item.data.label,
            topicId: item.data.topicId,
            subtopicId: item.data.subtopicId,
            ptsTopicId: null,
          })
        }
      }
    }

    setSubmitting(true)
    let addedCount = 0
    let skippedCount = 0
    const failedItems: Array<{ name: string; error: TranslatedError }> = []

    try {
      for (const item of itemsToProcess) {
        let shouldSkip = false

        if (item.ptsTopicId) {
          // Check if already in todos for this date
          const inTodosForDate = todos.some(
            (t) => t.pts_topic_id === item.ptsTopicId && t.due_date === dueDate
          )
          // Also duplicate rule: exam topic already due today is not added again
          const inDueToday =
            isToday &&
            (todayItems.some((i) => i.ptsItem?.topicId === item.ptsTopicId) ||
              ptsRevisions.some((r) => r.topicId === item.ptsTopicId))

          if (inTodosForDate || inDueToday) {
            shouldSkip = true
          }
        } else {
          // Syllabus item check
          const inTodosForDate = todos.some((t) => {
            if (t.due_date !== dueDate) return false
            if (item.subtopicId) {
              return t.subtopic_id === item.subtopicId
            }
            return t.topic_id === item.topicId && !t.subtopic_id
          })
          if (inTodosForDate) {
            shouldSkip = true
          }
        }

        if (shouldSkip) {
          skippedCount++
          continue
        }

        // Insert item
        try {
          await createTodo({
            dueDate,
            topicId: item.topicId,
            subtopicId: item.subtopicId,
            ptsTopicId: item.ptsTopicId,
          })
          addedCount++
        } catch (err: unknown) {
          const errObj = err as { code?: string; message?: string }
          const isDuplicate =
            errObj?.code === '23505' ||
            String(errObj?.message || '').toLowerCase().includes('duplicate') ||
            String(errObj?.message || '').toLowerCase().includes('unique')

          if (isDuplicate) {
            skippedCount++
          } else {
            failedItems.push({
              name: item.label,
              error: translateError(err),
            })
          }
        }
      }

      // Invalidate relevant queries so all views update immediately
      if (todoType === 'exam') {
        await invalidateExamTodoQueries(queryClient)
      } else {
        await queryClient.invalidateQueries({ queryKey: ['todos'], refetchType: 'all' })
        await queryClient.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'all' })
        await queryClient.invalidateQueries({ queryKey: ['todos-topic-options'], refetchType: 'all' })
      }

      // Compose feedback message
      let messageText = ''
      if (skippedCount > 0) {
        messageText = `Added ${addedCount}. Skipped ${skippedCount} already in your To-do.`
      } else {
        messageText = `Added ${addedCount} to your To-do.`
      }
      setFeedbackMessage(messageText)

      if (failedItems.length > 0) {
        setError({
          title: 'Some items could not be added',
          message: failedItems
            .map((f) => `"${f.name}": ${f.error.message}`)
            .join('; '),
          action: 'Check the failed items and try again.',
        })
      }

      // Clear selections and return to list view
      setSelectedPaper('')
      setSelectedTopicId('')
      setSelectedTestId('')
      setSelectedSyllabusIds([])
      setSelectedExamIds([])
      setMode('list')
    } catch (outerErr: unknown) {
      setError(translateError(outerErr))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="todo-popup-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <GlassCard className={cn(
        'w-full max-w-lg max-h-[90dvh] flex flex-col bg-white/95 dark:bg-slate-900/95 shadow-2xl border-white/60 dark:border-white/10 my-auto',
        'overflow-hidden'
      )}>
        {/* Header */}
        <div className="flex items-center justify-between p-5 sm:p-6 border-b border-slate-200/70 dark:border-slate-800 shrink-0">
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
          <div className="p-5 sm:p-6 overflow-y-auto space-y-3 flex-1 min-h-0">
            {feedbackMessage && (
              <div className="p-3.5 rounded-xl text-xs bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2 animate-in fade-in duration-150">
                <div className="flex items-center gap-2">
                  <Check className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-semibold">{feedbackMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedbackMessage(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Dismiss message"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}
            {error && (
              <ErrorMessage
                title={error.title}
                message={error.message}
                action={error.action}
              />
            )}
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
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
            {/* Scrollable form body */}
            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
            {error && (
              <ErrorMessage
                title={error.title}
                message={error.message}
                action={error.action}
              />
            )}

            {/* Top Dropdown: Category (Syllabus or Exam, default Syllabus) */}
            <div className="shrink-0">
              <label
                htmlFor="todo-category-select"
                className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Category *
              </label>
              <CustomSelect
                id="todo-category-select"
                value={todoType}
                onChange={(val) => {
                  setTodoType(val as 'syllabus' | 'exam')
                  setError(null)
                }}
                options={todoTypeOptions}
                dropdownClassName="w-full min-w-full max-w-full"
              />
            </div>

            {/* Due Date */}
              <div className="shrink-0">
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
                align="left"
              />
            </div>

            {/* EXAM FLOW */}
            {todoType === 'exam' && (
              <>
                {loadingExams ? (
                  <div className="flex items-center gap-2 p-3 text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                    <Loader2 className="size-4 animate-spin" />
                    Loading your exams...
                  </div>
                ) : examTests.length === 0 ? (
                  <div className="p-3 text-xs text-slate-500 dark:text-slate-400 bg-amber-500/10 border border-amber-500/20 rounded-xl space-y-1">
                    <div className="flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
                      <AlertCircle className="size-4" />
                      No active exams found
                    </div>
                    <p>
                      You don&apos;t have any active (uncompleted) exams yet.{' '}
                      <Link
                        href="/pts"
                        onClick={onClose}
                        className="underline font-semibold"
                        style={{ color: currentAccentColor }}
                      >
                        Go to Exams
                      </Link>{' '}
                      to add or manage test series.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 pt-0.5">
                    {/* 1. Exam Dropdown */}
                      <div className="shrink-0">
                        <label
                          htmlFor="todo-exam-select"
                        className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 mb-1.5"
                      >
                        1. Exam *
                      </label>
                      <CustomSelect
                        id="todo-exam-select"
                        value={selectedTestId}
                        onChange={(val) => {
                          setSelectedTestId(val)
                          setSelectedExamIds([])
                        }}
                        options={examOptions}
                        placeholder="-- Select Exam --"
                        searchable={true}
                        searchPlaceholder="Search exam..."
                        dropdownClassName="w-full min-w-full max-w-full"
                      />
                    </div>

                    {/* 2. Exam Topics Searchable Multi-Select */}
                    {selectedTestId && selectedTest && (
                      <div className="space-y-1.5 pt-1 animate-in fade-in duration-150">
                        <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                          <BookOpen className="size-3.5" />
                          2. Exam Topics *
                        </label>
                        {examTopicOptions.length === 0 ? (
                          <div className="p-3 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                            No uncompleted topics found for this exam.
                          </div>
                        ) : (
                          <SearchableMultiSelect
                            id="todo-exam-topics-select"
                            options={examTopicOptions}
                            selectedIds={selectedExamIds}
                            onChange={setSelectedExamIds}
                            searchPlaceholder="Search exam topics..."
                            emptyMessage="No matching exam topics found."
                            selectAllText="Select all"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* SYLLABUS FLOW */}
            {todoType === 'syllabus' && (
              <>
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
                  <div className="space-y-3 pt-0.5">
                    {/* Paper & Topic Dropdowns */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 shrink-0">
                      {/* 1. Paper Dropdown */}
                      <div className="relative z-20">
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
                            setSelectedTopicId('')
                            setSelectedSyllabusIds([])
                          }}
                          options={paperOptions}
                          placeholder="-- Select Paper --"
                          searchable={true}
                          searchPlaceholder="Search paper..."
                          dropdownClassName="w-full min-w-full max-w-full"
                        />
                      </div>

                      {/* 2. Topic Dropdown */}
                      <div className="relative z-10">
                        <label
                          htmlFor="todo-topic-select"
                          className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 mb-1.5"
                        >
                          2. Topic *
                        </label>
                        <CustomSelect
                          id="todo-topic-select"
                          value={selectedTopicId}
                          disabled={!selectedPaper}
                          onChange={(val) => {
                            setSelectedTopicId(val)
                            setSelectedSyllabusIds([])
                          }}
                          options={topicOptions}
                          placeholder={
                            selectedPaper ? '-- Select Topic --' : '-- Choose Paper first --'
                          }
                          searchable={true}
                          searchPlaceholder="Search topic..."
                          align="right"
                          dropdownClassName="w-full min-w-full max-w-full"
                        />
                      </div>
                    </div>

                    {/* 3. Subtopics Searchable Multi-Select */}
                    {selectedPaper && selectedTopicId && selectedTopic && (
                      <div className="space-y-1.5 pt-1 animate-in fade-in duration-150">
                        <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                          <BookOpen className="size-3.5" />
                          3. Subtopics *
                        </label>
                        {syllabusSubtopicOptions.length === 0 ? (
                          <div className="p-3 text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                            No uncompleted subtopics in this topic.
                          </div>
                        ) : (
                          <SearchableMultiSelect
                            id="todo-syllabus-subtopics-select"
                            options={syllabusSubtopicOptions}
                            selectedIds={selectedSyllabusIds}
                            onChange={setSelectedSyllabusIds}
                            searchPlaceholder="Search subtopics..."
                            emptyMessage="No matching subtopics found."
                            selectAllText="Select all"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Action buttons with count */}
            </div>

            <div className="p-4 sm:p-5 flex items-center justify-between gap-3 border-t border-slate-200/70 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xs shrink-0">
              <div className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                {selectedCount === 1 ? '1 selected' : `${selectedCount} selected`}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || selectedCount === 0}
                  className="px-5 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-sm transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Adding {selectedCount}...
                    </>
                  ) : (
                    <>
                      <Check className="size-4" />
                      {selectedCount > 0
                        ? `Add ${selectedCount} to To-do`
                        : 'Add to To-do'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </GlassCard>
    </div>
  )
}
