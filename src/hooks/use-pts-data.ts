'use client'

import { useQuery, useMutation, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import {
  ptsCardsRpc,
  ptsDashboardRpc,
  ptsRevisionsDueRpc,
  ptsUpsertTestRpc,
  ptsDeleteTestRpc,
  ptsSetTestCompletedRpc,
  ptsAddTopicRpc,
  ptsEditTopicRpc,
  ptsDeleteTopicRpc,
  ptsSetTopicDoneRpc,
  ptsCompleteRevisionRpc,
  ptsUndoRevisionRpc,
} from '@/lib/rpc/pts'
import {
  type PtsCard,
  type PtsCardState,
  type PtsTopic,
  type PtsRevisionItem,
  type PtsDashboardSummary,
  DEFAULT_PTS_DASHBOARD,
  DEFAULT_PTS_REVISION_GAPS,
  calculateRevisionNextDue,
  calculateTopicFields,
  generateNextTestNo,
  computePtsDashboardSummary,
  computePtsRevisionsDueList,
  formatDueShort,
} from '@/lib/pts'
import { importPtsSchedule } from '@/lib/pts/import-exams'
import type { PtsUploadItem } from '@/lib/pts/upload-schema'

const LOCAL_STORAGE_KEY = 'upsc_pts_cards_v1'
const SEEDED_KEY = 'upsc_pts_seeded_v1'

const INITIAL_DEMO_PTS_CARDS: PtsCard[] = [
  {
    id: 'pts-01',
    testNo: 'PTS 01',
    title: 'Polity & Constitution: Preamble, FR, DPSP & Parliament',
    type: 'PTS test',
    testDate: '2026-11-04',
    startTime: '2026-11-04T09:30:00Z',
    endTime: '2026-11-04T11:30:00Z',
    covers: [],
    notes: 'Focus on recent Supreme Court verdicts and emergency provisions.',
    score: null,
    completed: false,
    cardState: 'upcoming',
    topicsTotal: 4,
    topicsDone: 2,
    progress: 0.5,
    topics: [
      {
        id: 'tp-1',
        label: 'Historical Underpinnings & Preamble',
        done: true,
        doneOn: '2026-10-30',
        revisionLog: ['2026-10-31'],
        revisionStage: 1,
        totalRevisions: 4,
        nextDue: '2026-11-02',
        statusText: 'Rev 2 of 4, due 02 Nov',
        isOverdue: false,
        isDueToday: false,
      },
      {
        id: 'tp-2',
        label: 'Fundamental Rights (Art 14 - 32)',
        done: true,
        doneOn: '2026-10-28',
        revisionLog: [],
        revisionStage: 0,
        totalRevisions: 4,
        nextDue: '2026-10-29',
        statusText: 'Rev 1 of 4, due 29 Oct',
        isOverdue: true,
        isDueToday: false,
      },
      {
        id: 'tp-3',
        label: 'Directive Principles & Fundamental Duties',
        done: false,
        doneOn: null,
        revisionLog: [],
        revisionStage: 0,
        totalRevisions: 4,
        nextDue: null,
        statusText: 'Not studied',
        isOverdue: false,
        isDueToday: false,
      },
      {
        id: 'tp-4',
        label: 'Parliament & State Legislatures',
        done: false,
        doneOn: null,
        revisionLog: [],
        revisionStage: 0,
        totalRevisions: 4,
        nextDue: null,
        statusText: 'Not studied',
        isOverdue: false,
        isDueToday: false,
      },
    ],
  },
  {
    id: 'pts-02',
    testNo: 'PTS 02',
    title: 'Modern Indian History & National Movement (1857-1947)',
    type: 'PTS test',
    testDate: '2026-11-12',
    startTime: '2026-11-12T14:00:00Z',
    endTime: '2026-11-12T16:00:00Z',
    covers: [],
    notes: 'Cover socio-religious movements, tribal uprisings, and INC sessions.',
    score: null,
    completed: false,
    cardState: 'pending',
    topicsTotal: 3,
    topicsDone: 1,
    progress: 0.33,
    topics: [
      {
        id: 'tp-5',
        label: 'Revolt of 1857 and Tribal/Peasant Movements',
        done: true,
        doneOn: '2026-11-01',
        revisionLog: [],
        revisionStage: 0,
        totalRevisions: 4,
        nextDue: '2026-11-02',
        statusText: 'Rev 1 of 4, due 02 Nov',
        isOverdue: false,
        isDueToday: false,
      },
      {
        id: 'tp-6',
        label: 'Early Congress & Partition of Bengal (1905)',
        done: false,
        doneOn: null,
        revisionLog: [],
        revisionStage: 0,
        totalRevisions: 4,
        nextDue: null,
        statusText: 'Not studied',
        isOverdue: false,
        isDueToday: false,
      },
      {
        id: 'tp-7',
        label: 'Gandhian Era & Mass Movements',
        done: false,
        doneOn: null,
        revisionLog: [],
        revisionStage: 0,
        totalRevisions: 4,
        nextDue: null,
        statusText: 'Not studied',
        isOverdue: false,
        isDueToday: false,
      },
    ],
  },
  {
    id: 'pts-03',
    testNo: 'ART 01',
    title: 'Revision Test 01 (Polity & History)',
    type: 'Revision (ART)',
    testDate: '2026-11-20',
    startTime: null,
    endTime: null,
    covers: ['PTS 01', 'PTS 02'],
    notes: 'Comprehensive revision of first two sectional tests.',
    score: null,
    completed: false,
    cardState: 'pending',
    topicsTotal: 0,
    topicsDone: 0,
    progress: 0,
    topics: [],
  },
  {
    id: 'pts-04',
    testNo: 'PTS 00',
    title: 'Diagnostic Baseline Prelims Assessment',
    type: 'PTS test',
    testDate: '2026-10-15',
    startTime: '2026-10-15T09:30:00Z',
    endTime: '2026-10-15T11:30:00Z',
    covers: [],
    notes: 'Initial benchmark test to measure readiness.',
    score: 112.5,
    completed: true,
    cardState: 'completed',
    topicsTotal: 2,
    topicsDone: 2,
    progress: 1.0,
    topics: [
      {
        id: 'tp-8',
        label: 'General Science & Environment Basics',
        done: true,
        doneOn: '2026-10-14',
        revisionLog: ['2026-10-15', '2026-10-17', '2026-10-21', '2026-10-28'],
        revisionStage: 4,
        totalRevisions: 4,
        nextDue: null,
        statusText: 'Paused, exam completed',
        isOverdue: false,
        isDueToday: false,
      },
      {
        id: 'tp-9',
        label: 'Indian Geography Mapping & Resources',
        done: true,
        doneOn: '2026-10-14',
        revisionLog: ['2026-10-15'],
        revisionStage: 1,
        totalRevisions: 4,
        nextDue: null,
        statusText: 'Paused, exam completed',
        isOverdue: false,
        isDueToday: false,
      },
    ],
  },
]

function getStoredLocalCards(): PtsCard[] {
  if (typeof window === 'undefined') return INITIAL_DEMO_PTS_CARDS
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY)
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed as PtsCard[]
      }
    }

    // Only create defaults once if never opened/seeded before
    const isSeeded = localStorage.getItem(SEEDED_KEY)
    if (!isSeeded) {
      localStorage.setItem(SEEDED_KEY, 'true')
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(INITIAL_DEMO_PTS_CARDS))
      return INITIAL_DEMO_PTS_CARDS
    }
  } catch {
    // ignore json error
  }
  return []
}

