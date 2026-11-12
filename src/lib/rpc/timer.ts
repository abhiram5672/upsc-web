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

export interface UpdateTimeLogParams {
  p_id: string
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

export async function updateTimeLogRpc(
  supabase: SupabaseClient,
  params: UpdateTimeLogParams
) {
  // Try RPC first if defined in Supabase
  const { error: rpcError } = await supabase.rpc('update_time_log', {
    p_id: params.p_id,
    p_start: params.p_start,
    p_end: params.p_end,
  })
  if (!rpcError) return { error: null }

  // Fallback to direct time_log row update
  const { error } = await supabase
    .from('time_log')
    .update({
      start_time: params.p_start,
      end_time: params.p_end,
    })
    .eq('id', params.p_id)

  return { error }
}
