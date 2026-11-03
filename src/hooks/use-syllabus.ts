'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import {
  setSubtopicDoneRpc,
  setTopicDoneRpc,
  completeRevisionRpc,
  undoRevisionRpc,
  importSyllabus as importSyllabusRpcCall,
} from '@/lib/rpc/syllabus'
import type { SyllabusUploadItem } from '@/lib/syllabus/upload-schema'
import { calculateRevisionNextDue } from '@/lib/revisions'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { scheduleRevisionNotification } from '@/lib/firebase/notifications'
import { useSettingsData } from '@/hooks/use-settings'

export interface SubtopicItem {
  id: string
  topic_id: string
  name: string
  done: boolean
  done_on: string | null
  created_at: string
}

export interface TopicItem {
  id: string
  user_id: string
  paper: string
  subject: string
  topic: string
  archived: boolean
  completed_on: string | null
  revision_log: string[]
  next_due: string | null
  manual_done: boolean
  created_at: string
  updated_at: string
  subtopics: SubtopicItem[]

  // Computed helper properties (matching Flutter's Topic model)
  hasSubtopics: boolean
  subsDone: number
  subsTotal: number
  isDone: boolean
  stage: number
}

// Sample syllabus topics used when in unauthenticated preview mode
export const DEMO_TOPICS: TopicItem[] = [
  {
    id: 'demo-top-1',
    user_id: 'demo-user',
    paper: 'GS 2',
    subject: 'Indian Polity & Constitution',
    topic: 'Preamble and Basic Structure Doctrine',
    archived: false,
    completed_on: '2026-10-30',
    revision_log: ['2026-10-31'],
    next_due: '2026-11-07',
    manual_done: true,
    created_at: '2026-10-25T10:00:00Z',
    updated_at: '2026-10-31T10:00:00Z',
    hasSubtopics: true,
    subsDone: 3,
    subsTotal: 3,
    isDone: true,
    stage: 1,
    subtopics: [
      { id: 'sub-1', topic_id: 'demo-top-1', name: 'Kesavananda Bharati case and evolution', done: true, done_on: '2026-10-28', created_at: '2026-10-25' },
      { id: 'sub-2', topic_id: 'demo-top-1', name: '42nd Constitutional Amendment Act key provisions', done: true, done_on: '2026-10-29', created_at: '2026-10-25' },
      { id: 'sub-3', topic_id: 'demo-top-1', name: 'Enforceability and preamble as part of constitution', done: true, done_on: '2026-10-30', created_at: '2026-10-25' },
    ],
  },
  {
    id: 'demo-top-2',
    user_id: 'demo-user',
    paper: 'GS 2',
    subject: 'Indian Polity & Constitution',
    topic: 'Fundamental Rights & Judicial Review',
    archived: false,
    completed_on: null,
    revision_log: [],
    next_due: null,
    manual_done: false,
    created_at: '2026-10-26T10:00:00Z',
    updated_at: '2026-10-26T10:00:00Z',
    hasSubtopics: true,
    subsDone: 2,
    subsTotal: 4,
    isDone: false,
    stage: 0,
    subtopics: [
      { id: 'sub-4', topic_id: 'demo-top-2', name: 'Article 14 - Right to Equality & Reasonable Classification', done: true, done_on: '2026-10-29', created_at: '2026-10-26' },
      { id: 'sub-5', topic_id: 'demo-top-2', name: 'Article 19 - Six Fundamental Freedoms & Reasonable Restrictions', done: true, done_on: '2026-10-31', created_at: '2026-10-26' },
      { id: 'sub-6', topic_id: 'demo-top-2', name: 'Article 21 - Right to Life, Privacy & Due Process of Law', done: false, done_on: null, created_at: '2026-10-26' },
      { id: 'sub-7', topic_id: 'demo-top-2', name: 'Article 32 & 226 - Writ Jurisdiction (Habeas Corpus, Mandamus, etc.)', done: false, done_on: null, created_at: '2026-10-26' },
    ],
  },
  {
    id: 'demo-top-3',
    user_id: 'demo-user',
    paper: 'GS 1',
    subject: 'Modern Indian History',
    topic: 'Revolt of 1857: Causes, Character & Impact',
    archived: false,
    completed_on: '2026-11-01',
    revision_log: [],
    next_due: '2026-11-02',
    manual_done: true,
    created_at: '2026-10-27T10:00:00Z',
    updated_at: '2026-11-01T10:00:00Z',
    hasSubtopics: true,
    subsDone: 3,
    subsTotal: 3,
    isDone: true,
    stage: 0,
    subtopics: [
      { id: 'sub-8', topic_id: 'demo-top-3', name: 'Economic and administrative grievances under Company rule', done: true, done_on: '2026-10-31', created_at: '2026-10-27' },
      { id: 'sub-9', topic_id: 'demo-top-3', name: 'Key leaders and storm centres (Delhi, Kanpur, Jhansi, Arrah)', done: true, done_on: '2026-11-01', created_at: '2026-10-27' },
      { id: 'sub-10', topic_id: 'demo-top-3', name: 'Government of India Act 1858 & Queen Victoria Proclamation', done: true, done_on: '2026-11-01', created_at: '2026-10-27' },
    ],
  },
  {
    id: 'demo-top-4',
    user_id: 'demo-user',
    paper: 'GS 3',
    subject: 'Indian Economy',
    topic: 'Monetary Policy Framework & RBI Tools',
    archived: false,
    completed_on: null,
    revision_log: [],
    next_due: null,
    manual_done: false,
    created_at: '2026-10-28T10:00:00Z',
    updated_at: '2026-10-28T10:00:00Z',
    hasSubtopics: true,
    subsDone: 1,
    subsTotal: 3,
    isDone: false,
    stage: 0,
    subtopics: [
      { id: 'sub-11', topic_id: 'demo-top-4', name: 'Flexible Inflation Targeting (FIT) & MPC structure', done: true, done_on: '2026-10-31', created_at: '2026-10-28' },
      { id: 'sub-12', topic_id: 'demo-top-4', name: 'Quantitative instruments: Repo, Reverse Repo, SDF, CRR, SLR', done: false, done_on: null, created_at: '2026-10-28' },
      { id: 'sub-13', topic_id: 'demo-top-4', name: 'Transmission of monetary policy & liquidity management', done: false, done_on: null, created_at: '2026-10-28' },
    ],
  },
  {
    id: 'demo-top-5',
    user_id: 'demo-user',
    paper: 'GS 4',
    subject: 'Ethics, Integrity & Aptitude',
    topic: 'Foundational Values for Civil Service',
    archived: false,
    completed_on: '2026-10-20',
    revision_log: ['2026-10-21', '2026-10-28'],
    next_due: '2026-11-27',
    manual_done: true,
    created_at: '2026-10-15T10:00:00Z',
    updated_at: '2026-10-28T10:00:00Z',
    hasSubtopics: false,
    subsDone: 0,
    subsTotal: 0,
    isDone: true,
    stage: 2,
    subtopics: [],
  },
]