function saveStoredLocalCards(cards: PtsCard[]): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(cards))
  } catch {
    // ignore quota/storage error
  }
}

/**
 * Recomputes dynamic card attributes (states, counts, progress) for a list of cards
 */
function refreshCardStates(cards: PtsCard[]): PtsCard[] {
  const today = getKolkataTodayString()

  // Find the single earliest uncompleted test on or after today
  let upcomingId: string | null = null
  const candidates = cards
    .filter((c) => !c.completed && c.testDate && c.testDate >= today)
    .sort((a, b) => (a.testDate! > b.testDate! ? 1 : a.testDate! < b.testDate! ? -1 : 0))

  if (candidates.length > 0) {
    upcomingId = candidates[0].id
  }

  return cards.map((c) => {
    const isCompleted = Boolean(c.completed)
    const cardState = isCompleted
      ? 'completed'
      : c.id === upcomingId
      ? 'upcoming'
      : 'pending'

    let doneCount = 0
    const refreshedTopics = (c.topics || []).map((tp) => {
      const refreshed = calculateTopicFields(tp, isCompleted, today, DEFAULT_PTS_REVISION_GAPS)
      if (refreshed.done) doneCount++
      return refreshed
    })

    const total = refreshedTopics.length
    const progress = total > 0 ? Number((doneCount / total).toFixed(2)) : 0

    return {
      ...c,
      completed: isCompleted,
      cardState,
      topicsTotal: total,
      topicsDone: doneCount,
      progress,
      topics: refreshedTopics,
    }
  })
}

