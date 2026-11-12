import type { SupabaseClient } from '@supabase/supabase-js'
import type { MandatoryRule, MandatoryRuleLabels, StudySection } from '@/lib/settings'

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
    notifications_enabled?: boolean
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
  if (params.notifications_enabled !== undefined) {
    payload.notifications_enabled = params.notifications_enabled
  }
  return supabase.from('settings').upsert(payload)
}

export interface MandatoryRuleDbItem {
  from_hours: number
  ca: number
  aw: number
  rev: number
  labels?: MandatoryRuleLabels
  sections?: StudySection[]
  [key: string]: unknown
}

export async function updateMandatoryRules(
  supabase: SupabaseClient,
  userId: string,
  rules: MandatoryRuleDbItem[],
  labels?: MandatoryRuleLabels,
  sections?: StudySection[]
) {
  const rulesToSave = rules.map((r, i) => {
    if (i === 0) {
      return {
        ...r,
        ...(labels ? { labels } : {}),
        ...(sections ? { sections } : {}),
      }
    }
    return r
  })

  const { data, error } = await supabase
    .from('settings')
    .update({
      mandatory_rules: rulesToSave,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .select('user_id')

  if (error) throw error

  // Fallback if row does not exist yet
  if (!data || data.length === 0) {
    const { error: upsertErr } = await supabase.from('settings').upsert({
      user_id: userId,
      mandatory_rules: rulesToSave,
      revision_gaps: [1, 7, 30],
      pts_revision_gaps: [1, 2, 4, 7],
      updated_at: new Date().toISOString(),
    })
    if (upsertErr) throw upsertErr
  }

  return { error: null }
}
