'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import {
  completeRevisionRpc,
  completeSubtopicRevisionRpc,
  undoRevisionRpc,
  undoSubtopicRevisionRpc,
} from '@/lib/rpc/revisions'
import { parseAppSettings } from '@/lib/settings'
import {
  bucketRevisions,
  calculateRevisionNextDue,
  type RevisionItem,
  type RevisionBuckets,
} from '@/lib/revisions'
import { getKolkataTodayString } from '@/lib/kolkata-date'

export function useRevisionsData() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  // 1. Fetch topics and settings to build revision queues (including subtopics)
  const query = useQuery<{
    buckets: RevisionBuckets
    allCompletedCount: number
    gapsCount: number
  }>({
    queryKey: ['revisions_data'],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        // Sample data for preview mode
        const demoTopics: RevisionItem[] = [
          {
            id: 'sub-1',
            topicId: 'top-1',
            subtopicId: 'sub-1',
            isSubtopic: true,
            title: 'Basic Structure Doctrine & 42nd Amendment',
            topic: 'Preamble and Basic Structure',
            paper: 'GS 2',
            subject: 'Polity',
            archived: false,
            completedOn: '2026-10-25',
            revisionLog: ['2026-10-26'],
            nextDue: '2026-10-29',
            stage: 1,
          },
          {
            id: 'sub-2',
            topicId: 'top-2',
            subtopicId: 'sub-2',
            isSubtopic: true,
            title: 'Revolt of 1857 & Leadership',
            topic: 'Modern History Revolts',
            paper: 'GS 1',
            subject: 'Modern History',
            archived: false,
            completedOn: '2026-10-31',
            revisionLog: [],
            nextDue: '2026-11-01',
            stage: 0,
          },
          {
            id: 'top-3',
            topicId: 'top-3',
            isSubtopic: false,
            title: 'Fiscal Deficit & FRBM Targets',
            topic: 'Fiscal Deficit & FRBM Targets',
            paper: 'GS 3',
            subject: 'Economy',
            archived: false,
            completedOn: '2026-10-30',
            revisionLog: ['2026-10-31'],
            nextDue: '2026-11-05',
            stage: 1,
          },
        ]
        const buckets = bucketRevisions(demoTopics, 3)
        return {
          buckets,
          allCompletedCount: demoTopics.length,
          gapsCount: 3,
        }
      }

      const [settingsRes, topicsRes] = await Promise.all([
        supabase
          .from('settings')
          .select('revision_gaps, pts_revision_gaps, mandatory_rules')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('topics')
          .select('id, paper, subject, topic, archived, completed_on, revision_log, next_due, manual_done, subtopics(*)')
          .eq('user_id', user.id)
          .order('created_at'),
      ])

      if (topicsRes.error) throw topicsRes.error

      const settings = parseAppSettings(settingsRes.data as Record<string, unknown> | null)
      const rawTopics = (topicsRes.data || []) as Record<string, unknown>[]

      const revisionItems: RevisionItem[] = []
      let totalCompletedCount = 0

      for (const t of rawTopics) {
        if (t.archived) continue

        const topicId = String(t.id)
        const paper = String(t.paper || '')
        const subject = String(t.subject || '')
        const topicTitle = String(t.topic || '')
        const rawSubs = Array.isArray(t.subtopics) ? t.subtopics : []

        if (rawSubs.length > 0) {
          // Topic has subtopics: revisions are scheduled per completed subtopic separately
          let anySubAdded = false
          for (const s of rawSubs as Record<string, unknown>[]) {
            if (!s.done || !s.done_on) continue
            anySubAdded = true
            totalCompletedCount++

            const revLog = Array.isArray(s.revision_log) ? s.revision_log.map(String) : []
            const nextDue = s.next_due
              ? String(s.next_due)
              : calculateRevisionNextDue(String(s.done_on), revLog, settings.revisionGaps)

            revisionItems.push({
              id: String(s.id),
              topicId,
              subtopicId: String(s.id),
              isSubtopic: true,
              title: String(s.name || ''),
              topic: topicTitle,
              paper,
              subject,
              archived: false,
              completedOn: String(s.done_on),
              revisionLog: revLog,
              nextDue,
              stage: revLog.length,
            })
          }

          // If no completed subtopics were added, but parent topic has completed_on
          if (!anySubAdded && t.completed_on) {
            totalCompletedCount++
            const revLog = Array.isArray(t.revision_log) ? t.revision_log.map(String) : []
            const nextDue = t.next_due
              ? String(t.next_due)
              : calculateRevisionNextDue(String(t.completed_on), revLog, settings.revisionGaps)

            revisionItems.push({
              id: topicId,
              topicId,
              isSubtopic: false,
              title: topicTitle,
              topic: topicTitle,
              paper,
              subject,
              archived: false,
              completedOn: String(t.completed_on),
              revisionLog: revLog,
              nextDue,
              manualDone: Boolean(t.manual_done),
              stage: revLog.length,
            })
          }
        } else {
          // Standalone topic without subtopics: revision scheduled for topic itself
          if (t.completed_on) {
            totalCompletedCount++
            const revLog = Array.isArray(t.revision_log) ? t.revision_log.map(String) : []
            const nextDue = t.next_due
              ? String(t.next_due)
              : calculateRevisionNextDue(String(t.completed_on), revLog, settings.revisionGaps)

            revisionItems.push({
              id: topicId,
              topicId,
              isSubtopic: false,
              title: topicTitle,
              topic: topicTitle,
              paper,
              subject,
              archived: false,
              completedOn: String(t.completed_on),
              revisionLog: revLog,
              nextDue,
              manualDone: Boolean(t.manual_done),
              stage: revLog.length,
            })
          }
        }
      }

      const buckets = bucketRevisions(revisionItems, settings.revisionGaps.length)

      return {
        buckets,
        allCompletedCount: totalCompletedCount,
        gapsCount: settings.revisionGaps.length,
      }
    },
  })

  // 2. Complete revision mutation (handles both subtopics and standalone topics)
  const completeRevisionMutation = useMutation<
    void,
    Error,
    { topicId: string; subtopicId?: string },
    { previousData?: unknown }
  >({
    onMutate: async ({ topicId, subtopicId }) => {
      await queryClient.cancelQueries({ queryKey: ['revisions_data'] })
      const previousData = queryClient.getQueryData(['revisions_data'])
      const targetId = subtopicId || topicId
      const todayStr = getKolkataTodayString()

      queryClient.setQueryData<{
        buckets: RevisionBuckets
        allCompletedCount: number
        gapsCount: number
      }>(['revisions_data'], (old) => {
        if (!old?.buckets) return old

        const updateItem = (item: RevisionItem): RevisionItem => {
          const revLog = [...(item.revisionLog || []), todayStr]
          return {
            ...item,
            revisionLog: revLog,
            stage: revLog.length,
          }
        }

        const matches = (item: RevisionItem) =>
          item.id === targetId || item.topicId === targetId || item.subtopicId === targetId

        return {
          ...old,
          buckets: {
            dueToday: old.buckets.dueToday.map((it) => (matches(it) ? updateItem(it) : it)),
            overdue: old.buckets.overdue.map((it) => (matches(it) ? updateItem(it) : it)),
            upcoming: old.buckets.upcoming.map((it) => (matches(it) ? updateItem(it) : it)),
          },
        }
      })

      return { previousData }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['revisions_data'], context.previousData)
      }
    },
    mutationFn: async ({ topicId, subtopicId }) => {
      const todayStr = getKolkataTodayString()

      if (subtopicId) {
        let rpcOk = false
        try {
          const { error } = await completeSubtopicRevisionRpc(supabase, {
            p_subtopic_id: subtopicId,
          })
          if (!error) rpcOk = true
        } catch {
          rpcOk = false
        }

        // Direct fallback if RPC is not installed or fails
        if (!rpcOk) {
          const { data: subData } = await supabase
            .from('subtopics')
            .select('*')
            .eq('id', subtopicId)
            .maybeSingle()

          if (subData) {
            const hasSubRev = 'revision_log' in (subData as any) || 'next_due' in (subData as any)
            if (hasSubRev) {
              const revLog = Array.isArray((subData as any).revision_log)
                ? (subData as any).revision_log.map(String)
                : []
              const newRevLog = [...revLog, todayStr]
              const settingsRes = await supabase
                .from('settings')
                .select('revision_gaps')
                .maybeSingle()
              const gaps = settingsRes?.data?.revision_gaps || [1, 7, 30]
              const nextDue = calculateRevisionNextDue(
                (subData as any).done_on || todayStr,
                newRevLog,
                gaps
              )

              const { error: updErr } = await supabase
                .from('subtopics')
                .update({
                  revision_log: newRevLog,
                  next_due: nextDue,
                })
                .eq('id', subtopicId)
              if (updErr) throw updErr
            } else {
              // Subtopic revision columns do not exist in DB yet: complete revision on topic
              await completeRevisionRpc(supabase, { p_topic_id: topicId })
            }
          }
        }
      } else {
        let rpcOk = false
        try {
          const { error } = await completeRevisionRpc(supabase, {
            p_topic_id: topicId,
          })
          if (!error) rpcOk = true
        } catch {
          rpcOk = false
        }

        if (!rpcOk) {
          const { data: topicData } = await supabase
            .from('topics')
            .select('*')
            .eq('id', topicId)
            .maybeSingle()

          if (topicData) {
            const revLog = Array.isArray(topicData.revision_log)
              ? topicData.revision_log.map(String)
              : []
            const newRevLog = [...revLog, todayStr]
            const settingsRes = await supabase
              .from('settings')
              .select('revision_gaps')
              .maybeSingle()
            const gaps = settingsRes?.data?.revision_gaps || [1, 7, 30]
            const nextDue = calculateRevisionNextDue(
              topicData.completed_on || todayStr,
              newRevLog,
              gaps
            )

            const { error: updErr } = await supabase
              .from('topics')
              .update({
                revision_log: newRevLog,
                next_due: nextDue,
                updated_at: new Date().toISOString(),
              })
              .eq('id', topicId)
            if (updErr) throw updErr
          }
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['revisions_data'] })
      queryClient.invalidateQueries({ queryKey: ['syllabus'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 3. Undo revision mutation (handles both subtopics and standalone topics)
  const undoRevisionMutation = useMutation<
    void,
    Error,
    { topicId: string; subtopicId?: string }
  >({
    mutationFn: async ({ topicId, subtopicId }) => {
      if (subtopicId) {
        let rpcOk = false
        try {
          const { error } = await undoSubtopicRevisionRpc(supabase, {
            p_subtopic_id: subtopicId,
          })
          if (!error) rpcOk = true
        } catch {
          rpcOk = false
        }

        if (!rpcOk) {
          const { data: subData } = await supabase
            .from('subtopics')
            .select('*')
            .eq('id', subtopicId)
            .maybeSingle()

          if (
            subData &&
            'revision_log' in (subData as any) &&
            Array.isArray((subData as any).revision_log) &&
            (subData as any).revision_log.length > 0
          ) {
            const newRevLog = (subData as any).revision_log.slice(0, -1).map(String)
            const settingsRes = await supabase
              .from('settings')
              .select('revision_gaps')
              .maybeSingle()
            const gaps = settingsRes?.data?.revision_gaps || [1, 7, 30]
            const nextDue = calculateRevisionNextDue(
              (subData as any).done_on,
              newRevLog,
              gaps
            )

            const { error: updErr } = await supabase
              .from('subtopics')
              .update({
                revision_log: newRevLog,
                next_due: nextDue,
              })
              .eq('id', subtopicId)
            if (updErr) throw updErr
          } else {
            await undoRevisionRpc(supabase, { p_topic_id: topicId })
          }
        }
      } else {
        let rpcOk = false
        try {
          const { error } = await undoRevisionRpc(supabase, {
            p_topic_id: topicId,
          })
          if (!error) rpcOk = true
        } catch {
          rpcOk = false
        }

        if (!rpcOk) {
          const { data: topicData } = await supabase
            .from('topics')
            .select('*')
            .eq('id', topicId)
            .maybeSingle()

          if (topicData && Array.isArray(topicData.revision_log) && topicData.revision_log.length > 0) {
            const newRevLog = topicData.revision_log.slice(0, -1).map(String)
            const settingsRes = await supabase
              .from('settings')
              .select('revision_gaps')
              .maybeSingle()
            const gaps = settingsRes?.data?.revision_gaps || [1, 7, 30]
            const nextDue = calculateRevisionNextDue(
              topicData.completed_on,
              newRevLog,
              gaps
            )

            const { error: updErr } = await supabase
              .from('topics')
              .update({
                revision_log: newRevLog,
                next_due: nextDue,
                updated_at: new Date().toISOString(),
              })
              .eq('id', topicId)
            if (updErr) throw updErr
          }
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['revisions_data'] })
      queryClient.invalidateQueries({ queryKey: ['syllabus'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  return {
    ...query,
    buckets: query.data?.buckets || { overdue: [], dueToday: [], upcoming: [] },
    allCompletedCount: query.data?.allCompletedCount || 0,
    gapsCount: query.data?.gapsCount || 3,
    completeRevision: completeRevisionMutation.mutateAsync,
    isCompleting: completeRevisionMutation.isPending,
    undoRevision: undoRevisionMutation.mutateAsync,
    isUndoing: undoRevisionMutation.isPending,
  }
}