/**
 * Maps raw RPC returned JSON (in snake_case) to standard camelCase PtsCard[]
 */
function mapRawRpcCards(rawCards: Record<string, unknown>[]): PtsCard[] {
  const today = getKolkataTodayString()

  return rawCards.map((t) => {
    const rawTopics = (t.topics || []) as Record<string, unknown>[]
    let doneCount = 0

    const topics: PtsTopic[] = rawTopics.map((tp) => {
      const isDone = Boolean(tp.done)
      if (isDone) doneCount++
      const log = Array.isArray(tp.revision_log) ? tp.revision_log.map(String) : []
      const stage = Number(tp.revision_stage ?? log.length)
      const nextDueStr = tp.next_due ? String(tp.next_due) : null

      return {
        id: String(tp.id),
        label: String(tp.label || ''),
        done: isDone,
        doneOn: tp.done_on ? String(tp.done_on) : null,
        revisionLog: log,
        revisionStage: stage,
        totalRevisions: Number(tp.total_revisions ?? 4),
        nextDue: nextDueStr,
        statusText: String(tp.status_text || 'Not studied'),
        isOverdue: Boolean(tp.is_overdue),
        isDueToday: Boolean(tp.is_due_today),
      }
    })

    const total = topics.length
    const isCompleted = Boolean(t.completed)
    const rawState = String(t.card_state || '')
    const cardState: PtsCardState =
      rawState === 'upcoming' || rawState === 'completed' || rawState === 'pending'
        ? rawState
        : isCompleted
        ? 'completed'
        : 'pending'

    return {
      id: String(t.id),
      testNo: String(t.test_no || ''),
      title: String(t.title || ''),
      type: String(t.type || 'PTS test'),
      testDate: t.test_date ? String(t.test_date) : null,
      startTime: t.start_time ? String(t.start_time) : null,
      endTime: t.end_time ? String(t.end_time) : null,
      covers: Array.isArray(t.covers) ? t.covers.map(String) : [],
      notes: String(t.notes || ''),
      score: t.score != null ? Number(t.score) : null,
      completed: isCompleted,
      cardState,
      topicsTotal: Number(t.topics_total ?? total),
      topicsDone: Number(t.topics_done ?? doneCount),
      progress: Number(t.progress ?? (total > 0 ? doneCount / total : 0)),
      topics,
    }
  })
}

