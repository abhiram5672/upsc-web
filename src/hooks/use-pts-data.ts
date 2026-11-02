'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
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
  type PtsTopic,
  type PtsRevisionItem,
  type PtsDashboardSummary,
  DEFAULT_PTS_DASHBOARD,
} from '@/lib/pts'

const DEMO_PTS_CARDS: PtsCard[] = [
  {
    id: 'demo-pts-1',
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
        id: 'demo-tp-1',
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
        id: 'demo-tp-2',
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
        id: 'demo-tp-3',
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
        id: 'demo-tp-4',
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
    id: 'demo-pts-2',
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
        id: 'demo-tp-5',
        label: 'Revolt of 1857 and Tribal/Peasant Movements',
        done: true,
        doneOn: '2026-11-01',
        revisionLog: [],
        revisionStage: 0,
        totalRevisions: 4,
        nextDue: '2026-11-01',
        statusText: 'Rev 1 of 4, due 01 Nov',
        isOverdue: false,
        isDueToday: true,
      },
      {
        id: 'demo-tp-6',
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
        id: 'demo-tp-7',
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
    id: 'demo-pts-3',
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
    id: 'demo-pts-4',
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
        id: 'demo-tp-8',
        label: 'General Science & Environment Basics',
        done: true,
        doneOn: '2026-10-14',
        revisionLog: ['2026-10-15', '2026-10-17', '2026-10-21', '2026-10-28'],
        revisionStage: 4,
        totalRevisions: 4,
        nextDue: null,
        statusText: 'Paused, test completed',
        isOverdue: false,
        isDueToday: false,
      },
      {
        id: 'demo-tp-9',
        label: 'Indian Geography Mapping & Resources',
        done: true,
        doneOn: '2026-10-14',
        revisionLog: ['2026-10-15'],
        revisionStage: 1,
        totalRevisions: 4,
        nextDue: null,
        statusText: 'Paused, test completed',
        isOverdue: false,
        isDueToday: false,
      },
    ],
  },
]

const DEMO_PTS_DASHBOARD: PtsDashboardSummary = {
  nextTestId: 'demo-pts-1',
  nextTestNo: 'PTS 01',
  nextTestTitle: 'Polity & Constitution: Preamble, FR, DPSP & Parliament',
  nextTestDate: '2026-11-04',
  daysToNextTest: 3,
  overdueCount: 1,
  dueTodayCount: 1,
  due7DaysCount: 1,
  totalTests: 4,
  completedTests: 1,
}

export function usePtsCards() {
  const supabase = createClient()

  return useQuery<PtsCard[], Error>({
    queryKey: ['pts_cards'],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        return DEMO_PTS_CARDS
      }

      // 1. Try Postgres RPC
      try {
        const { data, error } = await ptsCardsRpc(supabase)
        if (!error && Array.isArray(data) && data.length > 0) {
          return data as PtsCard[]
        }
      } catch {
        // Fallback to table queries
      }

      // 2. Direct table query fallback
      try {
        const { data: tests, error } = await supabase
          .from('pts_tests')
          .select('*, pts_topics(*)')
          .eq('user_id', user.id)
          .order('completed', { ascending: true })
          .order('test_date', { ascending: true })

        if (!error && Array.isArray(tests) && tests.length > 0) {
          const today = new Date().toISOString().split('T')[0]
          let upcomingId: string | null = null
          for (const t of tests) {
            if (!t.completed && t.test_date && t.test_date >= today) {
              upcomingId = t.id
              break
            }
          }

          return tests.map((t: Record<string, unknown>) => {
            const rawTopics = (t.pts_topics || []) as Record<string, unknown>[]
            let doneCount = 0
            const topics: PtsTopic[] = rawTopics.map((tp) => {
              const isDone = Boolean(tp.done)
              if (isDone) doneCount++
              const log = Array.isArray(tp.revision_log) ? tp.revision_log.map(String) : []
              const stage = log.length
              const nextDueStr = tp.next_due ? String(tp.next_due) : null
              const isOverdue = isDone && !t.completed && Boolean(nextDueStr && nextDueStr < today)
              const isDueToday = isDone && !t.completed && Boolean(nextDueStr && nextDueStr === today)

              let statusText = 'Not studied'
              if (t.completed) {
                statusText = 'Paused, test completed'
              } else if (!isDone) {
                statusText = 'Not studied'
              } else if (stage >= 4) {
                statusText = 'All revisions done'
              } else if (nextDueStr) {
                statusText = `Rev ${stage + 1} of 4, due ${nextDueStr}`
              }

              return {
                id: String(tp.id),
                label: String(tp.label || ''),
                done: isDone,
                doneOn: tp.done_on ? String(tp.done_on) : null,
                revisionLog: log,
                revisionStage: stage,
                totalRevisions: 4,
                nextDue: nextDueStr,
                statusText,
                isOverdue,
                isDueToday,
              }
            })

            const total = topics.length
            const isCompleted = Boolean(t.completed)
            const cardState = isCompleted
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
              progress: total > 0 ? doneCount / total : 0,
              topics,
            }
          })
        }
      } catch {
        // Fallback
      }

      return DEMO_PTS_CARDS
    },
  })
}

