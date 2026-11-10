import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

export const WELCOME_SEEN_COOKIE = 'upsc_welcome_seen'

export interface WelcomeGateParams {
  pathname: string
  user: { id: string } | null
  welcomeSeenAt?: string | null
}

/**
 * Gate check: after login, if welcome_seen_at is null, redirect to /welcome.
 * Does not affect auth pages, /auth routes, /api routes, /welcome, or static assets.
 */
export function shouldRedirectToWelcome({
  pathname,
  user,
  welcomeSeenAt,
}: WelcomeGateParams): boolean {
  if (!user) return false
  if (welcomeSeenAt) return false

  // Paths exempt from welcome redirection
  if (
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password' ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/api') ||
    pathname === '/welcome'
  ) {
    return false
  }

  return true
}

/**
 * Ensures users who have already seen the welcome screen never get stuck on /welcome.
 */
export function shouldRedirectAwayFromWelcome({
  pathname,
  user,
  welcomeSeenAt,
}: WelcomeGateParams): boolean {
  if (!user) return false
  if (pathname === '/welcome' && Boolean(welcomeSeenAt)) {
    return true
  }
  return false
}

/**
 * Helper to write welcome_seen_at timestamp to profiles table.
 * Source of truth is database. Also sets cookie/session cache to avoid flash.
 */
export async function markWelcomeSeen(
  client?: SupabaseClient,
  userId?: string
): Promise<{ success: boolean; timestamp?: string; error?: unknown }> {
  const supabase = client || createClient()
  let uid = userId

  if (!uid) {
    const { data } = await supabase.auth.getUser()
    uid = data?.user?.id
  }

  if (!uid) {
    return { success: false, error: new Error('User not authenticated') }
  }

  const now = new Date().toISOString()

  const { error } = await supabase
    .from('profiles')
    .update({ welcome_seen_at: now })
    .eq('id', uid)

  if (error) {
    return { success: false, error }
  }

  // Set cookie for middleware caching
  if (typeof document !== 'undefined') {
    try {
      document.cookie = `${WELCOME_SEEN_COOKIE}=${encodeURIComponent(now)}; path=/; max-age=31536000; SameSite=Lax`
    } catch {
      // Ignore document cookie error
    }
  }

  return { success: true, timestamp: now }
}
