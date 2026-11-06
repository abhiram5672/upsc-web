'use client'

import { useState, useMemo, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listUserTodos,
  setTodoDone,
  deleteTodo,
  type TodoItem,
} from '@/lib/rpc/todos'
import { setTopicDoneRpc, setSubtopicDoneRpc } from '@/lib/rpc/syllabus-mutations'
import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { showError } from '@/components/shared/error-message'
import { useRevisionsData } from '@/hooks/use-revisions-data'
import {
  usePtsRevisionsDue,
  usePtsMutations,
  usePtsCards,
} from '@/hooks/use-pts-data'
import type { PtsRevisionItem, PtsCard } from '@/lib/pts'
import type { TopicItem as SyllabusTopicItem } from '@/hooks/use-syllabus'
import type { RevisionBuckets } from '@/lib/revisions'
import {
  getUtcTodayString,
  toUtcDatePart,
} from '@/components/features/revise/revision-action-button'

export type TodoItemType = 'manual' | 'syllabus_revision' | 'exam_revision' | 'exam_schedule'

export interface UnifiedTodoItem {
  id: string
  itemType: TodoItemType
  title: string
  subtitle?: string
  badge?: string
  dueDate: string
  done: boolean
  doneOn?: string | null
  manualTodo?: TodoItem
  syllabusItem?: {
    topicId: string
    subtopicId?: string
    isSubtopic?: boolean
  }
  ptsItem?: {
    topicId: string
    testId?: string
  }
  examItem?: {
    testId: string
  }
}

