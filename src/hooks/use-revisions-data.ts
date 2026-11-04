'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { completeRevisionRpc, undoRevisionRpc } from '@/lib/rpc/revisions'
import { parseAppSettings, DEFAULT_APP_SETTINGS } from '@/lib/settings'
import { bucketRevisions, daysOverdue, type TopicItem, type RevisionBuckets } from '@/lib/revisions'

export function useRevisionsData() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  // 1. Fetch topics and settings to build revision queues
  const query = useQuery<{
    buckets: RevisionBuckets
    allCompletedCount: number
    gapsCount: number
  }>({
    queryKey: ['revisions_data'],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        // Sample data for preview mode
        const demoTopics: TopicItem[] = [
          {
            id: 'rev-1',
            paper: 'GS 2',
            subject: 'Polity',
            topic: 'Preamble and Basic Structure',
            archived: false,
            completedOn: '2026-10-25',
            revisionLog: ['2026-10-26'],
            nextDue: '2026-10-29',
            manualDone: true,
            stage: 1,
          },
          {
            id: 'rev-2',
            paper: 'GS 1',
            subject: 'Modern History',
            topic: 'Revolt of 1857 & Leadership',
            archived: false,
            completedOn: '2026-10-31',
            revisionLog: [],
            nextDue: '2026-11-01',
            manualDone: true,
            stage: 0,
          },
          {
            id: 'rev-3',
            paper: 'GS 3',
            subject: 'Economy',
            topic: 'Fiscal Deficit & FRBM Targets',
            archived: false,
            completedOn: '2026-10-30',
            revisionLog: ['2026-10-31'],
            nextDue: '2026-11-05',
            manualDone: true,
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
        supabase.from('settings').select('revision_gaps, pts_revision_gaps, mandatory_rules').eq('user_id', user.id).maybeSingle(),
        supabase.from('topics').select('id, paper, subject, topic, archived, completed_on, revision_log, next_due, manual_done').eq('user_id', user.id).order('created_at'),
      ])

      if (topicsRes.error) throw topicsRes.error

      const settings = parseAppSettings(settingsRes.data as Record<string, unknown> | null)
      const rawTopics = (topicsRes.data || []) as Record<string, unknown>[]

      const topics: TopicItem[] = rawTopics.map((t) => ({
        id: String(t.id),
        paper: String(t.paper || ''),
        subject: String(t.subject || ''),
        topic: String(t.topic || ''),
        archived: Boolean(t.archived),
        completedOn: t.completed_on ? String(t.completed_on) : null,
        revisionLog: Array.isArray(t.revision_log) ? t.revision_log.map(String) : [],
        nextDue: t.next_due ? String(t.next_due) : null,
        manualDone: Boolean(t.manual_done),
        stage: Array.isArray(t.revision_log) ? t.revision_log.length : 0,
      }))

      const buckets = bucketRevisions(topics, settings.revisionGaps.length)
      const allCompletedCount = topics.filter((t) => !t.archived && t.completedOn != null).length

      return {
        buckets,
        allCompletedCount,
        gapsCount: settings.revisionGaps.length,
      }
    },
  })

  // 2. Complete revision mutation (calls RPC complete_revision)
  const completeRevisionMutation = useMutation<void, Error, { topicId: string }>({
    mutationFn: async ({ topicId }) => {
      const { error } = await completeRevisionRpc(supabase, { p_topic_id: topicId })
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['revisions_data'] })
      queryClient.invalidateQueries({ queryKey: ['syllabus'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // 3. Undo revision mutation (calls RPC undo_revision)
  const undoRevisionMutation = useMutation<void, Error, { topicId: string }>({
    mutationFn: async ({ topicId }) => {
      const { error } = await undoRevisionRpc(supabase, { p_topic_id: topicId })
      if (error) throw error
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
