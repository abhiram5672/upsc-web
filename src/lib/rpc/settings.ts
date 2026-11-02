import type { SupabaseClient } from '@supabase/supabase-js'
import type { MandatoryRule } from '@/lib/settings'

export async function fetchUserSettings(supabase: SupabaseClient, userId: string) {
  return supabase
    .from('settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
}

export async function updateUserSettings(
  supabase: SupabaseClient,
  params: {
    user_id: string
    revision_gaps: number[]
    pts_revision_gaps?: number[]
    mandatory_rules?: MandatoryRule[] | unknown[]
  }
) {
  const payload: Record<string, unknown> = {
    user_id: params.user_id,
    revision_gaps: params.revision_gaps,
    updated_at: new Date().toISOString(),
  }
  if (params.pts_revision_gaps !== undefined) {
    payload.pts_revision_gaps = params.pts_revision_gaps
  }
  if (params.mandatory_rules !== undefined) {
    payload.mandatory_rules = params.mandatory_rules
  }
  return supabase.from('settings').upsert(payload)
}