function extractSyllabusRevisionsDueToday(
  revisionsData: { buckets: RevisionBuckets; gapsCount?: number } | undefined,
  cachedSyllabus: SyllabusTopicItem[] | undefined,
  todos: TodoItem[] | undefined,
  isToday: (dateStr: string | null | undefined) => boolean,
  isDueTodayOrEarlier: (dateStr: string | null | undefined) => boolean,
  isLoggedToday: (log: string[] | undefined) => boolean,
  locallyCompletedIds: Set<string>
): UnifiedTodoItem[] {
  const items: UnifiedTodoItem[] = []
  const seenIds = new Set<string>()
  const gapsCount = revisionsData?.gapsCount || 3

  // 1. From revisionsData buckets
  if (revisionsData?.buckets) {
    const candidateList = [
      ...(revisionsData.buckets.dueToday || []),
      ...(revisionsData.buckets.upcoming || []),
      ...(revisionsData.buckets.overdue || []),
    ]

    for (const item of candidateList) {
      const rawId = item.id || item.topicId
      if (seenIds.has(rawId)) continue

      const revLog = item.revisionLog || []
      const isDue = item.isSubtopic
        ? isDueTodayOrEarlier(item.nextDue)
        : isToday(item.nextDue)
      const isDone = isLoggedToday(revLog) || locallyCompletedIds.has(rawId)

      if (isDue || isDone) {
        seenIds.add(rawId)
        items.push({
          id: `syl-${rawId}`,
          itemType: 'syllabus_revision',
          title: item.title || item.topic,
          subtitle: `${item.isSubtopic ? `${item.topic} · ` : ''}${item.subject} · Rev ${item.stage + (isDone ? 0 : 1)} of ${gapsCount}`,
          badge: item.paper || 'Syllabus',
          dueDate: item.nextDue || getKolkataTodayString(),
          done: isDone,
          doneOn: isDone ? revLog[revLog.length - 1] || getKolkataTodayString() : null,
          syllabusItem: {
            topicId: item.topicId,
            subtopicId: item.subtopicId,
            isSubtopic: item.isSubtopic,
          },
        })
      }
    }
  }

  // 2. From cached syllabus topics (if any topics/subtopics not yet in seenIds)
  if (Array.isArray(cachedSyllabus)) {
    for (const topic of cachedSyllabus) {
      const subs = Array.isArray(topic.subtopics) ? topic.subtopics : []
      if (subs.length > 0) {
        for (const sub of subs) {
          if (!sub.done && !sub.next_due) continue
          const rawId = sub.id
          if (seenIds.has(rawId)) continue

          const revLog = sub.revision_log || []
          const isDue = isDueTodayOrEarlier(sub.next_due)
          const isDone = isLoggedToday(revLog) || locallyCompletedIds.has(rawId)

          if (isDue || isDone) {
            seenIds.add(rawId)
            items.push({
              id: `syl-${rawId}`,
              itemType: 'syllabus_revision',
              title: sub.name,
              subtitle: `${topic.topic} · ${topic.subject} · Rev ${revLog.length + (isDone ? 0 : 1)} of ${gapsCount}`,
              badge: topic.paper || 'Syllabus',
              dueDate: sub.next_due || getKolkataTodayString(),
              done: isDone,
              doneOn: isDone ? revLog[revLog.length - 1] || getKolkataTodayString() : null,
              syllabusItem: {
                topicId: topic.id,
                subtopicId: sub.id,
                isSubtopic: true,
              },
            })
          }
        }
      } else {
        if (!topic.completed_on && !topic.manual_done) continue
        const rawId = topic.id
        if (seenIds.has(rawId)) continue

        const revLog = topic.revision_log || []
        const isDue = isToday(topic.next_due)
        const isDone = isLoggedToday(revLog) || locallyCompletedIds.has(rawId)

        if (isDue || isDone) {
          seenIds.add(rawId)
          items.push({
            id: `syl-${rawId}`,
            itemType: 'syllabus_revision',
            title: topic.topic,
            subtitle: `${topic.paper} · ${topic.subject} · Rev ${revLog.length + (isDone ? 0 : 1)} of ${gapsCount}`,
            badge: topic.paper || 'Syllabus',
            dueDate: topic.next_due || getKolkataTodayString(),
            done: isDone,
            doneOn: isDone ? revLog[revLog.length - 1] || getKolkataTodayString() : null,
            syllabusItem: {
              topicId: topic.id,
              isSubtopic: false,
            },
          })
        }
      }
    }
  }

  // 3. From todos list (subtopics queried with next_due, revision_log, done_on)
  if (Array.isArray(todos)) {
    for (const t of todos) {
      if (!t.subtopic_id || !t.subtopic) continue
      const rawId = t.subtopic_id
      if (seenIds.has(rawId)) continue

      const sub = t.subtopic
      const revLog = Array.isArray(sub.revision_log) ? sub.revision_log.map(String) : []
      const isDue = isDueTodayOrEarlier(sub.next_due)
      const isDone = isLoggedToday(revLog) || locallyCompletedIds.has(rawId)

      if (isDue || isDone) {
        seenIds.add(rawId)
        items.push({
          id: `syl-${rawId}`,
          itemType: 'syllabus_revision',
          title: sub.name,
          subtitle: `${t.topic?.topic ? `${t.topic.topic} · ` : ''}${t.topic?.subject || ''} · Rev ${revLog.length + (isDone ? 0 : 1)} of ${gapsCount}`,
          badge: t.topic?.paper || 'Syllabus',
          dueDate: sub.next_due || getKolkataTodayString(),
          done: isDone,
          doneOn: isDone ? revLog[revLog.length - 1] || getKolkataTodayString() : null,
          syllabusItem: {
            topicId: t.topic_id || '',
            subtopicId: sub.id || rawId,
            isSubtopic: true,
          },
        })
      }
    }
  }

  return items
}

