import type { SupabaseClient } from '@supabase/supabase-js'

export interface StartTimerParams {
  p_activity: 'ca' | 'aw' | 'rev'
  p_subject: string
  p_topic: string
  p_start: string
}

export interface StopTimerParams {
  p_log_date: string
  p_start: string
  p_end: string
}

export async function startTimerRpc(
  supabase: SupabaseClient,
  params: StartTimerParams
) {
  return supabase.rpc('start_timer', params)
}

export async function stopTimerRpc(
  supabase: SupabaseClient,
  params: StopTimerParams
) {
  return supabase.rpc('stop_timer', params)
}
