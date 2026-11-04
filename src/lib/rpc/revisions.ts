import type { SupabaseClient } from '@supabase/supabase-js'

export async function completeRevisionRpc(
  supabase: SupabaseClient,
  params: { p_topic_id: string }
) {
  return supabase.rpc('complete_revision', params)
}

export async function completeSubtopicRevisionRpc(
  supabase: SupabaseClient,
  params: { p_subtopic_id: string }
) {
  return supabase.rpc('complete_subtopic_revision', params)
}

export async function undoRevisionRpc(
  supabase: SupabaseClient,
  params: { p_topic_id: string }
) {
  return supabase.rpc('undo_revision', params)
}

export async function undoSubtopicRevisionRpc(
  supabase: SupabaseClient,
  params: { p_subtopic_id: string }
) {
  return supabase.rpc('undo_subtopic_revision', params)
}