function extractPtsRevisionsDueToday(
  ptsRevisions: PtsRevisionItem[],
  cachedPtsCards: PtsCard[] | undefined,
  isToday: (dateStr: string | null | undefined) => boolean,
  isLoggedToday: (log: string[] | undefined) => boolean,
  locallyCompletedIds: Set<string>
): UnifiedTodoItem[] {
  const items: UnifiedTodoItem[] = []
  const seenIds = new Set<string>()

  // 1. From ptsRevisions list
  if (Array.isArray(ptsRevisions)) {
    for (const item of ptsRevisions) {
      if (seenIds.has(item.topicId)) continue

      const revLog = item.revisionLog || []
      const isDue = isToday(item.nextDue) || item.bucket === 'today'
      const isDone = isLoggedToday(revLog) || locallyCompletedIds.has(item.topicId)

      if (isDue || isDone) {
        seenIds.add(item.topicId)
        items.push({
          id: `pts-${item.topicId}`,
          itemType: 'exam_revision',
          title: item.topicLabel,
          subtitle: `${item.testNo} · ${item.testTitle} · Rev ${item.revisionStage + (isDone ? 0 : 1)}`,
          badge: item.testNo || 'PTS',
          dueDate: item.nextDue || getKolkataTodayString(),
          done: isDone,
          doneOn: isDone ? revLog[revLog.length - 1] || getKolkataTodayString() : null,
          ptsItem: {
            topicId: item.topicId,
            testId: item.testId,
          },
        })
      }
    }
  }

  // 2. From cached PTS cards
  if (Array.isArray(cachedPtsCards)) {
    for (const card of cachedPtsCards) {
      const topics = card.topics || []
      for (const tp of topics) {
        if (!tp.done) continue
        if (seenIds.has(tp.id)) continue

        const revLog = tp.revisionLog || []
        const isDue = isToday(tp.nextDue) || tp.isDueToday
        const isDone = isLoggedToday(revLog) || locallyCompletedIds.has(tp.id)

        if (isDue || isDone) {
          seenIds.add(tp.id)
          items.push({
            id: `pts-${tp.id}`,
            itemType: 'exam_revision',
            title: tp.label,
            subtitle: `${card.testNo} · ${card.title}`,
            badge: card.testNo || 'PTS',
            dueDate: tp.nextDue || getKolkataTodayString(),
            done: isDone,
            doneOn: isDone ? revLog[revLog.length - 1] || getKolkataTodayString() : null,
            ptsItem: {
              topicId: tp.id,
              testId: card.id,
            },
          })
        }
      }
    }
  }

  return items
}

function extractExamSchedulesDueToday(
  ptsCards: PtsCard[],
  isToday: (dateStr: string | null | undefined) => boolean,
  isDueTodayOrEarlier: (dateStr: string | null | undefined) => boolean,
  locallyCompletedIds: Set<string>
): UnifiedTodoItem[] {
  const items: UnifiedTodoItem[] = []
  if (!Array.isArray(ptsCards)) return items

  for (const card of ptsCards) {
    if (!card.testDate) continue
    const isScheduledToday = isToday(card.testDate)
    const isOverdue = isDueTodayOrEarlier(card.testDate) && !card.completed
    const isCompletedLocally = locallyCompletedIds.has(`exam-${card.id}`)
    const isDone = Boolean(card.completed) || isCompletedLocally

    if (isScheduledToday || isOverdue || isDone) {
      items.push({
        id: `exam-${card.id}`,
        itemType: 'exam_schedule',
        title: card.title,
        subtitle: `${card.testNo} · ${card.type}`,
        badge: card.testNo || 'Exam',
        dueDate: card.testDate,
        done: isDone,
        doneOn: isDone ? card.testDate : null,
        examItem: {
          testId: card.id,
        },
      })
    }
  }

  return items
}

function extractManualTodosDueToday(
  todos: TodoItem[],
  isToday: (dateStr: string | null | undefined) => boolean
): UnifiedTodoItem[] {
  const items: UnifiedTodoItem[] = []

  for (const t of todos) {
    if (isToday(t.due_date)) {
      items.push({
        id: `manual-${t.id}`,
        itemType: 'manual',
        title: t.topic?.topic || 'General Topic',
        subtitle: t.subtopic?.name
          ? `${t.topic?.subject || ''} · ${t.subtopic.name}`
          : t.topic?.subject,
        badge: t.topic?.paper || 'To-Do',
        dueDate: t.due_date,
        done: Boolean(t.done),
        doneOn: t.done_on,
        manualTodo: t,
      })
    }
  }

  return items
}

