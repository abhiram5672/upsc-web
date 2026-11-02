import type { SupabaseClient } from '@supabase/supabase-js'

export interface InsertClassParams {
  user_id: string
  class_date: string
  start_time: string
  end_time: string
  subject: string
  teacher?: string
  status?: string
}

export async function fetchClasses(supabase: SupabaseClient, userId: string) {
  return supabase
    .from('classes')
    .select('*')
    .eq('user_id', userId)
    .order('class_date', { ascending: false })
}

export async function updateClassStatus(
  supabase: SupabaseClient,
  id: string,
  status: string
) {
  return supabase.from('classes').update({ status }).eq('id', id)
}

export async function insertClass(
  supabase: SupabaseClient,
  params: InsertClassParams
) {
  return supabase.from('classes').insert(params)
}

export async function deleteClass(
  supabase: SupabaseClient,
  id: string
) {
  return supabase.from('classes').delete().eq('id', id)
}
