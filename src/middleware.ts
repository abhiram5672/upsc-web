import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

const PUBLIC_STATIC_EXTENSIONS = /\.(?:json|js|webmanifest|txt|xml|ico|png|jpg|jpeg|svg|webp|gif)$/i

const PUBLIC_STATIC_PATHS = new Set([
  '/manifest.json',
  '/manifest.webmanifest',
  '/sw.js',
  '/firebase-messaging-sw.js',
  '/robots.txt',
  '/sitemap.xml',
  '/favicon.ico',
])

function isPublicStaticRoute(pathname: string): boolean {
  if (PUBLIC_STATIC_PATHS.has(pathname)) {
    return true
  }
  return PUBLIC_STATIC_EXTENSIONS.test(pathname)
}

export async function middleware(request: NextRequest) {
  // Early return for public files and static assets so they load without redirecting to login
  if (isPublicStaticRoute(request.nextUrl.pathname)) {
    return NextResponse.next()
  }

  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - manifest.json, sw.js, firebase-messaging-sw.js, robots.txt, sitemap.xml
     * - public files ending in .json, .js, .webmanifest, .txt, .xml, .ico, .png, .jpg, .jpeg, .svg, .webp, .gif
     */
    '/((?!_next/static|_next/image|favicon.ico|manifest\\.json|manifest\\.webmanifest|sw\\.js|firebase-messaging-sw\\.js|robots\\.txt|sitemap\\.xml|.*\\.(?:json|js|webmanifest|txt|xml|ico|png|jpg|jpeg|svg|webp|gif)$).*)',
  ],
}
