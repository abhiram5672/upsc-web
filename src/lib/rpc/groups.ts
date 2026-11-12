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

export async function deleteGroupRpc(
  supabase: SupabaseClient,
  params: { p_group_id: string }
) {
  // Try RPC first
  const { error: rpcError } = await supabase.rpc('delete_group', params)
  if (!rpcError) return { error: null }

  // Fallback: direct table deletion
  await supabase
    .from('group_members')
    .delete()
    .eq('group_id', params.p_group_id)

  const { error: groupError } = await supabase
    .from('groups')
    .delete()
    .eq('id', params.p_group_id)

  return { error: groupError }
}

export async function updateGroupNameRpc(
  supabase: SupabaseClient,
  params: { p_group_id: string; p_name: string }
) {
  // Try RPC first
  const { error: rpcError } = await supabase.rpc('update_group_name', params)
  if (!rpcError) return { error: null }

  // Fallback: direct table update
  const { error: groupError } = await supabase
    .from('groups')
    .update({ name: params.p_name })
    .eq('id', params.p_group_id)

  return { error: groupError }
}

export async function groupLiveStatusRpc(
  supabase: SupabaseClient,
  params: { p_group_id: string }
) {
  return supabase.rpc('group_members_status', params)
}

export async function groupLeaderboardRpc(
  supabase: SupabaseClient,
  params: { p_group_id: string; p_start: string; p_end: string }
) {
  return supabase.rpc('group_leaderboard', params)
}
