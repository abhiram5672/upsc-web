'use client'

import { useState, useMemo, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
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
} from '@/hooks/use-pts-data'
import {
  ptsSetTopicDoneRpc,
  ptsCompleteRevisionRpc,
  ptsUndoRevisionRpc,
} from '@/lib/rpc/pts'
import { type PtsRevisionItem, type PtsCard, isExamRevisionPaused } from '@/lib/pts'
import type { TopicItem as SyllabusTopicItem } from '@/hooks/use-syllabus'
import type { RevisionBuckets, RevisionItem } from '@/lib/revisions'
import {
  getUtcTodayString,
  toUtcDatePart,
} from '@/components/features/revise/revision-action-button'

export type RevisionsDataCache = {
  buckets: RevisionBuckets
  allCompletedCount: number
  gapsCount: number
}

export type TodoItemType = 'manual' | 'syllabus_revision' | 'exam_revision'

export const EXAM_TODO_QUERY_KEYS = [
  ['todos'],
  ['pts_cards'],
  ['pts_dashboard'],
  ['pts_revisions_due'],
  ['revisions_data'],
  ['dashboard'],
  ['syllabus'],
  ['classes'],
] as const

/**
 * Invalidates every query key associated with To-do exam actions
 * with refetchType: 'all' so that active and inactive screens update immediately.
 */
export async function invalidateExamTodoQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all(
    EXAM_TODO_QUERY_KEYS.map((key) =>
      queryClient.invalidateQueries({ queryKey: key, refetchType: 'all' })
    )
  )
}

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
    isStudied?: boolean
    revisionLog?: string[]
  }
}

