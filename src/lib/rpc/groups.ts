import type { SupabaseClient } from '@supabase/supabase-js'

export async function myGroupsRpc(supabase: SupabaseClient) {
  return supabase.rpc('my_groups')
}

export async function createGroupRpc(
  supabase: SupabaseClient,
  params: { p_name: string }
) {
  return supabase.rpc('create_group', params)
}

export async function joinGroupByCodeRpc(
  supabase: SupabaseClient,
  params: { p_code: string }
) {
  return supabase.rpc('join_group_by_code', params)
}

export async function leaveGroupRpc(
  supabase: SupabaseClient,
  params: { p_group_id: string }
) {
  return supabase.rpc('leave_group', params)
}

export async function groupLiveStatusRpc(
  supabase: SupabaseClient,
  params: { p_group_id: string }
) {
  return supabase.rpc('group_live_status', params)
}

export async function groupLeaderboardRpc(
  supabase: SupabaseClient,
  params: { p_group_id: string; p_start: string; p_end: string }
) {
  return supabase.rpc('group_leaderboard', params)
}
