import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { WELCOME_SEEN_COOKIE } from '@/lib/welcome'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const pathname = request.nextUrl.pathname
  const isPublicStatic =
    pathname === '/manifest.json' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/sw.js' ||
    pathname === '/firebase-messaging-sw.js' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/favicon.ico' ||
    /\.(?:json|js|webmanifest|txt|xml|ico|png|jpg|jpeg|svg|webp|gif)$/i.test(pathname)

  // Early return for public files, static assets, and background cron route to skip session checks and redirects
  if (isPublicStatic || pathname === '/api/notifications/cron') {
    return supabaseResponse
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({
          request,
        })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  // Do not run code between createServerClient and supabase.auth.getUser()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isAuthPage =
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password'
  // Route protection: protect every page except auth pages and the cron route
  if (!user && !isAuthPage && pathname !== '/api/notifications/cron') {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Redirect signed-in users away from auth pages to home (except reset-password with active recovery session)
  if (user && isAuthPage && pathname !== '/reset-password') {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  // Welcome experience gate: after login, if welcome_seen_at is null, redirect to /welcome.
  // Does not affect /login, auth callbacks, /api routes, or static assets, and never loops.
  if (user && !isAuthPage && !pathname.startsWith('/auth') && !pathname.startsWith('/api')) {
    const welcomeSeenCookie = request.cookies.get(WELCOME_SEEN_COOKIE)?.value

    if (pathname === '/welcome') {
      let welcomeSeenAt = welcomeSeenCookie
      if (!welcomeSeenAt) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('welcome_seen_at')
          .eq('id', user.id)
          .maybeSingle()
        welcomeSeenAt = profile?.welcome_seen_at || null
      }

      if (welcomeSeenAt) {
        supabaseResponse.cookies.set(WELCOME_SEEN_COOKIE, welcomeSeenAt, {
          path: '/',
          maxAge: 60 * 60 * 24 * 365,
          sameSite: 'lax',
        })
        const url = request.nextUrl.clone()
        url.pathname = '/today'
        return NextResponse.redirect(url)
      }
    } else {
      let welcomeSeenAt = welcomeSeenCookie
      if (!welcomeSeenAt) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('welcome_seen_at')
          .eq('id', user.id)
          .maybeSingle()
        welcomeSeenAt = profile?.welcome_seen_at || null

        if (welcomeSeenAt) {
          supabaseResponse.cookies.set(WELCOME_SEEN_COOKIE, welcomeSeenAt, {
            path: '/',
            maxAge: 60 * 60 * 24 * 365,
            sameSite: 'lax',
          })
        }
      }

      if (!welcomeSeenAt) {
        const url = request.nextUrl.clone()
        url.pathname = '/welcome'
        return NextResponse.redirect(url)
      }
    }
  }

  return supabaseResponse
}
