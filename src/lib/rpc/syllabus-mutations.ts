import type { SupabaseClient } from '@supabase/supabase-js'

export async function setSubtopicDoneRpc(
  supabase: SupabaseClient,
  params: { p_subtopic_id: string; p_done: boolean }
) {
  return supabase.rpc('set_subtopic_done', params)
}

export async function setTopicDoneRpc(
  supabase: SupabaseClient,
  params: { p_topic_id: string; p_done: boolean }
) {
  return supabase.rpc('set_topic_done', params)
}
