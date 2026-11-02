import type { SupabaseClient } from '@supabase/supabase-js'

export async function ptsCardsRpc(supabase: SupabaseClient) {
  return supabase.rpc('pts_cards')
}

export async function ptsDashboardRpc(supabase: SupabaseClient) {
  return supabase.rpc('pts_dashboard')
}

export async function ptsRevisionsDueRpc(supabase: SupabaseClient) {
  return supabase.rpc('pts_revisions_due')
}

export async function ptsUpsertTestRpc(
  supabase: SupabaseClient,
  params: Record<string, unknown>
) {
  return supabase.rpc('pts_upsert_test', params)
}

export async function ptsDeleteTestRpc(
  supabase: SupabaseClient,
  params: { p_id: string }
) {
  return supabase.rpc('pts_delete_test', params)
}

export async function ptsSetTestCompletedRpc(
  supabase: SupabaseClient,
  params: { p_id: string; p_completed: boolean }
) {
  return supabase.rpc('pts_set_test_completed', params)
}

export async function ptsAddTopicRpc(
  supabase: SupabaseClient,
  params: { p_test_id: string; p_label: string }
) {
  return supabase.rpc('pts_add_topic', params)
}

export async function ptsEditTopicRpc(
  supabase: SupabaseClient,
  params: { p_id: string; p_label: string }
) {
  return supabase.rpc('pts_edit_topic', params)
}

export async function ptsDeleteTopicRpc(
  supabase: SupabaseClient,
  params: { p_id: string }
) {
  return supabase.rpc('pts_delete_topic', params)
}

export async function ptsSetTopicDoneRpc(
  supabase: SupabaseClient,
  params: { p_id: string; p_done: boolean }
) {
  return supabase.rpc('pts_set_topic_done', params)
}

export async function ptsCompleteRevisionRpc(
  supabase: SupabaseClient,
  params: { p_topic_id: string }
) {
  return supabase.rpc('pts_complete_revision', params)
}

export async function ptsUndoRevisionRpc(
  supabase: SupabaseClient,
  params: { p_topic_id: string }
) {
  return supabase.rpc('pts_undo_revision', params)
}