function extractSyllabusRevisionsDueToday(
  revisionsData: { buckets: RevisionBuckets; gapsCount?: number } | undefined,
  cachedSyllabus: SyllabusTopicItem[] | undefined,
  todos: TodoItem[] | undefined,
  isToday: (dateStr: string | null | undefined) => boolean,
  isDueTodayOrEarlier: (dateStr: string | null | undefined) => boolean,
  isLoggedToday: (log: string[] | undefined) => boolean,
  locallyCompletedIds: Set<string>,
  locallyUncompletedIds: Set<string>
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
      const isDone =
        (isLoggedToday(revLog) || locallyCompletedIds.has(rawId)) &&
        !locallyUncompletedIds.has(rawId)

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
          const isDone =
            (isLoggedToday(revLog) || locallyCompletedIds.has(rawId)) &&
            !locallyUncompletedIds.has(rawId)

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
        const isDone =
          (isLoggedToday(revLog) || locallyCompletedIds.has(rawId)) &&
          !locallyUncompletedIds.has(rawId)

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
  locallyCompletedIds: Set<string>,
  locallyUncompletedIds: Set<string>
): UnifiedTodoItem[] {
  const items: UnifiedTodoItem[] = []
  const seenIds = new Set<string>()
  const todayStr = getKolkataTodayString()

  // 1. From ptsRevisions list
  if (Array.isArray(ptsRevisions)) {
    for (const item of ptsRevisions) {
      if (seenIds.has(item.topicId)) continue

      const matchingCard = Array.isArray(cachedPtsCards)
        ? cachedPtsCards.find((c) => c.id === item.testId)
        : undefined
      if (matchingCard && isExamRevisionPaused(matchingCard, todayStr)) continue
      if (isExamRevisionPaused({ completed: false, testDate: item.testDate }, todayStr)) continue

      const revLog = item.revisionLog || []
      const isDue = isToday(item.nextDue) || item.bucket === 'today'
      const isDone =
        (isLoggedToday(revLog) || locallyCompletedIds.has(item.topicId)) &&
        !locallyUncompletedIds.has(item.topicId)

      if (isDue || isDone) {
        seenIds.add(item.topicId)
        const examName = item.testNo && item.testTitle
          ? `${item.testNo} · ${item.testTitle}`
          : item.testTitle || item.testNo || 'PTS'
        items.push({
          id: `pts-${item.topicId}`,
          itemType: 'exam_revision',
          title: item.topicLabel,
          subtitle: examName,
          badge: item.testNo || 'PTS',
          dueDate: item.nextDue || getKolkataTodayString(),
          done: isDone,
          doneOn: isDone ? revLog[revLog.length - 1] || getKolkataTodayString() : null,
          ptsItem: {
            topicId: item.topicId,
            testId: item.testId,
            isStudied: true,
            revisionLog: revLog,
          },
        })
      }
    }
  }

  // 2. From cached PTS cards
  if (Array.isArray(cachedPtsCards)) {
    for (const card of cachedPtsCards) {
      if (isExamRevisionPaused(card, todayStr)) continue
      const topics = card.topics || []
      for (const tp of topics) {
        if (!tp.done) continue
        if (seenIds.has(tp.id)) continue

        const revLog = tp.revisionLog || []
        const isDue = isToday(tp.nextDue) || tp.isDueToday
        const isDone =
          (isLoggedToday(revLog) || locallyCompletedIds.has(tp.id)) &&
          !locallyUncompletedIds.has(tp.id)

        if (isDue || isDone) {
          seenIds.add(tp.id)
          const examName = card.testNo && card.title
            ? `${card.testNo} · ${card.title}`
            : card.title || card.testNo || 'PTS'
          items.push({
            id: `pts-${tp.id}`,
            itemType: 'exam_revision',
            title: tp.label,
            subtitle: examName,
            badge: card.testNo || 'PTS',
            dueDate: tp.nextDue || getKolkataTodayString(),
            done: isDone,
            doneOn: isDone ? revLog[revLog.length - 1] || getKolkataTodayString() : null,
            ptsItem: {
              topicId: tp.id,
              testId: card.id,
              isStudied: true,
              revisionLog: revLog,
            },
          })
        }
      }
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

  const [activeItemId, setActiveItemId] = useState<string | null>(null)
  const [locallyCompletedIds, setLocallyCompletedIds] = useState<Set<string>>(new Set())
  const [locallyUncompletedIds, setLocallyUncompletedIds] = useState<Set<string>>(new Set())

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
      const todayKolkata = getKolkataTodayString()
      return part === todayKolkata || part === todayStr || part === utcTodayStr
    },
    [todayStr, utcTodayStr]
  )

  const isDueTodayOrEarlier = useCallback(
    (dateStr: string | null | undefined): boolean => {
      const part = toUtcDatePart(dateStr)
      if (!part) return false
      const today = getKolkataTodayString()
      return part <= today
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
    onMutate: async ({ id, done, topicId, subtopicId }) => {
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

      if (!done && (topicId || subtopicId)) {
        const targetId = subtopicId || topicId
        queryClient.setQueryData<RevisionsDataCache>(['revisions_data'], (old) => {
          if (!old?.buckets) return old
          const matches = (r: RevisionItem) =>
            r.id === targetId || r.topicId === targetId || r.subtopicId === targetId
          return {
            ...old,
            buckets: {
              dueToday: old.buckets.dueToday.filter((r) => !matches(r)),
              overdue: old.buckets.overdue.filter((r) => !matches(r)),
              upcoming: old.buckets.upcoming.filter((r) => !matches(r)),
            },
          }
        })
      }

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
    onSettled: async () => {
      try {
        await invalidateExamTodoQueries(queryClient)
        await queryClient.invalidateQueries({ queryKey: ['syllabus'], refetchType: 'all' })
        await queryClient.invalidateQueries({ queryKey: ['todos-topic-options'], refetchType: 'all' })
      } catch (err) {
        showError(err, 'refresh data')
      }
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
    onSettled: async () => {
      try {
        await invalidateExamTodoQueries(queryClient)
      } catch (err) {
        showError(err, 'refresh data')
      }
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
      locallyCompletedIds,
      locallyUncompletedIds
    )
    const ptsList = extractPtsRevisionsDueToday(
      ptsRevisions,
      cachedPtsCards,
      isToday,
      isLoggedToday,
      locallyCompletedIds,
      locallyUncompletedIds
    )

    // Map of existing pts topics in ptsList for merging
    const ptsTopicMap = new Map<string, UnifiedTodoItem>()
    for (const item of ptsList) {
      if (item.ptsItem?.topicId) {
        ptsTopicMap.set(item.ptsItem.topicId, item)
      }
    }

    const manualList: UnifiedTodoItem[] = []
    const seenPtsTopicIds = new Set<string>()

    for (const t of (query.data || [])) {
      if (!isToday(t.due_date)) continue

      if (t.pts_topic_id) {
        if (seenPtsTopicIds.has(t.pts_topic_id)) {
          continue
        }
        seenPtsTopicIds.add(t.pts_topic_id)

        const existing = ptsTopicMap.get(t.pts_topic_id)
        if (existing) {
          existing.manualTodo = t
          if (t.done && !locallyUncompletedIds.has(t.pts_topic_id)) {
            existing.done = true
            existing.doneOn = t.done_on || existing.doneOn
          } else if (locallyUncompletedIds.has(t.pts_topic_id)) {
            existing.done = false
          }
          if (
            t.pts_topic?.revision_log &&
            (!existing.ptsItem?.revisionLog || existing.ptsItem.revisionLog.length === 0)
          ) {
            existing.ptsItem = {
              ...existing.ptsItem!,
              revisionLog: t.pts_topic.revision_log,
            }
          }
        } else {
          let label = t.pts_topic?.label
          let testNo = t.pts_topic?.test?.test_no
          let testTitle = t.pts_topic?.test?.title
          let testId = t.pts_topic?.test_id
          let isStudied = Boolean(t.pts_topic?.done || t.pts_topic?.done_on)
          let revisionLog: string[] = t.pts_topic?.revision_log || []

          if (Array.isArray(cachedPtsCards)) {
            for (const card of cachedPtsCards) {
              const found = (card.topics || []).find((x) => x.id === t.pts_topic_id)
              if (found) {
                label = label || found.label
                testNo = testNo || card.testNo
                testTitle = testTitle || card.title
                testId = testId || card.id
                if (found.done) isStudied = true
                if (Array.isArray(found.revisionLog)) {
                  revisionLog = found.revisionLog
                }
                break
              }
            }
          }

          const examName = testNo && testTitle
            ? `${testNo} · ${testTitle}`
            : testTitle || testNo || 'Exam'

          const isDone =
            (Boolean(t.done) || locallyCompletedIds.has(t.pts_topic_id)) &&
            !locallyUncompletedIds.has(t.pts_topic_id)

          const unifiedExamTodo: UnifiedTodoItem = {
            id: `pts-${t.pts_topic_id}`,
            itemType: 'exam_revision',
            title: label || 'Exam Topic',
            subtitle: examName,
            badge: testNo || 'PTS',
            dueDate: t.due_date,
            done: isDone,
            doneOn: t.done_on,
            manualTodo: t,
            ptsItem: {
              topicId: t.pts_topic_id,
              testId,
              isStudied,
              revisionLog,
            },
          }
          ptsTopicMap.set(t.pts_topic_id, unifiedExamTodo)
          ptsList.push(unifiedExamTodo)
        }
      } else {
        manualList.push({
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

    const combined = [...syllabusList, ...ptsList, ...manualList]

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
    query.data,
    isToday,
    isDueTodayOrEarlier,
    isLoggedToday,
    locallyCompletedIds,
    locallyUncompletedIds,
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
            setLocallyUncompletedIds((prev) => {
              const next = new Set(prev)
              next.delete(rawId)
              return next
            })
            if (item.manualTodo) {
              queryClient.setQueryData<TodoItem[]>(['todos'], (old = []) =>
                old.map((t) => (t.id === item.manualTodo!.id ? { ...t, done: true, done_on: getKolkataTodayString() } : t))
              )
              const supabase = createClient()
              await setTodoDone(item.manualTodo.id, true, supabase)
            }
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
            setLocallyUncompletedIds((prev) => new Set(prev).add(rawId))

            // Optimistically update ['revisions_data'] so the Revise card disappears immediately
            queryClient.setQueryData<RevisionsDataCache>(['revisions_data'], (old) => {
              if (!old?.buckets) return old
              const matches = (r: RevisionItem) =>
                r.id === rawId || r.topicId === rawId || r.subtopicId === rawId
              return {
                ...old,
                buckets: {
                  dueToday: old.buckets.dueToday.filter((r) => !matches(r)),
                  overdue: old.buckets.overdue.filter((r) => !matches(r)),
                  upcoming: old.buckets.upcoming.filter((r) => !matches(r)),
                },
              }
            })

            if (item.manualTodo) {
              queryClient.setQueryData<TodoItem[]>(['todos'], (old = []) =>
                old.map((t) => (t.id === item.manualTodo!.id ? { ...t, done: false, done_on: null } : t))
              )
              const supabase = createClient()
              await setTodoDone(item.manualTodo.id, false, supabase)
            }

            await undoSyllabusRevision({
              topicId: item.syllabusItem.topicId,
              subtopicId: item.syllabusItem.subtopicId,
            })
          }
        } else if (item.itemType === 'exam_revision' && item.ptsItem) {
          const topicId = item.ptsItem.topicId
          const supabase = createClient()

          // Read the topic's actual revision_log from the row
          let topicRevisionLog =
            item.ptsItem.revisionLog ||
            item.manualTodo?.pts_topic?.revision_log ||
            []

          let isStudied = Boolean(item.ptsItem.isStudied)
          const cachedCards = queryClient.getQueryData<PtsCard[]>(['pts_cards'])
          if (Array.isArray(cachedCards)) {
            for (const card of cachedCards) {
              const tp = (card.topics || []).find((x) => x.id === topicId)
              if (tp) {
                if (tp.done) isStudied = true
                if (Array.isArray(tp.revisionLog)) {
                  topicRevisionLog = tp.revisionLog
                }
                break
              }
            }
          }

          const matchingCard = Array.isArray(cachedCards)
            ? cachedCards.find(
                (c) =>
                  c.id === item.ptsItem?.testId ||
                  (c.topics || []).some((x) => x.id === topicId)
              )
            : undefined

          if (!item.done && matchingCard && isExamRevisionPaused(matchingCard, getKolkataTodayString())) {
            throw new Error('This exam is over, so this revision is paused.')
          }

          if (!item.done) {
            setLocallyCompletedIds((prev) => new Set(prev).add(topicId))
            setLocallyUncompletedIds((prev) => {
              const next = new Set(prev)
              next.delete(topicId)
              return next
            })

            if (!isStudied) {
              const { error: e1 } = await ptsSetTopicDoneRpc(supabase, {
                p_id: topicId,
                p_done: true,
              })
              if (e1) throw e1
            } else {
              const { error: e2 } = await ptsCompleteRevisionRpc(supabase, {
                p_topic_id: topicId,
              })
              if (e2) throw e2
            }

            if (item.manualTodo) {
              queryClient.setQueryData<TodoItem[]>(['todos'], (old = []) =>
                old.map((t) => (t.id === item.manualTodo!.id ? { ...t, done: true, done_on: getKolkataTodayString() } : t))
              )
            }
            if (item.manualTodo) {
              await setTodoDone(item.manualTodo.id, true, supabase)
            }
          } else {
            setLocallyCompletedIds((prev) => {
              const next = new Set(prev)
              next.delete(topicId)
              return next
            })
            setLocallyUncompletedIds((prev) => new Set(prev).add(topicId))

            // Optimistically update ['pts_revisions_due'] and ['pts_cards'] so Revise card disappears immediately
            queryClient.setQueryData<PtsRevisionItem[]>(['pts_revisions_due'], (old = []) =>
              old.filter((it) => it.topicId !== topicId)
            )
            queryClient.setQueryData<PtsCard[]>(['pts_cards'], (old = []) =>
              old.map((card) => ({
                ...card,
                topics: card.topics.map((tp) =>
                  tp.id === topicId ? { ...tp, done: false, nextDue: null, revisionLog: [] } : tp
                ),
              }))
            )

            if (item.manualTodo) {
              queryClient.setQueryData<TodoItem[]>(['todos'], (old = []) =>
                old.map((t) => (t.id === item.manualTodo!.id ? { ...t, done: false, done_on: null } : t))
              )
            }
            if (item.manualTodo) {
              await setTodoDone(item.manualTodo.id, false, supabase)
            }

            const hasRevisions =
              Array.isArray(topicRevisionLog) && topicRevisionLog.length > 0

            if (hasRevisions) {
              const { error: e3 } = await ptsUndoRevisionRpc(supabase, {
                p_topic_id: topicId,
              })
              if (e3) throw e3
            } else {
              const { error: e4 } = await ptsSetTopicDoneRpc(supabase, {
                p_id: topicId,
                p_done: false,
              })
              if (e4) throw e4
            }
          }

          try {
            await invalidateExamTodoQueries(queryClient)
            // Once saved data arrives from server, clear optimistic overrides for this topic
            setLocallyCompletedIds((prev) => {
              const next = new Set(prev)
              next.delete(topicId)
              return next
            })
            setLocallyUncompletedIds((prev) => {
              const next = new Set(prev)
              next.delete(topicId)
              return next
            })
          } catch (refetchErr) {
            showError(refetchErr, 'refresh exam data')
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
          setLocallyUncompletedIds((prev) => {
            const next = new Set(prev)
            if (item.done) {
              next.delete(rawId)
            } else {
              next.add(rawId)
            }
            return next
          })
        } else if (item.itemType === 'exam_revision' && item.ptsItem) {
          setLocallyCompletedIds((prev) => {
            const next = new Set(prev)
            if (item.done) {
              next.add(item.ptsItem!.topicId)
            } else {
              next.delete(item.ptsItem!.topicId)
            }
            return next
          })
          setLocallyUncompletedIds((prev) => {
            const next = new Set(prev)
            if (item.done) {
              next.delete(item.ptsItem!.topicId)
            } else {
              next.add(item.ptsItem!.topicId)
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
    [toggleDoneMutation, completeSyllabusRevision, undoSyllabusRevision, queryClient]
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