export function usePtsCards(): UseQueryResult<PtsCard[], Error> {
  const supabase = createClient()

  return useQuery<PtsCard[], Error>({
    queryKey: ['pts_cards'],
    queryFn: async (): Promise<PtsCard[]> => {
      const localCards = refreshCardStates(getStoredLocalCards())

      // Check if user is signed in
      let userId: string | null = null
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        userId = user?.id || null
      } catch {
        // network or auth error
      }

      if (!userId) {
        return localCards
      }

      // 1. Try Postgres RPC
      try {
        const { data, error } = await ptsCardsRpc(supabase)
        if (!error && Array.isArray(data)) {
          const mapped = mapRawRpcCards(data as Record<string, unknown>[])
          saveStoredLocalCards(mapped)
          return mapped
        }
      } catch {
        // Fallback
      }

      // 2. Direct table query fallback
      try {
        const { data: tests, error } = await supabase
          .from('pts_tests')
          .select('*, pts_topics(*)')
          .eq('user_id', userId)
          .order('completed', { ascending: true })
          .order('test_date', { ascending: true })

        if (!error && Array.isArray(tests)) {
          if (tests.length === 0) {
            saveStoredLocalCards([])
            return []
          }
          const today = getKolkataTodayString()
          let upcomingId: string | null = null
          for (const t of tests) {
            if (!t.completed && t.test_date && t.test_date >= today) {
              upcomingId = t.id
              break
            }
          }

          const mapped: PtsCard[] = tests.map((t: Record<string, unknown>) => {
            const rawTopics = (t.pts_topics || []) as Record<string, unknown>[]
            let doneCount = 0
            const topics: PtsTopic[] = rawTopics.map((tp) => {
              const isDone = Boolean(tp.done)
              if (isDone) doneCount++
              const log = Array.isArray(tp.revision_log) ? tp.revision_log.map(String) : []

              return calculateTopicFields(
                {
                  id: String(tp.id),
                  label: String(tp.label || ''),
                  done: isDone,
                  doneOn: tp.done_on ? String(tp.done_on) : null,
                  revisionLog: log,
                },
                Boolean(t.completed),
                today
              )
            })

            const total = topics.length
            const isCompleted = Boolean(t.completed)
            const cardState: PtsCardState = isCompleted
              ? 'completed'
              : t.id === upcomingId
              ? 'upcoming'
              : 'pending'

            return {
              id: String(t.id),
              testNo: String(t.test_no || ''),
              title: String(t.title || ''),
              type: String(t.type || 'PTS test'),
              testDate: t.test_date ? String(t.test_date) : null,
              startTime: t.start_time ? String(t.start_time) : null,
              endTime: t.end_time ? String(t.end_time) : null,
              covers: Array.isArray(t.covers) ? t.covers.map(String) : [],
              notes: String(t.notes || ''),
              score: t.score != null ? Number(t.score) : null,
              completed: isCompleted,
              cardState,
              topicsTotal: total,
              topicsDone: doneCount,
              progress: total > 0 ? Number((doneCount / total).toFixed(2)) : 0,
              topics,
            }
          })

          saveStoredLocalCards(mapped)
          return mapped
        }
      } catch {
        // Fallback to local
      }

      return localCards
    },
  })
}

export function usePtsDashboard() {
  const supabase = createClient()
  const { data: cards = [] } = usePtsCards()
  const today = getKolkataTodayString()

  return useQuery<PtsDashboardSummary, Error>({
    queryKey: ['pts_dashboard'],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const fallbackSummary = computePtsDashboardSummary(cards, today)

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) return fallbackSummary

        const { data, error } = await ptsDashboardRpc(supabase)
        if (!error && data && typeof data === 'object') {
          const d = data as Record<string, unknown>
          return {
            nextTestId: d.next_test_id ? String(d.next_test_id) : fallbackSummary.nextTestId,
            nextTestNo: d.next_test_no ? String(d.next_test_no) : fallbackSummary.nextTestNo,
            nextTestTitle: d.next_test_title ? String(d.next_test_title) : fallbackSummary.nextTestTitle,
            nextTestDate: d.next_test_date ? String(d.next_test_date) : fallbackSummary.nextTestDate,
            daysToNextTest:
              d.days_to_next_test != null ? Number(d.days_to_next_test) : fallbackSummary.daysToNextTest,
            overdueCount: Number(d.overdue_count ?? fallbackSummary.overdueCount),
            dueTodayCount: Number(d.due_today_count ?? fallbackSummary.dueTodayCount),
            due7DaysCount: Number(d.due_7_days_count ?? fallbackSummary.due7DaysCount),
            totalTests: Number(d.total_tests ?? fallbackSummary.totalTests),
            completedTests: Number(d.completed_tests ?? fallbackSummary.completedTests),
          }
        }
      } catch {
        // Fallback
      }

      return fallbackSummary
    },
  })
}