export function usePtsDashboard() {
  const supabase = createClient()

  return useQuery<PtsDashboardSummary, Error>({
    queryKey: ['pts_dashboard'],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        return DEMO_PTS_DASHBOARD
      }

      try {
        const { data, error } = await ptsDashboardRpc(supabase)
        if (!error && data && typeof data === 'object') {
          const d = data as Record<string, unknown>
          return {
            nextTestId: d.next_test_id ? String(d.next_test_id) : null,
            nextTestNo: d.next_test_no ? String(d.next_test_no) : null,
            nextTestTitle: d.next_test_title ? String(d.next_test_title) : null,
            nextTestDate: d.next_test_date ? String(d.next_test_date) : null,
            daysToNextTest: d.days_to_next_test != null ? Number(d.days_to_next_test) : null,
            overdueCount: Number(d.overdue_count ?? 0),
            dueTodayCount: Number(d.due_today_count ?? 0),
            due7DaysCount: Number(d.due_7_days_count ?? 0),
            totalTests: Number(d.total_tests ?? 0),
            completedTests: Number(d.completed_tests ?? 0),
          }
        }
      } catch {
        // Fallback
      }

      return DEMO_PTS_DASHBOARD
    },
  })
}

export function usePtsRevisionsDue() {
  const supabase = createClient()

  return useQuery<PtsRevisionItem[], Error>({
    queryKey: ['pts_revisions_due'],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        return [
          {
            topicId: 'demo-tp-2',
            topicLabel: 'Fundamental Rights (Art 14 - 32)',
            testId: 'demo-pts-1',
            testNo: 'PTS 01',
            testTitle: 'Polity & Constitution',
            testType: 'PTS test',
            doneOn: '2026-10-28',
            revisionStage: 1,
            totalRevisions: 4,
            nextDue: '2026-10-29',
            bucket: 'overdue',
            daysDiff: -3,
          },
          {
            topicId: 'demo-tp-5',
            topicLabel: 'Revolt of 1857 and Tribal/Peasant Movements',
            testId: 'demo-pts-2',
            testNo: 'PTS 02',
            testTitle: 'Modern Indian History',
            testType: 'PTS test',
            doneOn: '2026-11-01',
            revisionStage: 1,
            totalRevisions: 4,
            nextDue: '2026-11-01',
            bucket: 'today',
            daysDiff: 0,
          },
        ]
      }

      try {
        const { data, error } = await ptsRevisionsDueRpc(supabase)
        if (!error && Array.isArray(data)) {
          return data.map((item: Record<string, unknown>) => ({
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
          }))
        }
      } catch {
        // Fallback
      }

      return []
    },
  })
}

