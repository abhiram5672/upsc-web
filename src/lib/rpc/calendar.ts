import type { SupabaseClient } from '@supabase/supabase-js'

export interface CalendarStatus {
  connected: boolean
  status: 'connected' | 'needs_reconnect' | null
  google_email: string | null
}

export interface SyncCalendarResult {
  eventId?: string | null
  reconnectRequired?: boolean
  error?: string
}

export interface SyncAllClassesResult {
  success?: boolean
  syncedCount?: number
  message?: string
  reconnectRequired?: boolean
  notConnected?: boolean
  error?: string
}

/**
 * Fetch Google Calendar connection status for the signed-in user.
 */
export async function getCalendarStatus(
  supabase: SupabaseClient
): Promise<CalendarStatus> {
  const { data, error } = await supabase.rpc('calendar_status')
  if (error) throw error

  const row = Array.isArray(data) ? data[0] : data
  return {
    connected: Boolean(row?.connected),
    status: row?.status ?? null,
    google_email: row?.google_email ?? null,
  }
}

/**
 * Sync all classes to user's Google Calendar via server route.
 */
export async function syncAllClassesToCalendar(
  supabase: SupabaseClient
): Promise<SyncAllClassesResult> {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`
  }

  const res = await fetch('/api/calendar/sync', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      providerToken: session?.provider_token || null,
    }),
  })

  const data = await res.json().catch(() => ({}))

  if (res.status === 409 || data.reconnectRequired) {
    return { reconnectRequired: true, error: data.error || 'Reconnect required' }
  }

  if (res.status === 400 && data.notConnected) {
    return { notConnected: true, error: data.error || 'Google Calendar not connected' }
  }

  if (!res.ok) {
    return { error: data.error || `Sync failed with status ${res.status}` }
  }

  return {
    success: true,
    syncedCount: data.syncedCount ?? 0,
    message: data.message || `${data.syncedCount ?? 0} classes synced`,
  }
}

/**
 * Save Google Calendar refresh token and email into calendar_connections via server route.
 */
export async function saveCalendarConnection(
  supabase: SupabaseClient,
  refreshToken: string,
  email: string
) {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`
  }

  const response = await fetch('/api/calendar/connect', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      refreshToken,
      email,
    }),
  })

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}))
    throw new Error(
      errorBody.error || `Failed to save calendar connection (${response.status})`
    )
  }

  return response.json()
}

/**
 * Initiate linkIdentity flow with Google OAuth for Calendar scopes.
 * Falls back to signInWithOAuth if manual linking is disabled in Supabase.
 */