export function computeTopicProperties(
  topic: Omit<TopicItem, 'hasSubtopics' | 'subsDone' | 'subsTotal' | 'isDone' | 'stage' | 'subtopics'>,
  subtopics: SubtopicItem[]
): TopicItem {
  const hasSubtopics = subtopics.length > 0
  const subsDone = subtopics.filter((s) => s.done).length
  const subsTotal = subtopics.length
  const isDone = hasSubtopics ? subsDone === subsTotal : Boolean(topic.manual_done)
  const stage = topic.revision_log.length

  return {
    ...topic,
    subtopics,
    hasSubtopics,
    subsDone,
    subsTotal,
    isDone,
    stage,
  }
}

export function useSyllabus() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const { settings } = useSettingsData()
  const revisionGaps =
    settings?.revisionGaps && settings.revisionGaps.length > 0
      ? settings.revisionGaps
      : [1, 7, 30]

  const invalidateIfAuthenticated = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user) {
      queryClient.invalidateQueries({ queryKey: ['syllabus'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['revisions_data'] })
      queryClient.invalidateQueries({ queryKey: ['today_classes'] })
      queryClient.invalidateQueries({ queryKey: ['today_summary'] })
      queryClient.invalidateQueries({ queryKey: ['pts_cards'] })
      queryClient.invalidateQueries({ queryKey: ['pts_dashboard'] })
    }
  }

  // 1. Main Query: Fetch all topics with their subtopics
  const query = useQuery<TopicItem[], Error>({
    queryKey: ['syllabus'],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        // Fallback for unauthenticated preview mode
        return DEMO_TOPICS
      }

      // Fetch topics belonging to current user ordered by created_at (mirrors SyllabusService.fetchAll)
      const { data: rawTopics, error: tErr } = await supabase
        .from('topics')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at')

      if (tErr) throw new Error(tErr.message)
      if (!rawTopics || rawTopics.length === 0) return []

      const topicIds = rawTopics.map((t) => t.id)

      // Fetch subtopics matching topic IDs
      const { data: rawSubs, error: sErr } = await supabase
        .from('subtopics')
        .select('*')
        .in('topic_id', topicIds)
        .order('created_at')

      if (sErr) throw new Error(sErr.message)

      const subsByTopic: Record<string, SubtopicItem[]> = {}
      for (const s of rawSubs || []) {
        if (!subsByTopic[s.topic_id]) {
          subsByTopic[s.topic_id] = []
        }
        subsByTopic[s.topic_id].push({
          id: s.id,
          topic_id: s.topic_id,
          name: s.name,
          done: Boolean(s.done),
          done_on: s.done_on,
          created_at: s.created_at,
        })
      }

      return rawTopics.map((t) => {
        const revLog = Array.isArray(t.revision_log) ? t.revision_log.map(String) : []
        const subs = subsByTopic[t.id] || []

        return computeTopicProperties(
          {
            id: t.id,
            user_id: t.user_id,
            paper: t.paper,
            subject: t.subject,
            topic: t.topic,
            archived: Boolean(t.archived),
            completed_on: t.completed_on,
            revision_log: revLog,
            next_due: t.next_due,
            manual_done: Boolean(t.manual_done),
            created_at: t.created_at,
            updated_at: t.updated_at,
          },
          subs
        )
      })
    },
  })

  // 2. Mutation: set_subtopic_done RPC with optimistic update & rollback
  const setSubtopicDoneMutation = useMutation<
    void,
    Error,
    { subtopicId: string; done: boolean },
    { previousTopics?: TopicItem[] }
  >({
    mutationFn: async ({ subtopicId, done }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const todayStr = getKolkataTodayString()

      let rpcSucceeded = false
      try {
        const { error } = await setSubtopicDoneRpc(supabase, {
          p_subtopic_id: subtopicId,
          p_done: done,
        })
        if (!error) rpcSucceeded = true
      } catch {
        rpcSucceeded = false
      }

      // Persist fallback and update parent topic's completed_on & next_due in Supabase
      const { data: subtopicRow } = await supabase
        .from('subtopics')
        .select('topic_id')
        .eq('id', subtopicId)
        .maybeSingle()

      if (subtopicRow?.topic_id) {
        const topicId = subtopicRow.topic_id

        if (!rpcSucceeded) {
          await supabase
            .from('subtopics')
            .update({ done, done_on: done ? todayStr : null })
            .eq('id', subtopicId)
        }

        const { data: allSubs } = await supabase
          .from('subtopics')
          .select('*')
          .eq('topic_id', topicId)

        const { data: topicData } = await supabase
          .from('topics')
          .select('*')
          .eq('id', topicId)
          .maybeSingle()

        if (topicData) {
          const subsList = allSubs || []
          const allDone = subsList.length > 0 && subsList.every((s) => s.done)
          const revLog = Array.isArray(topicData.revision_log) ? topicData.revision_log.map(String) : []
          let completedOn = topicData.completed_on
          let nextDue = topicData.next_due

          if (allDone) {
            if (!completedOn) completedOn = todayStr
            nextDue = calculateRevisionNextDue(completedOn, revLog, revisionGaps)
          } else if (revLog.length === 0) {
            completedOn = null
            nextDue = null
          }

          await supabase
            .from('topics')
            .update({
              completed_on: completedOn,
              next_due: nextDue,
              updated_at: new Date().toISOString(),
            })
            .eq('id', topicId)
        }
      }
    },
    onMutate: async ({ subtopicId, done }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])
      const todayStr = getKolkataTodayString()

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old) => {
        if (!old) return []
        return old.map((t) => {
          const hasSub = t.subtopics.some((s) => s.id === subtopicId)
          if (!hasSub) return t

          const newSubs = t.subtopics.map((s) =>
            s.id === subtopicId
              ? {
                  ...s,
                  done,
                  done_on: done ? todayStr : null,
                }
              : s
          )

          const allDone = newSubs.length > 0 && newSubs.every((s) => s.done)
          let completed_on = t.completed_on
          let next_due = t.next_due

          if (allDone) {
            if (!completed_on) completed_on = todayStr
            next_due = calculateRevisionNextDue(completed_on, t.revision_log, revisionGaps)

            scheduleRevisionNotification({
              topicTitle: t.topic,
              nextDueDate: next_due || todayStr,
              stage: t.revision_log.length,
              totalStages: revisionGaps.length,
            })
          } else if (t.revision_log.length === 0) {
            completed_on = null
            next_due = null
          }

          return computeTopicProperties(
            {
              ...t,
              completed_on,
              next_due,
            },
            newSubs
          )
        })
      })

      return { previousTopics }
    },
    onError: (err, variables, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  // 3. Mutation: set_topic_done RPC with optimistic update & rollback
  const setTopicDoneMutation = useMutation<
    void,
    Error,
    { topicId: string; done: boolean },
    { previousTopics?: TopicItem[] }
  >({
    mutationFn: async ({ topicId, done }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const todayStr = getKolkataTodayString()

      let rpcSucceeded = false
      try {
        const { error } = await setTopicDoneRpc(supabase, {
          p_topic_id: topicId,
          p_done: done,
        })
        if (!error) rpcSucceeded = true
      } catch {
        rpcSucceeded = false
      }

      const { data: topicData } = await supabase
        .from('topics')
        .select('*')
        .eq('id', topicId)
        .maybeSingle()

      if (topicData) {
        const revLog = Array.isArray(topicData.revision_log) ? topicData.revision_log.map(String) : []
        let completedOn = topicData.completed_on
        let nextDue = topicData.next_due

        if (done) {
          if (!completedOn) completedOn = todayStr
          nextDue = calculateRevisionNextDue(completedOn, revLog, revisionGaps)
        } else if (revLog.length === 0) {
          completedOn = null
          nextDue = null
        }

        await supabase
          .from('topics')
          .update({
            manual_done: done,
            completed_on: completedOn,
            next_due: nextDue,
            updated_at: new Date().toISOString(),
          })
          .eq('id', topicId)

        await supabase
          .from('subtopics')
          .update({
            done,
            done_on: done ? todayStr : null,
          })
          .eq('topic_id', topicId)
      }
    },
    onMutate: async ({ topicId, done }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])
      const todayStr = getKolkataTodayString()

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old) => {
        if (!old) return []
        return old.map((t) => {
          if (t.id !== topicId) return t

          const newSubs = t.subtopics.map((s) => ({
            ...s,
            done,
            done_on: done ? todayStr : null,
          }))

          let completed_on = t.completed_on
          let next_due = t.next_due

          if (done) {
            if (!completed_on) completed_on = todayStr
            next_due = calculateRevisionNextDue(completed_on, t.revision_log, revisionGaps)

            scheduleRevisionNotification({
              topicTitle: t.topic,
              nextDueDate: next_due || todayStr,
              stage: t.revision_log.length,
              totalStages: revisionGaps.length,
            })
          } else if (t.revision_log.length === 0) {
            completed_on = null
            next_due = null
          }

          return computeTopicProperties(
            {
              ...t,
              manual_done: done,
              completed_on,
              next_due,
            },
            newSubs
          )
        })
      })

      return { previousTopics }
    },
    onError: (err, variables, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  // 4. Mutation: complete_revision RPC with optimistic update & rollback
  const completeRevisionMutation = useMutation<
    void,
    Error,
    { topicId: string },
    { previousTopics?: TopicItem[] }
  >({
    mutationFn: async ({ topicId }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const todayStr = getKolkataTodayString()

      let rpcSucceeded = false
      try {
        const { error } = await completeRevisionRpc(supabase, {
          p_topic_id: topicId,
        })
        if (!error) rpcSucceeded = true
      } catch {
        rpcSucceeded = false
      }

      const { data: topicData } = await supabase
        .from('topics')
        .select('*')
        .eq('id', topicId)
        .maybeSingle()

      if (topicData) {
        const revLog = Array.isArray(topicData.revision_log) ? topicData.revision_log.map(String) : []
        const newRevLog = rpcSucceeded ? revLog : [...revLog, todayStr]
        const nextDue = calculateRevisionNextDue(topicData.completed_on || todayStr, newRevLog, revisionGaps)

        await supabase
          .from('topics')
          .update({
            revision_log: newRevLog,
            next_due: nextDue,
            updated_at: new Date().toISOString(),
          })
          .eq('id', topicId)
      }
    },
    onMutate: async ({ topicId }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])
      const todayStr = getKolkataTodayString()

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old) => {
        if (!old) return []
        return old.map((t) => {
          if (t.id !== topicId) return t
          const newRevLog = [...t.revision_log, todayStr]
          const nextDue = calculateRevisionNextDue(t.completed_on || todayStr, newRevLog, revisionGaps)

          if (nextDue) {
            scheduleRevisionNotification({
              topicTitle: t.topic,
              nextDueDate: nextDue,
              stage: newRevLog.length,
              totalStages: revisionGaps.length,
            })
          }

          return computeTopicProperties(
            {
              ...t,
              revision_log: newRevLog,
              next_due: nextDue,
            },
            t.subtopics
          )
        })
      })

      return { previousTopics }
    },
    onError: (err, variables, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  // 5. Mutation: undo_revision RPC with optimistic update & rollback
  const undoRevisionMutation = useMutation<
    void,
    Error,
    { topicId: string },
    { previousTopics?: TopicItem[] }
  >({
    mutationFn: async ({ topicId }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return
      const { error } = await undoRevisionRpc(supabase, {
        p_topic_id: topicId,
      })
      if (error) throw new Error(error.message)
    },
    onMutate: async ({ topicId }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old) => {
        if (!old) return []
        return old.map((t) => {
          if (t.id !== topicId) return t
          const newRevLog = t.revision_log.slice(0, -1)
          return computeTopicProperties(
            {
              ...t,
              revision_log: newRevLog,
            },
            t.subtopics
          )
        })
      })

      return { previousTopics }
    },
    onError: (err, variables, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  // 6. Mutation: add topic with optimistic update & rollback
  const addTopicMutation = useMutation<
    TopicItem,
    Error,
    { paper: string; subject: string; topic: string },
    { previousTopics?: TopicItem[] }
  >({
    onMutate: async (newTopicData) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])

      const optimisticTopic: TopicItem = computeTopicProperties(
        {
          id: `temp-${Date.now()}`,
          user_id: '',
          paper: newTopicData.paper.trim(),
          subject: newTopicData.subject.trim(),
          topic: newTopicData.topic.trim(),
          archived: false,
          completed_on: null,
          revision_log: [],
          next_due: null,
          manual_done: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        []
      )

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old = []) => [
        ...old,
        optimisticTopic,
      ])

      return { previousTopics }
    },
    mutationFn: async ({ paper, subject, topic }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        return computeTopicProperties(
          {
            id: `demo-${Date.now()}`,
            user_id: 'demo-user',
            paper: paper.trim(),
            subject: subject.trim(),
            topic: topic.trim(),
            archived: false,
            completed_on: null,
            revision_log: [],
            next_due: null,
            manual_done: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          []
        )
      }

      const { data, error } = await supabase
        .from('topics')
        .insert({
          user_id: user.id,
          paper: paper.trim(),
          subject: subject.trim(),
          topic: topic.trim(),
        })
        .select()
        .single()

      if (error) throw error

      return computeTopicProperties(
        {
          id: data.id,
          user_id: data.user_id,
          paper: data.paper,
          subject: data.subject,
          topic: data.topic,
          archived: Boolean(data.archived),
          completed_on: data.completed_on,
          revision_log: Array.isArray(data.revision_log)
            ? data.revision_log.map(String)
            : [],
          next_due: data.next_due,
          manual_done: Boolean(data.manual_done),
          created_at: data.created_at,
          updated_at: data.updated_at,
        },
        []
      )
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  // 7. Mutation: update topic with optimistic update & rollback
  const updateTopicMutation = useMutation<
    void,
    Error,
    { id: string; paper: string; subject: string; topic: string },
    { previousTopics?: TopicItem[] }
  >({
    onMutate: async ({ id, paper, subject, topic }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old = []) =>
        old.map((t) =>
          t.id === id
            ? computeTopicProperties(
                {
                  ...t,
                  paper: paper.trim(),
                  subject: subject.trim(),
                  topic: topic.trim(),
                  updated_at: new Date().toISOString(),
                },
                t.subtopics
              )
            : t
        )
      )

      return { previousTopics }
    },
    mutationFn: async ({ id, paper, subject, topic }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { error } = await supabase
        .from('topics')
        .update({
          paper: paper.trim(),
          subject: subject.trim(),
          topic: topic.trim(),
        })
        .eq('id', id)

      if (error) throw error
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  // 8. Mutation: delete topic with optimistic update & rollback
  const deleteTopicMutation = useMutation<
    void,
    Error,
    { id: string },
    { previousTopics?: TopicItem[] }
  >({
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old = []) =>
        old.filter((t) => t.id !== id)
      )

      return { previousTopics }
    },
    mutationFn: async ({ id }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { error } = await supabase.from('topics').delete().eq('id', id)

      if (error) throw error
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  // 8b. Mutation: delete entire paper with optimistic update & rollback
  const deletePaperMutation = useMutation<
    void,
    Error,
    { paper: string },
    { previousTopics?: TopicItem[] }
  >({
    onMutate: async ({ paper }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old = []) =>
        old.filter(
          (t) => t.paper.trim().toLowerCase() !== paper.trim().toLowerCase()
        )
      )

      return { previousTopics }
    },
    mutationFn: async ({ paper }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { error } = await supabase
        .from('topics')
        .delete()
        .eq('user_id', user.id)
        .eq('paper', paper)

      if (error) throw error
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })
  // 8c. Mutation: import syllabus items with optimistic update & rollback
  const importSyllabusMutation = useMutation<
    { topics_added: number; subtopics_added: number },
    Error,
    { items: SyllabusUploadItem[] },
    { previousTopics?: TopicItem[] }
  >({
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])
      return { previousTopics }
    },
    mutationFn: async ({ items }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        // Preview / demo mode: simulate import into current cache with duplicate check
        const currentTopics = queryClient.getQueryData<TopicItem[]>(['syllabus']) || []
        const updated = [...currentTopics]
        let topicsAdded = 0
        let subtopicsAdded = 0

        for (const it of items) {
          const itemPaper = it.paper.trim()
          const itemSubject = it.subject.trim()
          const itemTopic = it.topic.trim()

          const exists = updated.some(
            (t) =>
              t.paper.trim().toLowerCase() === itemPaper.toLowerCase() &&
              t.subject.trim().toLowerCase() === itemSubject.toLowerCase() &&
              t.topic.trim().toLowerCase() === itemTopic.toLowerCase()
          )

          if (!exists) {
            const newTopicId = `demo-top-${Date.now()}-${Math.random()}`
            const newSubs: SubtopicItem[] = (it.subtopics || []).map((name, sIdx) => ({
              id: `demo-sub-${Date.now()}-${sIdx}`,
              topic_id: newTopicId,
              name,
              done: false,
              done_on: null,
              created_at: new Date().toISOString(),
            }))

            const created = computeTopicProperties(
              {
                id: newTopicId,
                user_id: 'demo-user',
                paper: itemPaper,
                subject: itemSubject,
                topic: itemTopic,
                archived: false,
                completed_on: null,
                revision_log: [],
                next_due: null,
                manual_done: false,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
              newSubs
            )

            updated.push(created)
            topicsAdded++
            subtopicsAdded += newSubs.length
          }
        }

        queryClient.setQueryData(['syllabus'], updated)
        return { topics_added: topicsAdded, subtopics_added: subtopicsAdded }
      }

      return importSyllabusRpcCall(supabase, items)
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })
  // 9. Mutation: add subtopic with direct table access, optimistic update & rollback
  const addSubtopicMutation = useMutation<
    SubtopicItem,
    Error,
    { topicId: string; name: string },
    { previousTopics?: TopicItem[] }
  >({
    onMutate: async ({ topicId, name }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])

      const trimmedName = name.trim()
      const optimisticSub: SubtopicItem = {
        id: `temp-${Date.now()}`,
        topic_id: topicId,
        name: trimmedName,
        done: false,
        done_on: null,
        created_at: new Date().toISOString(),
      }

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old = []) =>
        old.map((t) => {
          if (t.id !== topicId) return t
          const newSubs = [...t.subtopics, optimisticSub]
          return computeTopicProperties(t, newSubs)
        })
      )

      return { previousTopics }
    },
    mutationFn: async ({ topicId, name }) => {
      const trimmedName = name.trim()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        return {
          id: `demo-${Date.now()}`,
          topic_id: topicId,
          name: trimmedName,
          done: false,
          done_on: null,
          created_at: new Date().toISOString(),
        }
      }

      const { data, error } = await supabase
        .from('subtopics')
        .insert({
          topic_id: topicId,
          name: trimmedName,
          done: false,
        })
        .select()
        .single()

      if (error) throw error

      return {
        id: data.id,
        topic_id: data.topic_id,
        name: data.name,
        done: Boolean(data.done),
        done_on: data.done_on,
        created_at: data.created_at,
      }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  // 10. Mutation: update / rename subtopic with direct table access, optimistic update & rollback
  const updateSubtopicMutation = useMutation<
    void,
    Error,
    { id: string; name: string },
    { previousTopics?: TopicItem[] }
  >({
    onMutate: async ({ id, name }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])
      const trimmedName = name.trim()

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old = []) =>
        old.map((t) => {
          const hasSub = t.subtopics.some((s) => s.id === id)
          if (!hasSub) return t
          const newSubs = t.subtopics.map((s) =>
            s.id === id ? { ...s, name: trimmedName } : s
          )
          return computeTopicProperties(t, newSubs)
        })
      )

      return { previousTopics }
    },
    mutationFn: async ({ id, name }) => {
      const trimmedName = name.trim()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { error } = await supabase
        .from('subtopics')
        .update({ name: trimmedName })
        .eq('id', id)

      if (error) throw error
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  // 11. Mutation: delete subtopic with direct table access, optimistic update & rollback
  const deleteSubtopicMutation = useMutation<
    void,
    Error,
    { id: string; topicId: string },
    { previousTopics?: TopicItem[] }
  >({
    onMutate: async ({ id, topicId }) => {
      await queryClient.cancelQueries({ queryKey: ['syllabus'] })
      const previousTopics = queryClient.getQueryData<TopicItem[]>(['syllabus'])

      queryClient.setQueryData<TopicItem[]>(['syllabus'], (old = []) =>
        old.map((t) => {
          if (t.id !== topicId) return t
          const newSubs = t.subtopics.filter((s) => s.id !== id)
          return computeTopicProperties(t, newSubs)
        })
      )

      return { previousTopics }
    },
    mutationFn: async ({ id }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) return

      const { error } = await supabase.from('subtopics').delete().eq('id', id)

      if (error) throw error
    },
    onError: (_err, _vars, context) => {
      if (context?.previousTopics) {
        queryClient.setQueryData(['syllabus'], context.previousTopics)
      }
    },
    onSettled: () => {
      invalidateIfAuthenticated()
    },
  })

  return {
    ...query,
    setSubtopicDone: setSubtopicDoneMutation.mutateAsync,
    isSettingSubtopicDone: setSubtopicDoneMutation.isPending,
    addSubtopic: addSubtopicMutation.mutateAsync,
    isAddingSubtopic: addSubtopicMutation.isPending,
    updateSubtopic: updateSubtopicMutation.mutateAsync,
    isUpdatingSubtopic: updateSubtopicMutation.isPending,
    deleteSubtopic: deleteSubtopicMutation.mutateAsync,
    isDeletingSubtopic: deleteSubtopicMutation.isPending,
    setTopicDone: setTopicDoneMutation.mutateAsync,
    isSettingTopicDone: setTopicDoneMutation.isPending,
    completeRevision: completeRevisionMutation.mutateAsync,
    isCompletingRevision: completeRevisionMutation.isPending,
    undoRevision: undoRevisionMutation.mutateAsync,
    isUndoingRevision: undoRevisionMutation.isPending,
    addTopic: addTopicMutation.mutateAsync,
    isAddingTopic: addTopicMutation.isPending,
    updateTopic: updateTopicMutation.mutateAsync,
    isUpdatingTopic: updateTopicMutation.isPending,
    deleteTopic: deleteTopicMutation.mutateAsync,
    isDeletingTopic: deleteTopicMutation.isPending,
    deletePaper: deletePaperMutation.mutateAsync,
    isDeletingPaper: deletePaperMutation.isPending,
    importSyllabus: (items: SyllabusUploadItem[]) =>
      importSyllabusMutation.mutateAsync({ items }),
    isImportingSyllabus: importSyllabusMutation.isPending,
  }
}