export function usePtsRevisionsDue() {
  const supabase = createClient()
  const { data: cards = [] } = usePtsCards()
  const today = getKolkataTodayString()

  return useQuery<PtsRevisionItem[], Error>({
    queryKey: ['pts_revisions_due'],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const fallbackList = computePtsRevisionsDueList(cards, today)

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) return fallbackList

        const { data, error } = await ptsRevisionsDueRpc(supabase)
        if (!error && Array.isArray(data) && data.length > 0) {
          return data.map((item: Record<string, unknown>) => {
            const matchingTopic = cards
              .flatMap((c) => c.topics)
              .find((tp) => tp.id === String(item.topic_id))

            return {
              topicId: String(item.topic_id),
              topicLabel: String(item.topic_label),
              testId: String(item.test_id),
              testNo: String(item.test_no),
              testTitle: String(item.test_title),
              testType: String(item.test_type),
              doneOn: item.done_on ? String(item.done_on) : null,
              revisionStage: Number(item.revision_stage ?? 1),
              totalRevisions: Number(item.total_revisions ?? 4),
              nextDue: item.next_due ? String(item.next_due) : null,
              bucket: String(item.bucket) as 'overdue' | 'today' | 'next_7_days',
              daysDiff: Number(item.days_diff ?? 0),
              revisionLog: matchingTopic
                ? matchingTopic.revisionLog
                : Array.isArray(item.revision_log)
                ? (item.revision_log as string[]).map(String)
                : [],
            }
          })
        }
      } catch {
        // Fallback
      }

      return fallbackList
    },
  })
}

