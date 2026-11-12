'use client'

import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { getKolkataLeaderboardRanges } from '@/lib/kolkata-date'
import {
  myGroupsRpc,
  createGroupRpc,
  joinGroupByCodeRpc,
  leaveGroupRpc,
  deleteGroupRpc,
  updateGroupNameRpc,
  groupLiveStatusRpc,
  groupLeaderboardRpc,
} from '@/lib/rpc/groups'

export interface StudyGroup {
  id: string
  name: string
  invite_code: string
  role: 'admin' | 'member'
  member_count: number
  admin_id?: string
  created_by?: string
}

export interface LiveMemberStatus {
  user_id: string
  display_name: string
  avatar_id?: number | null
  is_studying: boolean
  is_paused?: boolean
  activity?: string | null
  subject?: string | null
  started_at?: string | null
}

export interface LeaderboardEntry {
  user_id: string
  display_name: string
  avatar_id?: number | null
  total_seconds: number
  is_me: boolean
}

export const DEMO_GROUPS: StudyGroup[] = []

export const DEMO_MEMBERS: LiveMemberStatus[] = [
  {
    user_id: 'demo-user-1',
    display_name: 'Priya Sharma',
    avatar_id: 1,
    is_studying: true,
    is_paused: false,
    activity: 'rev',
    subject: 'Modern History',
    started_at: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
  },
  {
    user_id: 'demo-user-2',
    display_name: 'Rahul Verma',
    avatar_id: 2,
    is_studying: true,
    is_paused: true,
    activity: 'aw',
    subject: 'Polity GS-II',
    started_at: null,
  },
  {
    user_id: 'demo-user-me',
    display_name: 'Abhiram',
    avatar_id: 3,
    is_studying: false,
    is_paused: false,
    activity: null,
    subject: null,
    started_at: null,
  },
]

export const DEMO_LEADERBOARDS: Record<'daily' | 'weekly' | 'monthly', LeaderboardEntry[]> = {
  daily: [
    {
      user_id: 'demo-user-1',
      display_name: 'Priya Sharma',
      avatar_id: 1,
      total_seconds: 7500, // 2h 5m
      is_me: false,
    },
    {
      user_id: 'demo-user-me',
      display_name: 'Abhiram',
      avatar_id: 3,
      total_seconds: 4500, // 1h 15m
      is_me: true,
    },
    {
      user_id: 'demo-user-2',
      display_name: 'Rahul Verma',
      avatar_id: 2,
      total_seconds: 1800, // 0h 30m
      is_me: false,
    },
  ],
  weekly: [
    {
      user_id: 'demo-user-1',
      display_name: 'Priya Sharma',
      avatar_id: 1,
      total_seconds: 37800, // 10h 30m
      is_me: false,
    },
    {
      user_id: 'demo-user-me',
      display_name: 'Abhiram',
      avatar_id: 3,
      total_seconds: 28800, // 8h 0m
      is_me: true,
    },
    {
      user_id: 'demo-user-2',
      display_name: 'Rahul Verma',
      avatar_id: 2,
      total_seconds: 16200, // 4h 30m
      is_me: false,
    },
  ],
  monthly: [
    {
      user_id: 'demo-user-1',
      display_name: 'Priya Sharma',
      avatar_id: 1,
      total_seconds: 154800, // 43h 0m
      is_me: false,
    },
    {
      user_id: 'demo-user-me',
      display_name: 'Abhiram',
      avatar_id: 3,
      total_seconds: 115200, // 32h 0m
      is_me: true,
    },
    {
      user_id: 'demo-user-2',
      display_name: 'Rahul Verma',
      avatar_id: 2,
      total_seconds: 75600, // 21h 0m
      is_me: false,
    },
  ],
}

