'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import {
  completeRevisionRpc,
  completeSubtopicRevisionRpc,
  undoRevisionRpc,
  undoSubtopicRevisionRpc,
} from '@/lib/rpc/revisions'
import {
  setTopicDoneRpc,
  setSubtopicDoneRpc,
} from '@/lib/rpc/syllabus-mutations'
import { parseAppSettings } from '@/lib/settings'
import { showError } from '@/components/shared/error-message'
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
            if (!s.done && !s.next_due) continue
            anySubAdded = true
            totalCompletedCount++

            const revLog = Array.isArray(s.revision_log) ? s.revision_log.map(String) : []
            const nextDue = s.next_due
              ? String(s.next_due)
              : s.done_on
              ? calculateRevisionNextDue(String(s.done_on), revLog, settings.revisionGaps)
              : null
            if (!nextDue) continue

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
              completedOn: String(s.done_on || nextDue),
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
    onError: (err, _vars, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['revisions_data'], context.previousData)
      }
      showError(err, 'complete revision')
    },
    mutationFn: async ({ topicId, subtopicId }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const todayStr = getKolkataTodayString()

      if (subtopicId) {
        const { error } = await completeSubtopicRevisionRpc(supabase, {
          p_subtopic_id: subtopicId,
        })
        if (error) throw error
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
      queryClient.invalidateQueries({ queryKey: ['revisions_data'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['syllabus'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['todos'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['pts_revisions_due'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['pts_cards'], refetchType: 'all' })
    },
  })

  // 3. Undo revision mutation (handles both subtopics and standalone topics)
  const undoRevisionMutation = useMutation<
    void,
    Error,
    { topicId: string; subtopicId?: string },
    { previousData?: unknown }
  >({
    onMutate: async ({ topicId, subtopicId }) => {
      await queryClient.cancelQueries({ queryKey: ['revisions_data'] })
      const previousData = queryClient.getQueryData(['revisions_data'])
      const targetId = subtopicId || topicId

      queryClient.setQueryData<{
        buckets: RevisionBuckets
        allCompletedCount: number
        gapsCount: number
      }>(['revisions_data'], (old) => {
        if (!old?.buckets) return old

        const matches = (item: RevisionItem) =>
          item.id === targetId || item.topicId === targetId || item.subtopicId === targetId

        const updateOrRemove = (list: RevisionItem[]): RevisionItem[] => {
          return list
            .filter((it) => {
              if (!matches(it)) return true
              return (it.revisionLog || []).length > 1
            })
            .map((it) => {
              if (!matches(it)) return it
              const revLog = (it.revisionLog || []).slice(0, -1)
              return {
                ...it,
                revisionLog: revLog,
                stage: revLog.length,
              }
            })
        }

        return {
          ...old,
          buckets: {
            dueToday: updateOrRemove(old.buckets.dueToday),
            overdue: updateOrRemove(old.buckets.overdue),
            upcoming: updateOrRemove(old.buckets.upcoming),
          },
        }
      })

      return { previousData }
    },
    onError: (err, _vars, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['revisions_data'], context.previousData)
      }
      showError(err, 'undo revision')
    },
    mutationFn: async ({ topicId, subtopicId }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      if (subtopicId) {
        const { data: subData } = await supabase
          .from('subtopics')
          .select('revision_log')
          .eq('id', subtopicId)
          .maybeSingle()

        const revLog = Array.isArray(subData?.revision_log) ? subData.revision_log : []
        if (revLog.length > 0) {
          const { error } = await undoSubtopicRevisionRpc(supabase, {
            p_subtopic_id: subtopicId,
          })
          if (error) throw error
        } else {
          const { error } = await setSubtopicDoneRpc(supabase, {
            p_subtopic_id: subtopicId,
            p_done: false,
          })
          if (error) throw error
        }
      } else {
        const { data: topicData } = await supabase
          .from('topics')
          .select('*')
          .eq('id', topicId)
          .maybeSingle()

        const revLog = Array.isArray(topicData?.revision_log) ? topicData.revision_log : []
        if (revLog.length > 0) {
          let rpcOk = false
          try {
            const { error } = await undoRevisionRpc(supabase, {
              p_topic_id: topicId,
            })
            if (!error) rpcOk = true
          } catch {
            rpcOk = false
          }

          if (!rpcOk && topicData) {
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
        } else {
          const { error } = await setTopicDoneRpc(supabase, {
            p_topic_id: topicId,
            p_done: false,
          })
          if (error) throw error
        }
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['revisions_data'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['syllabus'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['todos'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['pts_revisions_due'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['pts_cards'], refetchType: 'all' })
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