export function usePtsMutations() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const today = getKolkataTodayString()

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['pts_cards'] })
    queryClient.invalidateQueries({ queryKey: ['pts_dashboard'] })
    queryClient.invalidateQueries({ queryKey: ['pts_revisions_due'] })
    queryClient.invalidateQueries({ queryKey: ['todos'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    queryClient.invalidateQueries({ queryKey: ['revisions_data'] })
  }

  // 1. Upsert test
  const upsertTestMutation = useMutation({
    mutationFn: async (vars: {
      id?: string
      title: string
      type: string
      testDate?: string | null
      startTime?: string | null
      endTime?: string | null
      covers?: string[]
      notes?: string
      score?: number | null
    }) => {
      const trimmedTitle = vars.title.trim()
      if (!trimmedTitle) {
        throw new Error('Please enter an exam title.')
      }

      // Check current stored cards
      const currentCards = getStoredLocalCards()
      const isExisting = Boolean(vars.id && currentCards.some((c) => c.id === vars.id))

      // Attempt Supabase sync if possible
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (user) {
          const isRealUuid =
            vars.id &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
              vars.id
            )

          const params: Record<string, unknown> = {
            p_title: trimmedTitle,
            p_type: vars.type,
            p_covers: vars.covers ?? [],
            p_notes: vars.notes ?? '',
          }
          if (isRealUuid) params.p_id = vars.id
          if (vars.testDate) params.p_date = vars.testDate
          if (vars.startTime) params.p_start = vars.startTime
          if (vars.endTime) params.p_end = vars.endTime
          if (vars.score != null) params.p_score = vars.score

          const { error: rpcError } = await ptsUpsertTestRpc(supabase, params)

          if (rpcError) {
            // Direct table fallback
            if (isRealUuid) {
              await supabase
                .from('pts_tests')
                .update({
                  title: trimmedTitle,
                  type: vars.type,
                  test_date: vars.testDate,
                  start_time: vars.startTime,
                  end_time: vars.endTime,
                  covers: vars.covers ?? [],
                  notes: vars.notes ?? '',
                  score: vars.score,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', vars.id)
                .eq('user_id', user.id)
            } else {
              const testNo = generateNextTestNo(vars.type, currentCards)
              await supabase.from('pts_tests').insert({
                user_id: user.id,
                test_no: testNo,
                title: trimmedTitle,
                type: vars.type,
                test_date: vars.testDate,
                start_time: vars.startTime,
                end_time: vars.endTime,
                covers: vars.covers ?? [],
                notes: vars.notes ?? '',
                score: vars.score,
                completed: false,
              })
            }
          }
        }
      } catch {
        // Handled via local storage fallback
      }

      // Always commit to local state immediately for seamless UX
      let updatedCards: PtsCard[]

      if (isExisting && vars.id) {
        updatedCards = currentCards.map((c) => {
          if (c.id === vars.id) {
            return {
              ...c,
              title: trimmedTitle,
              type: vars.type,
              testDate: vars.testDate || null,
              startTime: vars.startTime || null,
              endTime: vars.endTime || null,
              covers: vars.covers ?? [],
              notes: vars.notes ?? '',
              score: vars.score ?? null,
            }
          }
          return c
        })
      } else {
        const testNo = generateNextTestNo(vars.type, currentCards)
        const newCard: PtsCard = {
          id: `pts-${Date.now()}`,
          testNo,
          title: trimmedTitle,
          type: vars.type,
          testDate: vars.testDate || null,
          startTime: vars.startTime || null,
          endTime: vars.endTime || null,
          covers: vars.covers ?? [],
          notes: vars.notes ?? '',
          score: vars.score ?? null,
          completed: false,
          cardState: 'pending',
          topicsTotal: 0,
          topicsDone: 0,
          progress: 0,
          topics: [],
        }
        updatedCards = [newCard, ...currentCards]
      }

      saveStoredLocalCards(refreshCardStates(updatedCards))
    },
    onSuccess: invalidate,
  })

  // 2. Delete test
  const deleteTestMutation = useMutation({
    mutationFn: async (id: string) => {
      const isRealUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)

      if (isRealUuid) {
        try {
          const { error } = await ptsDeleteTestRpc(supabase, { p_id: id })
          if (error) {
            await supabase.from('pts_tests').delete().eq('id', id)
          }
        } catch {
          // Fallback to local
        }
      }

      const currentCards = getStoredLocalCards()
      const filtered = currentCards.filter((c) => c.id !== id)
      saveStoredLocalCards(refreshCardStates(filtered))
    },
    onSuccess: invalidate,
  })

  // 3. Set test completed
  const setTestCompletedMutation = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      const isRealUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)

      if (isRealUuid) {
        try {
          const { error } = await ptsSetTestCompletedRpc(supabase, {
            p_id: id,
            p_completed: completed,
          })
          if (error) {
            await supabase
              .from('pts_tests')
              .update({ completed, updated_at: new Date().toISOString() })
              .eq('id', id)
          }
        } catch {
          // Fallback to local
        }
      }

      const currentCards = getStoredLocalCards()
      const updated = currentCards.map((c) => {
        if (c.id === id) {
          const nextTopics = c.topics.map((tp) => {
            if (!completed) {
              // If reopened, keep topics but recalculate
              return { ...tp }
            }
            // If completed, revisions are paused
            return {
              ...tp,
              statusText: 'Paused, exam completed',
              isOverdue: false,
              isDueToday: false,
            }
          })
          return {
            ...c,
            completed,
            topics: nextTopics,
          }
        }
        return c
      })

      saveStoredLocalCards(refreshCardStates(updated))
    },
    onSuccess: invalidate,
  })

  // 4. Add topic
  const addTopicMutation = useMutation({
    mutationFn: async ({ testId, label }: { testId: string; label: string }) => {
      const trimmedLabel = label.trim()
      if (!trimmedLabel) return

      const isRealUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(testId)

      if (isRealUuid) {
        try {
          const { error } = await ptsAddTopicRpc(supabase, {
            p_test_id: testId,
            p_label: trimmedLabel,
          })
          if (error) {
            const {
              data: { user },
            } = await supabase.auth.getUser()
            if (user) {
              await supabase.from('pts_topics').insert({
                test_id: testId,
                user_id: user.id,
                label: trimmedLabel,
              })
            }
          }
        } catch {
          // Fallback to local
        }
      }

      const currentCards = getStoredLocalCards()
      const updated = currentCards.map((c) => {
        if (c.id === testId) {
          const newTopic: PtsTopic = {
            id: `tp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            label: trimmedLabel,
            done: false,
            doneOn: null,
            revisionLog: [],
            revisionStage: 0,
            totalRevisions: 4,
            nextDue: null,
            statusText: 'Not studied',
            isOverdue: false,
            isDueToday: false,
          }
          return {
            ...c,
            topics: [...c.topics, newTopic],
          }
        }
        return c
      })

      saveStoredLocalCards(refreshCardStates(updated))
    },
    onSuccess: invalidate,
  })

  // 5. Edit topic
  const editTopicMutation = useMutation({
    mutationFn: async ({ id, label }: { id: string; label: string }) => {
      const trimmedLabel = label.trim()
      if (!trimmedLabel) return

      const isRealUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)

      if (isRealUuid) {
        try {
          const { error } = await ptsEditTopicRpc(supabase, {
            p_id: id,
            p_label: trimmedLabel,
          })
          if (error) {
            await supabase
              .from('pts_topics')
              .update({ label: trimmedLabel, updated_at: new Date().toISOString() })
              .eq('id', id)
          }
        } catch {
          // Fallback to local
        }
      }

      const currentCards = getStoredLocalCards()
      const updated = currentCards.map((c) => ({
        ...c,
        topics: c.topics.map((tp) => (tp.id === id ? { ...tp, label: trimmedLabel } : tp)),
      }))

      saveStoredLocalCards(refreshCardStates(updated))
    },
    onSuccess: invalidate,
  })

  // 6. Delete topic
  const deleteTopicMutation = useMutation({
    mutationFn: async (id: string) => {
      const isRealUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)

      if (isRealUuid) {
        try {
          const { error } = await ptsDeleteTopicRpc(supabase, { p_id: id })
          if (error) {
            await supabase.from('pts_topics').delete().eq('id', id)
          }
        } catch {
          // Fallback to local
        }
      }

      const currentCards = getStoredLocalCards()
      const updated = currentCards.map((c) => ({
        ...c,
        topics: c.topics.filter((tp) => tp.id !== id),
      }))

      saveStoredLocalCards(refreshCardStates(updated))
    },
    onSuccess: invalidate,
  })

  // 7. Set topic done / undone
  const setTopicDoneMutation = useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => {
      const isRealUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)

      if (isRealUuid) {
        try {
          const { error } = await ptsSetTopicDoneRpc(supabase, {
            p_id: id,
            p_done: done,
          })
          if (error) {
            const nextDue = done
              ? calculateRevisionNextDue(today, [], DEFAULT_PTS_REVISION_GAPS)
              : null
            await supabase
              .from('pts_topics')
              .update({
                done,
                done_on: done ? today : null,
                revision_log: '[]',
                next_due: nextDue,
                updated_at: new Date().toISOString(),
              })
              .eq('id', id)
          }
        } catch {
          // Fallback to local
        }
      }

      const currentCards = getStoredLocalCards()
      const updated = currentCards.map((c) => ({
        ...c,
        topics: c.topics.map((tp) => {
          if (tp.id === id) {
            return {
              ...tp,
              done,
              doneOn: done ? today : null,
              revisionLog: [],
              revisionStage: 0,
            }
          }
          return tp
        }),
      }))

      saveStoredLocalCards(refreshCardStates(updated))
    },
    onSuccess: invalidate,
  })

  // 8. Complete revision
  const completeRevisionMutation = useMutation({
    mutationFn: async (topicId: string) => {
      const isRealUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(topicId)

      if (isRealUuid) {
        let rpcOk = false
        try {
          const { error } = await ptsCompleteRevisionRpc(supabase, {
            p_topic_id: topicId,
          })
          if (!error) {
            rpcOk = true
          }
        } catch {
          rpcOk = false
        }

        if (!rpcOk) {
          try {
            const { data: topicRow } = await supabase
              .from('pts_topics')
              .select('*')
              .eq('id', topicId)
              .maybeSingle()

            if (topicRow) {
              const rawLog = topicRow.revision_log
              const revLog: string[] = Array.isArray(rawLog)
                ? rawLog.map(String)
                : typeof rawLog === 'string'
                ? JSON.parse(rawLog || '[]')
                : []

              const newRevLog =
                revLog[revLog.length - 1] === today ? revLog : [...revLog, today]

              let gaps = DEFAULT_PTS_REVISION_GAPS
              try {
                const { data: settingsData } = await supabase
                  .from('settings')
                  .select('pts_revision_gaps')
                  .maybeSingle()
                if (
                  Array.isArray(settingsData?.pts_revision_gaps) &&
                  settingsData.pts_revision_gaps.length > 0
                ) {
                  gaps = settingsData.pts_revision_gaps
                }
              } catch {
                // use default gaps
              }

              const doneOn = topicRow.done_on || today
              const nextDue = calculateRevisionNextDue(doneOn, newRevLog, gaps)

              await supabase
                .from('pts_topics')
                .update({
                  done: true,
                  done_on: doneOn,
                  revision_log: newRevLog,
                  next_due: nextDue,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', topicId)
            }
          } catch (fbErr) {
            console.warn('[PTS] Direct complete revision fallback error:', fbErr)
          }
        }
      }

      const currentCards = getStoredLocalCards()
      const updated = currentCards.map((c) => ({
        ...c,
        topics: c.topics.map((tp) => {
          if (tp.id === topicId) {
            const log =
              tp.revisionLog[tp.revisionLog.length - 1] === today
                ? tp.revisionLog
                : [...tp.revisionLog, today]
            return {
              ...tp,
              done: true,
              doneOn: tp.doneOn || today,
              revisionLog: log,
              revisionStage: log.length,
            }
          }
          return tp
        }),
      }))

      saveStoredLocalCards(refreshCardStates(updated))
    },
    onSuccess: invalidate,
  })

  // 9. Undo revision
  const undoRevisionMutation = useMutation({
    mutationFn: async (topicId: string) => {
      const isRealUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(topicId)

      if (isRealUuid) {
        let rpcOk = false
        try {
          const { error } = await ptsUndoRevisionRpc(supabase, {
            p_topic_id: topicId,
          })
          if (!error) {
            rpcOk = true
          }
        } catch {
          rpcOk = false
        }

        if (!rpcOk) {
          try {
            const { data: topicRow } = await supabase
              .from('pts_topics')
              .select('*')
              .eq('id', topicId)
              .maybeSingle()

            if (topicRow) {
              const rawLog = topicRow.revision_log
              const revLog: string[] = Array.isArray(rawLog)
                ? rawLog.map(String)
                : typeof rawLog === 'string'
                ? JSON.parse(rawLog || '[]')
                : []
              const newRevLog = revLog.length > 0 ? revLog.slice(0, -1) : []

              let gaps = DEFAULT_PTS_REVISION_GAPS
              try {
                const { data: settingsData } = await supabase
                  .from('settings')
                  .select('pts_revision_gaps')
                  .maybeSingle()
                if (
                  Array.isArray(settingsData?.pts_revision_gaps) &&
                  settingsData.pts_revision_gaps.length > 0
                ) {
                  gaps = settingsData.pts_revision_gaps
                }
              } catch {
                // use default gaps
              }

              const doneOn = topicRow.done_on || today
              const nextDue = calculateRevisionNextDue(doneOn, newRevLog, gaps)

              await supabase
                .from('pts_topics')
                .update({
                  revision_log: newRevLog,
                  next_due: nextDue,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', topicId)
            }
          } catch (fbErr) {
            console.warn('[PTS] Direct undo revision fallback error:', fbErr)
          }
        }
      }

      const currentCards = getStoredLocalCards()
      const updated = currentCards.map((c) => ({
        ...c,
        topics: c.topics.map((tp) => {
          if (tp.id === topicId && tp.revisionLog.length > 0) {
            const log = tp.revisionLog.slice(0, -1)
            return {
              ...tp,
              revisionLog: log,
              revisionStage: log.length,
            }
          }
          return tp
        }),
      }))

      saveStoredLocalCards(refreshCardStates(updated))
    },
    onSuccess: invalidate,
  })

  const importScheduleMutation = useMutation({
    mutationFn: async (items: PtsUploadItem[]) => {
      return importPtsSchedule(items, supabase)
    },
    onSuccess: invalidate,
  })

  return {
    upsertTest: upsertTestMutation.mutateAsync,
    deleteTest: deleteTestMutation.mutateAsync,
    setTestCompleted: setTestCompletedMutation.mutateAsync,
    addTopic: addTopicMutation.mutateAsync,
    editTopic: editTopicMutation.mutateAsync,
    deleteTopic: deleteTopicMutation.mutateAsync,
    setTopicDone: setTopicDoneMutation.mutateAsync,
    completeRevision: completeRevisionMutation.mutateAsync,
    undoRevision: undoRevisionMutation.mutateAsync,
    importSchedule: importScheduleMutation.mutateAsync,
    isImportingSchedule: importScheduleMutation.isPending,
  }
}
