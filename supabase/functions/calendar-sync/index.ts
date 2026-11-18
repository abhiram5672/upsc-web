// Supabase Edge Function: calendar-sync
// Creates, updates, or deletes class events in the user's Google Calendar.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export interface RequestBody {
  classId?: string
  action?: 'create' | 'update' | 'delete'
}

export function formatDateTime(dateStr: string, timeStr: string): string {
  const parts = timeStr.trim().split(':')
  const hh = (parts[0] || '00').padStart(2, '0')
  const mm = (parts[1] || '00').padStart(2, '0')
  const ss = (parts[2] || '00').padStart(2, '0')
  return `${dateStr.trim()}T${hh}:${mm}:${ss}`
}

function getEnv(key: string): string {
  if (typeof Deno !== 'undefined' && Deno.env?.get) {
    return Deno.env.get(key) || ''
  }
  if (typeof process !== 'undefined' && process.env) {
    return process.env[key] || ''
  }
  return ''
}

export async function handleCalendarSync(req: Request): Promise<Response> {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }

  try {
    // -------------------------------------------------------------
    // 1. Verify caller's Supabase JWT from Authorization header
    // -------------------------------------------------------------
    const authHeader = req.headers.get('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Missing or invalid Authorization header' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    const supabaseUrl = getEnv('SUPABASE_URL')
    const supabaseAnonKey = getEnv('SUPABASE_ANON_KEY')
    const supabaseServiceKey = getEnv('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: 'Server misconfiguration: Supabase keys missing' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Verify JWT and get user
    const userClient = createClient(supabaseUrl, supabaseAnonKey || supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const {
      data: { user },
      error: userError,
    } = await userClient.auth.getUser()

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Invalid token' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Parse input
    const body: RequestBody = await req.json().catch(() => ({}))
    const { classId, action } = body

    if (
      !classId ||
      !action ||
      !['create', 'update', 'delete'].includes(action)
    ) {
      return new Response(
        JSON.stringify({
          error:
            'Invalid request body. Required: "classId" (uuid) and "action" ("create" | "update" | "delete").',
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // -------------------------------------------------------------
    // 2. Load the class with service role & check user ownership
    // -------------------------------------------------------------
    const adminClient = createClient(supabaseUrl, supabaseServiceKey)

    const { data: classItem, error: classError } = await adminClient
      .from('classes')
      .select('*')
      .eq('id', classId)
      .single()

    if (classError || !classItem || classItem.user_id !== user.id) {
      return new Response(
        JSON.stringify({ error: 'Class not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // -------------------------------------------------------------
    // 3. Load calendar_connections for that user
    // -------------------------------------------------------------
    const { data: connection, error: connError } = await adminClient
      .from('calendar_connections')
      .select('refresh_token, status')
      .eq('user_id', user.id)
      .maybeSingle()

    if (connError || !connection || !connection.refresh_token) {
      return new Response(
        JSON.stringify({
          error: 'Google Calendar not connected',
          code: 'NOT_CONNECTED',
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    if (connection.status === 'needs_reconnect') {
      return new Response(
        JSON.stringify({
          error: 'Google Calendar connection needs reconnect',
          code: 'RECONNECT_REQUIRED',
        }),
        {
          status: 409,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // -------------------------------------------------------------
    // 4. Exchange the refresh token for an access token
    // -------------------------------------------------------------
    const clientId =
      getEnv('GOOGLE_CLIENT_ID') ||
      getEnv('GOOGLE_OAUTH_CLIENT_ID')
    const clientSecret =
      getEnv('GOOGLE_CLIENT_SECRET') ||
      getEnv('GOOGLE_OAUTH_CLIENT_SECRET')

    const tokenParams = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: connection.refresh_token,
    })

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenParams.toString(),
    })

    const tokenData = await tokenRes.json().catch(() => ({}))

    if (!tokenRes.ok) {
      // If Google returns invalid_grant, set status to needs_reconnect
      if (
        tokenData?.error === 'invalid_grant' ||
        String(tokenData?.error_description).toLowerCase().includes('invalid_grant')
      ) {
        await adminClient
          .from('calendar_connections')
          .update({
            status: 'needs_reconnect',
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id)

        return new Response(
          JSON.stringify({
            error: 'Google Calendar access revoked or expired',
            code: 'RECONNECT_REQUIRED',
          }),
          {
            status: 409,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )
      }

      return new Response(
        JSON.stringify({
          error: 'Failed to exchange refresh token with Google',
        }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    const accessToken = tokenData.access_token
    if (!accessToken) {
      return new Response(
        JSON.stringify({ error: 'Access token not returned by Google' }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // -------------------------------------------------------------
    // 5. Build the event payload
    // -------------------------------------------------------------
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

    // -------------------------------------------------------------
    // 6. Execute action: create | update | delete
    // -------------------------------------------------------------
    if (action === 'create') {
      const calRes = await fetch(
        'https://www.googleapis.com/calendar/v3/calendars/primary/events',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(eventPayload),
        }
      )

      if (!calRes.ok) {
        return new Response(
          JSON.stringify({
            error: `Google Calendar API error: ${calRes.statusText}`,
          }),
          {
            status: 502,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )
      }

      const createdEvent = await calRes.json()
      const eventId = createdEvent.id

      // Save the returned id to classes.calendar_event_id
      await adminClient
        .from('classes')
        .update({ calendar_event_id: eventId })
        .eq('id', classId)

      return new Response(
        JSON.stringify({ eventId }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    if (action === 'update') {
      const eventId = classItem.calendar_event_id
      if (!eventId) {
        return new Response(
          JSON.stringify({
            error: 'No calendar event id found for this class',
            code: 'NO_EVENT_ID',
          }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )
      }

      const calRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
          eventId
        )}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(eventPayload),
        }
      )

      if (!calRes.ok) {
        return new Response(
          JSON.stringify({
            error: `Google Calendar API error: ${calRes.statusText}`,
          }),
          {
            status: 502,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )
      }

      const updatedEvent = await calRes.json()
      return new Response(
        JSON.stringify({ eventId: updatedEvent.id || eventId }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    if (action === 'delete') {
      const eventId = classItem.calendar_event_id
      if (eventId) {
        await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
            eventId
          )}`,
          {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        )
      }

      // Set calendar_event_id to null
      await adminClient
        .from('classes')
        .update({ calendar_event_id: null })
        .eq('id', classId)

      // 7. Return null for delete
      return new Response(JSON.stringify(null), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(
      JSON.stringify({ error: 'Unsupported action' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : 'Internal Server Error'
    return new Response(
      JSON.stringify({ error: errorMsg }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
}

// Standalone Deno runtime serving
if (typeof Deno !== 'undefined' && 'serve' in Deno) {
  // @ts-expect-error Deno.serve is present in Deno runtime
  Deno.serve(handleCalendarSync)
}