export function usePtsMutations() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['pts_cards'] })
    queryClient.invalidateQueries({ queryKey: ['pts_dashboard'] })
    queryClient.invalidateQueries({ queryKey: ['pts_revisions_due'] })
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
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Please sign in to save test.')

      const params: Record<string, unknown> = {
        p_title: vars.title.trim(),
        p_type: vars.type,
        p_covers: vars.covers ?? [],
        p_notes: vars.notes ?? '',
      }
      if (vars.id) params.p_id = vars.id
      if (vars.testDate) params.p_date = vars.testDate
      if (vars.startTime) params.p_start = vars.startTime
      if (vars.endTime) params.p_end = vars.endTime
      if (vars.score != null) params.p_score = vars.score

      try {
        const { error } = await ptsUpsertTestRpc(supabase, params)
        if (!error) return
      } catch {
        // fallback to direct table
      }

      // Direct fallback
      if (vars.id) {
        const { error } = await supabase
          .from('pts_tests')
          .update({
            title: vars.title.trim(),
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
        if (error) throw error
      } else {
        let prefix = 'PTS'
        if (vars.type === 'Own test' || vars.type === 'OWN') prefix = 'X'
        else if (vars.type === 'CSAT test' || vars.type === 'CSAT') prefix = 'CSAT'
        else if (vars.type === 'Revision (ART)' || vars.type === 'ART') prefix = 'ART'
        else if (vars.type === 'Comprehensive test' || vars.type === 'COMP') prefix = 'COMP'
        else if (vars.type === 'Mock test' || vars.type === 'MOCK') prefix = 'MOCK'

        const { count } = await supabase
          .from('pts_tests')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)

        const testNo = `${prefix} ${String((count || 0) + 1).padStart(2, '0')}`

        const { error } = await supabase.from('pts_tests').insert({
          user_id: user.id,
          test_no: testNo,
          title: vars.title.trim(),
          type: vars.type,
          test_date: vars.testDate,
          start_time: vars.startTime,
          end_time: vars.endTime,
          covers: vars.covers ?? [],
          notes: vars.notes ?? '',
          score: vars.score,
          completed: false,
        })
        if (error) throw error
      }
    },
    onSuccess: invalidate,
  })

  // 2. Delete test
  const deleteTestMutation = useMutation({
    mutationFn: async (id: string) => {
      try {
        const { error } = await ptsDeleteTestRpc(supabase, { p_id: id })
        if (!error) return
      } catch {
        // Fallback
      }
      const { error } = await supabase.from('pts_tests').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  // 3. Set test completed
  const setTestCompletedMutation = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      try {
        const { error } = await ptsSetTestCompletedRpc(supabase, {
          p_id: id,
          p_completed: completed,
        })
        if (!error) return
      } catch {
        // Fallback
      }
      const { error } = await supabase
        .from('pts_tests')
        .update({ completed, updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  // 4. Add topic
  const addTopicMutation = useMutation({
    mutationFn: async ({ testId, label }: { testId: string; label: string }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Please sign in first.')

      try {
        const { error } = await ptsAddTopicRpc(supabase, {
          p_test_id: testId,
          p_label: label.trim(),
        })
        if (!error) return
      } catch {
        // Fallback
      }
      const { error } = await supabase.from('pts_topics').insert({
        test_id: testId,
        user_id: user.id,
        label: label.trim(),
      })
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  // 5. Edit topic
  const editTopicMutation = useMutation({
    mutationFn: async ({ id, label }: { id: string; label: string }) => {
      try {
        const { error } = await ptsEditTopicRpc(supabase, {
          p_id: id,
          p_label: label.trim(),
        })
        if (!error) return
      } catch {
        // Fallback
      }
      const { error } = await supabase
        .from('pts_topics')
        .update({ label: label.trim(), updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  // 6. Delete topic
  const deleteTopicMutation = useMutation({
    mutationFn: async (id: string) => {
      try {
        const { error } = await ptsDeleteTopicRpc(supabase, { p_id: id })
        if (!error) return
      } catch {
        // Fallback
      }
      const { error } = await supabase.from('pts_topics').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  // 7. Set topic done
  const setTopicDoneMutation = useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => {
      try {
        const { error } = await ptsSetTopicDoneRpc(supabase, {
          p_id: id,
          p_done: done,
        })
        if (!error) return
      } catch {
        // Fallback
      }
      const today = new Date().toISOString().split('T')[0]
      const { error } = await supabase
        .from('pts_topics')
        .update({
          done,
          done_on: done ? today : null,
          next_due: done ? today : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  // 8. Complete revision
  const completeRevisionMutation = useMutation({
    mutationFn: async (topicId: string) => {
      const { error } = await ptsCompleteRevisionRpc(supabase, {
        p_topic_id: topicId,
      })
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  // 9. Undo revision
  const undoRevisionMutation = useMutation({
    mutationFn: async (topicId: string) => {
      const { error } = await ptsUndoRevisionRpc(supabase, {
        p_topic_id: topicId,
      })
      if (error) throw error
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
  }
}
