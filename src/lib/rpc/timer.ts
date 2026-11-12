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
  // Try standard stop_timer
  const { error: rpcError } = await supabase.rpc('stop_timer', {
    p_log_date: params.p_log_date,
    p_start: params.p_start,
    p_end: params.p_end,
  })
  if (!rpcError) return { error: null }

  // Fallback: insert into time_log and delete from active_timer
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: rpcError }

  const { data: active } = await supabase
    .from('active_timer')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()

  if (active) {
    const { error: insertError } = await supabase.from('time_log').insert({
      user_id: user.id,
      log_date: params.p_log_date,
      subject: active.subject,
      topic: active.topic || '',
      activity: active.activity,
      start_time: params.p_start,
      end_time: params.p_end,
    })
    if (insertError) return { error: insertError }
    await supabase.from('active_timer').delete().eq('user_id', user.id)
  }

  return { error: null }
}

export async function pauseTimerRpc(supabase: SupabaseClient) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: new Error('User not authenticated') }

  const { error } = await supabase
    .from('active_timer')
    .update({ paused_at: new Date().toISOString() })
    .eq('user_id', user.id)

  return { error }
}

export async function resumeTimerRpc(
  supabase: SupabaseClient,
  params?: { start: Date; pausedAt: Date }
) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: new Error('User not authenticated') }

  const pausedDurationMs = params
    ? Math.max(0, Date.now() - params.pausedAt.getTime())
    : 0
  const newStart = params
    ? new Date(params.start.getTime() + pausedDurationMs)
    : new Date()

  const { error } = await supabase
    .from('active_timer')
    .update({
      start_time: newStart.toISOString(),
      paused_at: null,
    })
    .eq('user_id', user.id)

  return { error }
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
