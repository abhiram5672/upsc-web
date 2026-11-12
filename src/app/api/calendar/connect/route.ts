import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    let {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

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

    if (!user || userError) {
      return NextResponse.json(
        { error: 'Unauthorized: User is not authenticated' },
        { status: 401 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const { refreshToken, email } = body

    if (!refreshToken || typeof refreshToken !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid refreshToken' },
        { status: 400 }
      )
    }

    // Save refresh token using service role
    const adminClient = createAdminClient()
    const { error: dbError } = await adminClient
      .from('calendar_connections')
      .upsert(
        {
          user_id: user.id,
          google_email: email || user.email || null,
          refresh_token: refreshToken.trim(),
          status: 'connected',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      )

    if (dbError) {
      return NextResponse.json(
        { error: dbError.message || 'Failed to save calendar connection' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      email: email || user.email || null,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
