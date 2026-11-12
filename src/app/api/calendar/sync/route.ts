import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

function formatDateTime(dateStr: string, timeStr: string): string {
  const parts = (timeStr || '00:00').trim().split(':')
  const hh = (parts[0] || '00').padStart(2, '0')
  const mm = (parts[1] || '00').padStart(2, '0')
  const ss = (parts[2] || '00').padStart(2, '0')
  return `${dateStr.trim()}T${hh}:${mm}:${ss}`
}

export function toStableEventId(classId: string): string {
  // Google Calendar event ID allows base32hex [0-9a-v], length 5-1024 characters.
  // UUID without hyphens is 32 hexadecimal chars (0-9, a-f) which is valid base32hex.
  // Prefixing with 'c' gives 33 chars of valid [0-9a-v].
  return `c${classId.replace(/[^a-v0-9]/gi, '').toLowerCase()}`
}

async function getGoogleAccessToken(
  refreshToken: string,
  sessionProviderToken?: string | null
): Promise<{ accessToken?: string; error?: string; reconnectRequired?: boolean }> {
  const clientId =
    process.env.GOOGLE_CLIENT_ID ||
    process.env.GOOGLE_OAUTH_CLIENT_ID
  const clientSecret =
    process.env.GOOGLE_CLIENT_SECRET ||
    process.env.GOOGLE_OAUTH_CLIENT_SECRET

  if (clientId && clientSecret && refreshToken) {
    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
        }).toString(),
      })

      const tokenData = await tokenRes.json().catch(() => ({}))
      if (tokenRes.ok && tokenData.access_token) {
        return { accessToken: tokenData.access_token }
      }

      if (
        tokenData?.error === 'invalid_grant' ||
        String(tokenData?.error_description).toLowerCase().includes('invalid_grant')
      ) {
        return { reconnectRequired: true, error: 'Google Calendar access revoked or expired' }
      }
    } catch {
      // Fallback to session token
    }
  }

  if (sessionProviderToken) {
    return { accessToken: sessionProviderToken }
  }

  if (!clientId || !clientSecret) {
    // If client credentials are not in environment, try session token if available
    if (sessionProviderToken) {
      return { accessToken: sessionProviderToken }
    }
  }

  return {
    reconnectRequired: true,
    error: 'Google authorization expired or credentials missing. Please reconnect Google Calendar.',
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    let {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    let providerToken: string | null = null

    // Fallback: check Authorization header if cookies are not set
    if (!user || userError) {
      const authHeader = request.headers.get('Authorization')
      if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.substring(7)
        const tokenRes = await supabase.auth.getUser(token)
        if (tokenRes.data?.user) {
          user = tokenRes.data.user
          userError = null
        }
      }
    }

    const {
      data: { session },
    } = await supabase.auth.getSession()

    providerToken = session?.provider_token || null

    if (!user || userError) {
      return NextResponse.json(
        { error: 'Unauthorized: User is not authenticated' },
        { status: 401 }
      )
    }

    const adminClient = createAdminClient()

    // 1. Fetch user's calendar_connections
    const { data: connection, error: connError } = await adminClient
      .from('calendar_connections')
      .select('refresh_token, google_email, status')
      .eq('user_id', user.id)
      .maybeSingle()

    if (connError || !connection || !connection.refresh_token) {
      return NextResponse.json(
        {
          error: 'Google Calendar is not connected. Please connect your calendar first.',
          notConnected: true,
        },
        { status: 400 }
      )
    }

    if (connection.status === 'needs_reconnect') {
      return NextResponse.json(
        {
          error: 'Google Calendar connection expired. Please reconnect.',
          reconnectRequired: true,
        },
        { status: 409 }
      )
    }

    // Optional providerToken in request body
    const body = await request.json().catch(() => ({}))
    const clientProvidedToken = body?.providerToken || providerToken

    // 2. Obtain Google access token
    const tokenResult = await getGoogleAccessToken(
      connection.refresh_token,
      clientProvidedToken
    )

    if (tokenResult.reconnectRequired || !tokenResult.accessToken) {
      await adminClient
        .from('calendar_connections')
        .update({ status: 'needs_reconnect', updated_at: new Date().toISOString() })
        .eq('user_id', user.id)

      return NextResponse.json(
        {
          error: tokenResult.error || 'Google authorization expired. Reconnect to keep syncing.',
          reconnectRequired: true,
        },
        { status: 409 }
      )
    }

    const googleAccessToken = tokenResult.accessToken

    // 3. Fetch all current classes for this user
    const { data: classes, error: classesError } = await adminClient
      .from('classes')
      .select('*')
      .eq('user_id', user.id)
      .order('class_date', { ascending: true })

    if (classesError) {
      return NextResponse.json(
        { error: 'Failed to load classes: ' + classesError.message },
        { status: 500 }
      )
    }

    if (!classes || classes.length === 0) {
      return NextResponse.json({
        syncedCount: 0,
        message: '0 classes synced. Add classes first to sync with Google Calendar.',
      })
    }

    let syncedCount = 0
    const errors: string[] = []

    // 4. Create or update one event per class with a stable event id
    for (const classItem of classes) {
      const stableEventId = toStableEventId(classItem.id)

      const startDateTime = formatDateTime(
        classItem.class_date,
        classItem.start_time
      )
      const endDateTime = formatDateTime(
        classItem.class_date,
        classItem.end_time
      )

      const descParts: string[] = []
      if (classItem.teacher && classItem.teacher.trim().length > 0) {
        descParts.push(`Teacher: ${classItem.teacher.trim()}`)
      }
      if (classItem.venue && classItem.venue.trim().length > 0) {
        descParts.push(`Venue: ${classItem.venue.trim()}`)
      }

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

      if (descParts.length > 0) {
        eventPayload.description = descParts.join('\n')
      }
      if (classItem.venue && classItem.venue.trim().length > 0) {
        eventPayload.location = classItem.venue.trim()
      }

      // Check if class is weekly recurring
      const isRecurring = Boolean(
        (classItem as Record<string, unknown>).is_recurring ||
        (classItem as Record<string, unknown>).recurring ||
        (classItem as Record<string, unknown>).recurrence === 'weekly' ||
        (classItem as Record<string, unknown>).repeat === 'weekly'
      )
      if (isRecurring) {
        eventPayload.recurrence = ['RRULE:FREQ=WEEKLY']
      }

      try {
        // Attempt PATCH first (updates existing event with stableEventId without duplicates)
        const patchRes = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
            stableEventId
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

        if (patchRes.status === 401) {
          await adminClient
            .from('calendar_connections')
            .update({ status: 'needs_reconnect', updated_at: new Date().toISOString() })
            .eq('user_id', user.id)

          return NextResponse.json(
            {
              error: 'Google authorization expired during sync. Reconnect to keep syncing.',
              reconnectRequired: true,
            },
            { status: 409 }
          )
        }

        if (patchRes.ok) {
          // Updated existing event successfully
          await adminClient
            .from('classes')
            .update({
              calendar_event_id: stableEventId,
              sync_to_calendar: true,
            })
            .eq('id', classItem.id)

          syncedCount++
          continue
        }

        // If not found (404), create the event with our stable event id
        if (patchRes.status === 404) {
          const createRes = await fetch(
            'https://www.googleapis.com/calendar/v3/calendars/primary/events',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${googleAccessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                id: stableEventId,
                ...eventPayload,
              }),
            }
          )

          if (createRes.status === 401) {
            await adminClient
              .from('calendar_connections')
              .update({ status: 'needs_reconnect', updated_at: new Date().toISOString() })
              .eq('user_id', user.id)

            return NextResponse.json(
              {
                error: 'Google authorization expired during sync. Reconnect to keep syncing.',
                reconnectRequired: true,
              },
              { status: 409 }
            )
          }

          if (createRes.ok || createRes.status === 409) {
            // 200/201: Created. 409: already exists (e.g. cancelled/tombstone), update it
            if (createRes.status === 409) {
              await fetch(
                `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
                  stableEventId
                )}`,
                {
                  method: 'PUT',
                  headers: {
                    Authorization: `Bearer ${googleAccessToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    status: 'confirmed',
                    ...eventPayload,
                  }),
                }
              )
            }

            await adminClient
              .from('classes')
              .update({
                calendar_event_id: stableEventId,
                sync_to_calendar: true,
              })
              .eq('id', classItem.id)

            syncedCount++
            continue
          }

          const errBody = await createRes.text()
          errors.push(`Class "${classItem.subject}": ${createRes.status} ${errBody}`)
        } else {
          const errBody = await patchRes.text()
          errors.push(`Class "${classItem.subject}": ${patchRes.status} ${errBody}`)
        }
      } catch (classSyncErr: unknown) {
        const msg = classSyncErr instanceof Error ? classSyncErr.message : String(classSyncErr)
        errors.push(`Class "${classItem.subject}": ${msg}`)
      }
    }

    if (errors.length > 0 && syncedCount === 0) {
      return NextResponse.json(
        { error: `Sync failed: ${errors[0]}` },
        { status: 500 }
      )
    }

    const deletedPolicyNote = 'Deleted classes in Revizora were kept on Google Calendar.'
    const resultMessage = `${syncedCount} ${syncedCount === 1 ? 'class' : 'classes'} synced. ${deletedPolicyNote}`

    return NextResponse.json({
      success: true,
      syncedCount,
      message: resultMessage,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Internal Server Error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
