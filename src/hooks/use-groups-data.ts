'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import {
  myGroupsRpc,
  createGroupRpc,
  joinGroupByCodeRpc,
  leaveGroupRpc,
  groupLiveStatusRpc,
  groupLeaderboardRpc,
} from '@/lib/rpc/groups'

export interface StudyGroup {
  id: string
  name: string
  invite_code: string
  role: 'admin' | 'member'
  member_count: number
}

export interface LiveMemberStatus {
  user_id: string
  display_name: string
  is_studying: boolean
  activity?: string | null
  subject?: string | null
  started_at?: string | null
}

export interface LeaderboardEntry {
  user_id: string
  display_name: string
  total_seconds: number
  is_me: boolean
}

export const DEMO_GROUPS: StudyGroup[] = [
  {
    id: 'grp-1',
    name: 'UPSC CSE 2027 Aspirants Circle',
    invite_code: 'A9B8C7D6',
    role: 'admin',
    member_count: 5,
  },
  {
    id: 'grp-2',
    name: 'Daily Answer Writing Club',
    invite_code: 'E5F4G3H2',
    role: 'member',
    member_count: 12,
  },
]

export function useGroupsData() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  // 1. Fetch user groups via my_groups RPC
  const groupsQuery = useQuery<StudyGroup[]>({
    queryKey: ['my_groups'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return DEMO_GROUPS

      const { data, error } = await myGroupsRpc(supabase)
      if (error) throw error
      if (!data || data.length === 0) return []

      return data.map((g: Record<string, unknown>) => ({
        id: String(g.id),
        name: String(g.name),
        invite_code: String(g.invite_code),
        role: (g.role as 'admin' | 'member') || 'member',
        member_count: Number(g.member_count) || 1,
      }))
    },
  })

  // 2. Create group mutation
  const createGroupMutation = useMutation<void, Error, { name: string }>({
    mutationFn: async ({ name }) => {
      const { error } = await createGroupRpc(supabase, { p_name: name.trim() })
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my_groups'] })
    },
  })

  // 3. Join group mutation
  const joinGroupMutation = useMutation<void, Error, { code: string }>({
    mutationFn: async ({ code }) => {
      const { error } = await joinGroupByCodeRpc(supabase, { p_code: code.trim() })
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my_groups'] })
    },
  })

  // 4. Leave group mutation
  const leaveGroupMutation = useMutation<void, Error, { groupId: string }>({
    mutationFn: async ({ groupId }) => {
      const { error } = await leaveGroupRpc(supabase, { p_group_id: groupId })
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my_groups'] })
    },
  })

  return {
    groups: groupsQuery.data || [],
    isLoading: groupsQuery.isLoading,
    isError: groupsQuery.isError,
    error: groupsQuery.error,
    refetch: groupsQuery.refetch,
    createGroup: createGroupMutation.mutateAsync,
    isCreating: createGroupMutation.isPending,
    joinGroup: joinGroupMutation.mutateAsync,
    isJoining: joinGroupMutation.isPending,
    leaveGroup: leaveGroupMutation.mutateAsync,
  }
}

export function useGroupDetail(groupId: string | null, range: 'daily' | 'weekly' | 'monthly') {
  const supabase = createClient()
  const todayStr = getKolkataTodayString()

  // Calculate start & end dates based on range
  const now = new Date()
  let startDate = todayStr
  if (range === 'weekly') {
    const d = new Date(now)
    const day = d.getDay()
    const diff = d.getDate() - day + (day === 0 ? -6 : 1)
    d.setDate(diff)
    startDate = d.toISOString().split('T')[0]
  } else if (range === 'monthly') {
    startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  }

  // Live status
  const liveQuery = useQuery<LiveMemberStatus[]>({
    queryKey: ['group_live_status', groupId],
    enabled: Boolean(groupId),
    refetchInterval: 15000,
    queryFn: async () => {
      if (!groupId) return []
      const { data, error } = await groupLiveStatusRpc(supabase, { p_group_id: groupId })
      if (error) return []
      return (data || []).map((m: Record<string, unknown>) => ({
        user_id: String(m.user_id),
        display_name: String(m.display_name || 'Aspirant'),
        is_studying: Boolean(m.is_studying),
        activity: m.activity ? String(m.activity) : null,
        subject: m.subject ? String(m.subject) : null,
        started_at: m.started_at ? String(m.started_at) : null,
      }))
    },
  })

  // Leaderboard
  const leaderboardQuery = useQuery<LeaderboardEntry[]>({
    queryKey: ['group_leaderboard', groupId, range],
    enabled: Boolean(groupId),
    queryFn: async () => {
      if (!groupId) return []
      const { data, error } = await groupLeaderboardRpc(supabase, {
        p_group_id: groupId,
        p_start: startDate,
        p_end: todayStr,
      })
      if (error) return []
      return (data || []).map((m: Record<string, unknown>) => ({
        user_id: String(m.user_id),
        display_name: String(m.display_name || 'Aspirant'),
        total_seconds: Number(m.total_seconds) || 0,
        is_me: Boolean(m.is_me),
      }))
    },
  })

  return {
    liveMembers: liveQuery.data || [],
    leaderboard: leaderboardQuery.data || [],
    isLoading: liveQuery.isLoading || leaderboardQuery.isLoading,
  }
}