export function useGroupsData() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  // 1. Fetch user groups via my_groups RPC
  const groupsQuery = useQuery<StudyGroup[]>({
    queryKey: ['my_groups'],
    staleTime: 60000,
    gcTime: 5 * 60 * 1000,
    queryFn: async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.user) return []

      const { data, error } = await myGroupsRpc(supabase)
      if (error) throw error
      if (!data || data.length === 0) return []

      return data.map((g: Record<string, unknown>) => ({
        id: String(g.id),
        name: String(g.name),
        invite_code: String(g.invite_code),
        role: (g.role as 'admin' | 'member') || 'member',
        member_count: Number(g.member_count) || 1,
        admin_id: g.admin_id ? String(g.admin_id) : (g.created_by ? String(g.created_by) : undefined),
        created_by: g.created_by ? String(g.created_by) : undefined,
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

  // 5. Delete group mutation
  const deleteGroupMutation = useMutation<void, Error, { groupId: string }>({
    mutationFn: async ({ groupId }) => {
      const { error } = await deleteGroupRpc(supabase, { p_group_id: groupId })
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my_groups'] })
    },
  })

  // 6. Update group name mutation (with optimistic update)
  const updateGroupNameMutation = useMutation<
    void,
    Error,
    { groupId: string; name: string },
    { previousGroups?: StudyGroup[] }
  >({
    mutationFn: async ({ groupId, name }) => {
      const { error } = await updateGroupNameRpc(supabase, {
        p_group_id: groupId,
        p_name: name.trim(),
      })
      if (error) throw error
    },
    onMutate: async ({ groupId, name }) => {
      await queryClient.cancelQueries({ queryKey: ['my_groups'] })
      const previousGroups = queryClient.getQueryData<StudyGroup[]>(['my_groups'])
      if (previousGroups) {
        queryClient.setQueryData<StudyGroup[]>(['my_groups'], (old) =>
          old?.map((g) => (g.id === groupId ? { ...g, name: name.trim() } : g))
        )
      }
      return { previousGroups }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousGroups) {
        queryClient.setQueryData(['my_groups'], context.previousGroups)
      }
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
    deleteGroup: deleteGroupMutation.mutateAsync,
    isDeleting: deleteGroupMutation.isPending,
    updateGroupName: updateGroupNameMutation.mutateAsync,
    isUpdatingName: updateGroupNameMutation.isPending,
  }
}

export function useGroupDetail(groupId: string | null, range: 'daily' | 'weekly' | 'monthly') {
  const supabase = createClient()
  const ranges = useMemo(() => getKolkataLeaderboardRanges(), [])
  const activeRange = ranges[range]

  // Live status (refreshed every 15 seconds)
  const liveQuery = useQuery<LiveMemberStatus[]>({
    queryKey: ['group_live_status', groupId],
    enabled: Boolean(groupId),
    refetchInterval: 15000,
    staleTime: 15000,
    gcTime: 5 * 60 * 1000,
    queryFn: async () => {
      if (!groupId) return []
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.user || groupId.startsWith('grp-')) {
        return DEMO_MEMBERS
      }

      const { data, error } = await groupLiveStatusRpc(supabase, { p_group_id: groupId })
      if (error) throw error
      if (!data || !Array.isArray(data)) return []

      return data.map((m: Record<string, unknown>) => ({
        user_id: String(m.user_id),
        display_name: String(m.display_name || 'Aspirant'),
        avatar_id: m.avatar_id != null ? Number(m.avatar_id) : null,
        is_studying: Boolean(m.is_studying),
        is_paused: Boolean(m.is_paused),
        activity: null,
        subject: null,
        started_at: m.started_at ? String(m.started_at) : null,
      }))
    },
  })

  // Daily leaderboard (only fetched separately when active tab is weekly/monthly)
  const dailyQuery = useQuery<LeaderboardEntry[]>({
    queryKey: ['group_leaderboard', groupId, 'daily', ranges.daily.start],
    enabled: Boolean(groupId) && range !== 'daily',
    staleTime: 60000,
    gcTime: 5 * 60 * 1000,
    queryFn: async () => {
      if (!groupId) return []
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.user || groupId.startsWith('grp-')) {
        return DEMO_LEADERBOARDS.daily
      }

      const { data, error } = await groupLeaderboardRpc(supabase, {
        p_group_id: groupId,
        p_start: ranges.daily.start,
        p_end: ranges.daily.end,
      })
      if (error) throw error
      if (!data || !Array.isArray(data)) return []

      return data.map((m: Record<string, unknown>) => ({
        user_id: String(m.user_id),
        display_name: String(m.display_name || 'Aspirant'),
        avatar_id: m.avatar_id != null ? Number(m.avatar_id) : null,
        total_seconds: Number(m.total_seconds) || 0,
        is_me: Boolean(m.is_me),
      }))
    },
  })

  // Active tab leaderboard (Daily, Weekly, or Monthly)
  const leaderboardQuery = useQuery<LeaderboardEntry[]>({
    queryKey: ['group_leaderboard', groupId, range, activeRange.start, activeRange.end],
    enabled: Boolean(groupId),
    staleTime: 60000,
    gcTime: 5 * 60 * 1000,
    queryFn: async () => {
      if (!groupId) return []
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.user || groupId.startsWith('grp-')) {
        return DEMO_LEADERBOARDS[range]
      }

      const { data, error } = await groupLeaderboardRpc(supabase, {
        p_group_id: groupId,
        p_start: activeRange.start,
        p_end: activeRange.end,
      })
      if (error) throw error
      if (!data || !Array.isArray(data)) return []

      return data.map((m: Record<string, unknown>) => ({
        user_id: String(m.user_id),
        display_name: String(m.display_name || 'Aspirant'),
        avatar_id: m.avatar_id != null ? Number(m.avatar_id) : null,
        total_seconds: Number(m.total_seconds) || 0,
        is_me: Boolean(m.is_me),
      }))
    },
  })

  // Map of daily studied seconds per user_id
  const dailySecondsMap = useMemo(() => {
    const map: Record<string, number> = {}
    const entries = range === 'daily' ? leaderboardQuery.data : dailyQuery.data
    entries?.forEach((e) => {
      map[e.user_id] = e.total_seconds
    })
    return map
  }, [range, leaderboardQuery.data, dailyQuery.data])

  return {
    liveMembers: liveQuery.data || [],
    leaderboard: leaderboardQuery.data || [],
    dailySecondsMap,
    isLoading: liveQuery.isLoading || leaderboardQuery.isLoading,
    isError: liveQuery.isError || leaderboardQuery.isError,
    error: liveQuery.error || leaderboardQuery.error,
    refetch: () => {
      liveQuery.refetch()
      if (range !== 'daily') {
        dailyQuery.refetch()
      }
      leaderboardQuery.refetch()
    },
  }
}
