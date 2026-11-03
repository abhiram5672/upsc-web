import type { SupabaseClient } from '@supabase/supabase-js'

export interface InsertClassParams {
  user_id: string
  class_date: string
  start_time: string
  end_time: string
  subject: string
  teacher?: string
  status?: string
  sync_to_calendar?: boolean
  calendar_event_id?: string | null
}

export interface UpdateClassParams {
  class_date?: string
  start_time?: string
  end_time?: string
  subject?: string
  teacher?: string
  status?: string
  sync_to_calendar?: boolean
  calendar_event_id?: string | null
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
  return supabase.from('classes').insert(params).select().single()
}

export async function updateClass(
  supabase: SupabaseClient,
  id: string,
  params: UpdateClassParams
) {
  return supabase.from('classes').update(params).eq('id', id).select().single()
}

export async function updateClassCalendarEventId(
  supabase: SupabaseClient,
  id: string,
  calendarEventId: string | null
) {
  return supabase
    .from('classes')
    .update({ calendar_event_id: calendarEventId })
    .eq('id', id)
}

export async function deleteClass(
  supabase: SupabaseClient,
  id: string
) {
  return supabase.from('classes').delete().eq('id', id)
}