export function useTodos() {
  const queryClient = useQueryClient()
  const {
    data: revisionsData,
    completeRevision: completeSyllabusRevision,
    undoRevision: undoSyllabusRevision,
  } = useRevisionsData()
  const { data: ptsRevisions = [] } = usePtsRevisionsDue()
  const {
    completeRevision: completePtsRevision,
    undoRevision: undoPtsRevision,
    setTestCompleted,
  } = usePtsMutations()
  const { data: ptsCards = [] } = usePtsCards()

  const [activeItemId, setActiveItemId] = useState<string | null>(null)
  const [locallyCompletedIds, setLocallyCompletedIds] = useState<Set<string>>(new Set())

  const query = useQuery<TodoItem[], Error>({
    queryKey: ['todos'],
    queryFn: async () => {
      return listUserTodos()
    },
  })

  const todayStr = useMemo(() => getKolkataTodayString(), [])
  const utcTodayStr = useMemo(() => getUtcTodayString(), [])

  const isToday = useCallback(
    (dateStr: string | null | undefined): boolean => {
      if (!dateStr) return false
      const part = toUtcDatePart(dateStr)
      return part === todayStr || part === utcTodayStr
    },
    [todayStr, utcTodayStr]
  )

  const isDueTodayOrEarlier = useCallback(
    (dateStr: string | null | undefined): boolean => {
      const part = toUtcDatePart(dateStr)
      if (!part) return false
      const todayUtc = getUtcTodayString()
      return part <= todayUtc
    },
    []
  )

  const isLoggedToday = useCallback(
    (log: string[] = []): boolean => {
      if (!log || log.length === 0) return false
      const lastEntry = toUtcDatePart(log[log.length - 1])
      return lastEntry === getUtcTodayString()
    },
    []
  )

  // Toggle done mutation with optimistic update & triggering syllabus revision gap schedules
  const toggleDoneMutation = useMutation<
    unknown,
    Error,
    {
      id: string
      done: boolean
      topicId?: string | null
      subtopicId?: string | null
    },
    { previousTodos?: TodoItem[] }
  >({
    onMutate: async ({ id, done }) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] })
      const previousTodos = queryClient.getQueryData<TodoItem[]>(['todos'])

      const todayStrCurrent = getKolkataTodayString()

      queryClient.setQueryData<TodoItem[]>(['todos'], (old = []) =>
        old.map((item) =>
          item.id === id
            ? {
                ...item,
                done,
                done_on: done ? todayStrCurrent : null,
              }
            : item
        )
      )

      return { previousTodos }
    },
    mutationFn: async ({ id, done, topicId, subtopicId }) => {
      const supabase = createClient()

      // 1. Update the todo item in the todos table
      await setTodoDone(id, done, supabase)

      // 2. Trigger the revision gap schedule and syllabus completion
      // using the exact same RPCs as the syllabus page
      if (subtopicId) {
        const { error: sErr } = await setSubtopicDoneRpc(supabase, {
          p_subtopic_id: subtopicId,
          p_done: done,
        })
        if (sErr) throw sErr
      } else if (topicId) {
        const { error: tErr } = await setTopicDoneRpc(supabase, {
          p_topic_id: topicId,
          p_done: done,
        })
        if (tErr) throw tErr
      }
    },
    onError: (err, _vars, context) => {
      showError(err, 'Update to-do')
      if (context?.previousTodos) {
        queryClient.setQueryData(['todos'], context.previousTodos)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['syllabus'] })
      queryClient.invalidateQueries({ queryKey: ['revisions_data'] })
      queryClient.invalidateQueries({ queryKey: ['todos-topic-options'] })
    },
  })

  // Delete mutation with optimistic update
  const deleteMutation = useMutation<
    unknown,
    Error,
    { id: string },
    { previousTodos?: TodoItem[] }
  >({
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] })
      const previousTodos = queryClient.getQueryData<TodoItem[]>(['todos'])

      queryClient.setQueryData<TodoItem[]>(['todos'], (old = []) =>
        old.filter((item) => item.id !== id)
      )

      return { previousTodos }
    },
    mutationFn: async ({ id }) => {
      return deleteTodo(id)
    },
    onError: (err, _vars, context) => {
      showError(err, 'Delete to-do')
      if (context?.previousTodos) {
        queryClient.setQueryData(['todos'], context.previousTodos)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // Unified list of everything due today
  const todayItems = useMemo<UnifiedTodoItem[]>(() => {
    const cachedSyllabus = queryClient.getQueryData<SyllabusTopicItem[]>(['syllabus'])
    const cachedPtsCards = queryClient.getQueryData<PtsCard[]>(['pts_cards'])

    const syllabusList = extractSyllabusRevisionsDueToday(
      revisionsData,
      cachedSyllabus,
      query.data,
      isToday,
      isDueTodayOrEarlier,
      isLoggedToday,
      locallyCompletedIds
    )
    const ptsList = extractPtsRevisionsDueToday(
      ptsRevisions,
      ptsCards.length > 0 ? ptsCards : cachedPtsCards,
      isToday,
      isLoggedToday,
      locallyCompletedIds
    )
    const examList = extractExamSchedulesDueToday(
      ptsCards.length > 0 ? ptsCards : cachedPtsCards || [],
      isToday,
      isDueTodayOrEarlier,
      locallyCompletedIds
    )
    const manualList = extractManualTodosDueToday(query.data || [], isToday)

    const combined = [...syllabusList, ...ptsList, ...examList, ...manualList]

    // Sort: active (uncompleted) first, then completed; tiebreak by title
    return combined.sort((a, b) => {
      if (a.done === b.done) {
        return a.title.localeCompare(b.title)
      }
      return a.done ? 1 : -1
    })
  }, [
    revisionsData,
    ptsRevisions,
    ptsCards,
    query.data,
    isToday,
    isDueTodayOrEarlier,
    isLoggedToday,
    locallyCompletedIds,
    queryClient,
  ])

  // Unified toggle/tick handler for any item in today's to-do list
  const toggleItem = useCallback(
    async (item: UnifiedTodoItem) => {
      setActiveItemId(item.id)
      try {
        if (item.itemType === 'manual' && item.manualTodo) {
          await toggleDoneMutation.mutateAsync({
            id: item.manualTodo.id,
            done: !item.done,
            topicId: item.manualTodo.topic_id,
            subtopicId: item.manualTodo.subtopic_id,
          })
        } else if (item.itemType === 'syllabus_revision' && item.syllabusItem) {
          const rawId = item.id.replace('syl-', '')
          if (!item.done) {
            setLocallyCompletedIds((prev) => new Set(prev).add(rawId))
            await completeSyllabusRevision({
              topicId: item.syllabusItem.topicId,
              subtopicId: item.syllabusItem.subtopicId,
            })
          } else {
            setLocallyCompletedIds((prev) => {
              const next = new Set(prev)
              next.delete(rawId)
              return next
            })
            await undoSyllabusRevision({
              topicId: item.syllabusItem.topicId,
              subtopicId: item.syllabusItem.subtopicId,
            })
          }
        } else if (item.itemType === 'exam_schedule' && item.examItem) {
          const nextDone = !item.done
          setLocallyCompletedIds((prev) => {
            const next = new Set(prev)
            if (nextDone) {
              next.add(item.id)
            } else {
              next.delete(item.id)
            }
            return next
          })
          await setTestCompleted({
            id: item.examItem.testId,
            completed: nextDone,
          })
        } else if (item.itemType === 'exam_revision' && item.ptsItem) {
          const rawId = item.ptsItem.topicId
          if (!item.done) {
            setLocallyCompletedIds((prev) => new Set(prev).add(rawId))
            await completePtsRevision(rawId)
          } else {
            setLocallyCompletedIds((prev) => {
              const next = new Set(prev)
              next.delete(rawId)
              return next
            })
            await undoPtsRevision(rawId)
          }
        }
      } catch (err) {
        if (item.itemType === 'syllabus_revision') {
          const rawId = item.id.replace('syl-', '')
          setLocallyCompletedIds((prev) => {
            const next = new Set(prev)
            if (item.done) {
              next.add(rawId)
            } else {
              next.delete(rawId)
            }
            return next
          })
        } else if (item.itemType === 'exam_schedule' && item.examItem) {
          setLocallyCompletedIds((prev) => {
            const next = new Set(prev)
            if (item.done) {
              next.add(item.id)
            } else {
              next.delete(item.id)
            }
            return next
          })
        } else if (item.itemType === 'exam_revision' && item.ptsItem) {
          const rawId = item.ptsItem.topicId
          setLocallyCompletedIds((prev) => {
            const next = new Set(prev)
            if (item.done) {
              next.add(rawId)
            } else {
              next.delete(rawId)
            }
            return next
          })
        }
        showError(err, 'update revision')
        throw err
      } finally {
        setActiveItemId(null)
      }
    },
    [toggleDoneMutation, completeSyllabusRevision, undoSyllabusRevision, completePtsRevision, undoPtsRevision, setTestCompleted]
  )

  return {
    ...query,
    todos: query.data || [],
    todayItems,
    toggleItem,
    activeItemId,
    isOperating: Boolean(activeItemId) || toggleDoneMutation.isPending,
    toggleDone: toggleDoneMutation.mutateAsync,
    isToggling: toggleDoneMutation.isPending,
    deleteTodo: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  }
}
