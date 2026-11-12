import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const error = requestUrl.searchParams.get('error')
  const errorDescription = requestUrl.searchParams.get('error_description')

  const origin = requestUrl.origin

  if (error || errorDescription) {
    const errorMsg = errorDescription || error || 'OAuth authorization failed'
    return NextResponse.redirect(
      `${origin}/classes?calendar_error=${encodeURIComponent(errorMsg)}`
    )
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/classes?calendar_error=${encodeURIComponent('No authorization code returned from Google')}`
    )
  }

  try {
    const supabase = await createClient()
    const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)

    if (exchangeError || !data?.session) {
      return NextResponse.redirect(
        `${origin}/classes?calendar_error=${encodeURIComponent(exchangeError?.message || 'Failed to exchange authorization code')}`
      )
    }

    const { session, user } = data
    const refreshToken = session.provider_refresh_token
    const googleEmail = user?.email || session?.user?.email || null

    if (refreshToken && user?.id) {
      const adminClient = createAdminClient()
      const { error: dbError } = await adminClient
        .from('calendar_connections')
        .upsert(
          {
            user_id: user.id,
            google_email: googleEmail,
            refresh_token: refreshToken,
            status: 'connected',
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        )

      if (dbError) {
        return NextResponse.redirect(
          `${origin}/classes?calendar_error=${encodeURIComponent('Failed to store calendar credentials: ' + dbError.message)}`
        )
      }
    }

    return NextResponse.redirect(`${origin}/classes?calendar_connected=true`)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Internal Server Error'
    return NextResponse.redirect(
      `${origin}/classes?calendar_error=${encodeURIComponent(msg)}`
    )
  }
}
