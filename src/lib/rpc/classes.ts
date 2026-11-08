import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClassRow } from '@/types/database'

export interface InsertClassParams {
  user_id: string
  class_date: string
  start_time: string
  end_time: string
  subject: string
  teacher?: string
  venue?: string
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
  venue?: string
  status?: string
  sync_to_calendar?: boolean
  calendar_event_id?: string | null
}

export interface InsertClassResult {
  data: ClassRow | null
  error: unknown
  venueDropped?: boolean
}

/**
 * Checks if an error from Postgres/Supabase indicates that the "venue" column does not exist.
 */
export function isMissingVenueError(err: unknown): boolean {
  if (!err) return false
  const errObj = err as { code?: string; message?: string; details?: string; hint?: string }
  const code = String(errObj.code || '')
  const msg = String(errObj.message || '').toLowerCase()
  const details = String(errObj.details || '').toLowerCase()

  const matchesCode = code === '42703' || code === 'PGRST204'
  const mentionsVenue = msg.includes('venue') || details.includes('venue')
  const mentionsMissing =
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('could not find') ||
    details.includes('does not exist') ||
    details.includes('schema cache')

  return (matchesCode && mentionsVenue) || (mentionsVenue && mentionsMissing)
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
): Promise<InsertClassResult> {
  const payload: Record<string, unknown> = { ...params }
  // Include venue in the insert only when it has a value
  if (!payload.venue || typeof payload.venue !== 'string' || !payload.venue.trim()) {
    delete payload.venue
  } else {
    payload.venue = payload.venue.trim()
  }

  const result = await supabase.from('classes').insert(payload).select().single()

  // Fallback: If DB returns an error that the "venue" column does not exist, retry without venue
  if (result.error && payload.venue && isMissingVenueError(result.error)) {
    const fallbackPayload = { ...payload }
    delete fallbackPayload.venue
    const retryResult = await supabase.from('classes').insert(fallbackPayload).select().single()
    return {
      data: (retryResult.data as ClassRow) || null,
      error: retryResult.error,
      venueDropped: !retryResult.error,
    }
  }

  return {
    data: (result.data as ClassRow) || null,
    error: result.error,
    venueDropped: false,
  }
}

export async function updateClass(
  supabase: SupabaseClient,
  id: string,
  params: UpdateClassParams
) {
  const payload: Record<string, unknown> = { ...params }
  if (payload.venue !== undefined) {
    if (!payload.venue || typeof payload.venue !== 'string' || !payload.venue.trim()) {
      payload.venue = null
    } else {
      payload.venue = payload.venue.trim()
    }
  }

  const result = await supabase.from('classes').update(payload).eq('id', id).select().single()

  if (result.error && payload.venue && isMissingVenueError(result.error)) {
    const fallbackPayload = { ...payload }
    delete fallbackPayload.venue
    return supabase.from('classes').update(fallbackPayload).eq('id', id).select().single()
  }

  return result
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