export async function linkGoogleCalendar(
  supabase: SupabaseClient,
  redirectTo?: string
) {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem('google_calendar_linking', 'true')
  }

  const targetRedirect =
    redirectTo ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}/api/calendar/callback`
      : undefined)

  const result = await supabase.auth.linkIdentity({
    provider: 'google',
    options: {
      scopes: 'https://www.googleapis.com/auth/calendar.events',
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
      redirectTo: targetRedirect,
    },
  })

  // If linkIdentity returned an error (e.g. manual linking disabled in Supabase), fallback to signInWithOAuth
  if (result.error) {
    const oauthRes = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/calendar.events',
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
        redirectTo: targetRedirect,
      },
    })

    if (oauthRes.data?.url && typeof window !== 'undefined') {
      window.location.href = oauthRes.data.url
    }

    return oauthRes
  }

  // If Supabase returned a direct authorization URL, navigate to it immediately
  if (result.data?.url && typeof window !== 'undefined') {
    window.location.href = result.data.url
  }

  return result
}

function formatDateTime(dateStr: string, timeStr: string): string {
  const parts = timeStr.trim().split(':')
  const hh = (parts[0] || '00').padStart(2, '0')
  const mm = (parts[1] || '00').padStart(2, '0')
  const ss = (parts[2] || '00').padStart(2, '0')
  return `${dateStr.trim()}T${hh}:${mm}:${ss}`
}

/**
 * Call the calendar-sync edge function with action: create | update | delete.
 * If the edge function is not deployed to the remote Supabase gateway (404 NOT_FOUND),
 * it seamlessly falls back to direct Google Calendar API sync using the user's
 * active Google authorization token.
 */
export async function syncCalendarEvent(
  supabase: SupabaseClient,
  classId: string,
  action: 'create' | 'update' | 'delete'
): Promise<SyncCalendarResult> {
  let is404NotFound = false

  try {
    const { data, error } = await supabase.functions.invoke('calendar-sync', {
      body: { classId, action },
    })

    if (!error) {
      return {
        eventId: (data as { eventId?: string })?.eventId ?? null,
      }
    }

    let body: Record<string, unknown> | null = null
    try {
      const ctx = (error as unknown as { context?: { json?: () => Promise<unknown>; status?: number } }).context
      if (ctx && typeof ctx.json === 'function') {
        body = (await ctx.json()) as Record<string, unknown>
      }
    } catch {
      // response stream already read or not JSON
    }

    const status = (error as unknown as { context?: { status?: number } })?.context?.status
    const isReconnect =
      status === 409 ||
      body?.code === 'RECONNECT_REQUIRED' ||
      body?.error === 'RECONNECT_REQUIRED'

    if (isReconnect) {
      return { reconnectRequired: true }
    }

    if (status === 404) {
      is404NotFound = true
    } else {
      return {
        error:
          (typeof body?.error === 'string' ? body.error : null) ||
          error.message ||
          'Failed to sync event with Google Calendar',
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('404') || msg.includes('NOT_FOUND')) {
      is404NotFound = true
    } else {
      return { error: msg }
    }
  }

  // Fallback: Direct Google Calendar API sync if Edge Function is 404
  if (is404NotFound) {
    try {
      // 1. Fetch class details from Supabase
      const { data: classItem, error: classErr } = await supabase
        .from('classes')
        .select('*')
        .eq('id', classId)
        .single()

      if (classErr || !classItem) {
        return { error: 'Class not found' }
      }

      // 2. Retrieve Google access token from localStorage or active session
      let googleAccessToken: string | null = null
      if (typeof window !== 'undefined') {
        googleAccessToken = localStorage.getItem('google_calendar_access_token')
      }

      if (!googleAccessToken) {
        const {
          data: { session },
        } = await supabase.auth.getSession()
        googleAccessToken = session?.provider_token ?? null
      }

      if (!googleAccessToken) {
        return { reconnectRequired: true }
      }

      // 3. Build Google Calendar Event payload
      const startDateTime = formatDateTime(
        classItem.class_date,
        classItem.start_time
      )
      const endDateTime = formatDateTime(
        classItem.class_date,
        classItem.end_time
      )

      const eventPayload: Record<string, unknown> = {
        summary: 'Class: ' + (classItem.subject || ''),
        start: {
          dateTime: startDateTime,
          timeZone: 'Asia/Kolkata',
        },
        end: {
          dateTime: endDateTime,
          timeZone: 'Asia/Kolkata',
        },
      }

      if (classItem.teacher && classItem.teacher.trim().length > 0) {
        eventPayload.description = 'Teacher: ' + classItem.teacher.trim()
      }

      // 4. Perform create | update | delete
      if (action === 'create') {
        const calRes = await fetch(
          'https://www.googleapis.com/calendar/v3/calendars/primary/events',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${googleAccessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(eventPayload),
          }
        )

        if (calRes.status === 401) {
          return { reconnectRequired: true }
        }

        if (!calRes.ok) {
          const errBody = await calRes.text()
          return { error: `Google Calendar API error: ${calRes.status} ${errBody}` }
        }

        const created = await calRes.json()
        const eventId = created.id

        await supabase
          .from('classes')
          .update({ calendar_event_id: eventId })
          .eq('id', classId)

        return { eventId }
      }

      if (action === 'update') {
        const eventId = classItem.calendar_event_id
        if (!eventId) {
          return { error: 'No calendar event id found for this class' }
        }

        const calRes = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
            eventId
          )}`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${googleAccessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(eventPayload),
          }
        )

        if (calRes.status === 401) {
          return { reconnectRequired: true }
        }

        if (!calRes.ok) {
          const errBody = await calRes.text()
          return { error: `Google Calendar API error: ${calRes.status} ${errBody}` }
        }

        const updated = await calRes.json()
        return { eventId: updated.id || eventId }
      }

      if (action === 'delete') {
        const eventId = classItem.calendar_event_id
        if (eventId) {
          const calRes = await fetch(
            `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
              eventId
            )}`,
            {
              method: 'DELETE',
              headers: {
                Authorization: `Bearer ${googleAccessToken}`,
              },
            }
          )

          if (calRes.status === 401) {
            return { reconnectRequired: true }
          }
        }

        await supabase
          .from('classes')
          .update({ calendar_event_id: null })
          .eq('id', classId)

        return { eventId: null }
      }
    } catch (fallbackErr: unknown) {
      const msg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)
      return { error: msg }
    }
  }

  return { error: 'Failed to sync calendar event' }
}
