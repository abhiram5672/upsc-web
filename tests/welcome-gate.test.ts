import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import {
  shouldRedirectToWelcome,
  shouldRedirectAwayFromWelcome,
  markWelcomeSeen,
  WELCOME_SEEN_COOKIE,
} from '@/lib/welcome'

describe('Welcome Experience & Gate Audit', () => {
  const migrationPath = path.join(process.cwd(), 'supabase/migrations/011_welcome_seen.sql')
  const welcomePagePath = path.join(process.cwd(), 'src/app/welcome/page.tsx')
  const dbTypesPath = path.join(process.cwd(), 'src/types/database.ts')
  const rpcProfilePath = path.join(process.cwd(), 'src/lib/rpc/profile.ts')
  const middlewarePath = path.join(process.cwd(), 'src/lib/supabase/middleware.ts')

  it('1. Migration 011_welcome_seen.sql exists and adds welcome_seen_at column', () => {
    assert.ok(fs.existsSync(migrationPath), 'Migration 011_welcome_seen.sql must exist')
    const migrationContent = fs.readFileSync(migrationPath, 'utf8')
    assert.match(
      migrationContent,
      /alter\s+table\s+public\.profiles\s+add\s+column\s+if\s+not\s+exists\s+welcome_seen_at\s+timestamptz\s+null/i,
      'Migration must alter public.profiles adding welcome_seen_at timestamptz null'
    )
  })

  it('2. ProfileRow type and fetchUserProfile include welcome_seen_at', () => {
    const dbTypes = fs.readFileSync(dbTypesPath, 'utf8')
    assert.ok(
      dbTypes.includes('welcome_seen_at?: string | null'),
      'ProfileRow in database.ts must declare welcome_seen_at'
    )

    const rpcProfile = fs.readFileSync(rpcProfilePath, 'utf8')
    assert.ok(
      rpcProfile.includes('welcome_seen_at?: string | null'),
      'UserProfile in profile.ts must declare welcome_seen_at'
    )
    assert.ok(
      rpcProfile.includes('welcome_seen_at'),
      'fetchUserProfile must select welcome_seen_at'
    )
  })

  it('3. The gate redirects to /welcome when welcome_seen_at is null', () => {
    const user = { id: 'test-user-123' }

    // When welcome_seen_at is null/undefined on standard app pages, must redirect
    assert.strictEqual(
      shouldRedirectToWelcome({ pathname: '/today', user, welcomeSeenAt: null }),
      true,
      'Must redirect /today to welcome when welcomeSeenAt is null'
    )
    assert.strictEqual(
      shouldRedirectToWelcome({ pathname: '/', user, welcomeSeenAt: undefined }),
      true,
      'Must redirect / to welcome when welcomeSeenAt is undefined'
    )
    assert.strictEqual(
      shouldRedirectToWelcome({ pathname: '/syllabus', user, welcomeSeenAt: null }),
      true,
      'Must redirect /syllabus to welcome when welcomeSeenAt is null'
    )
  })

  it('4. The gate passes (does not redirect) when welcome_seen_at is set', () => {
    const user = { id: 'test-user-123' }
    const timestamp = '2026-11-10T12:00:00.000Z'

    assert.strictEqual(
      shouldRedirectToWelcome({ pathname: '/today', user, welcomeSeenAt: timestamp }),
      false,
      'Must not redirect /today when welcomeSeenAt is set'
    )
    assert.strictEqual(
      shouldRedirectToWelcome({ pathname: '/', user, welcomeSeenAt: timestamp }),
      false,
      'Must not redirect / when welcomeSeenAt is set'
    )
    assert.strictEqual(
      shouldRedirectToWelcome({ pathname: '/settings', user, welcomeSeenAt: timestamp }),
      false,
      'Must not redirect /settings when welcomeSeenAt is set'
    )
  })

  it('5. The gate does not affect /login, auth callbacks, cron /api routes, or loop on /welcome', () => {
    const user = { id: 'test-user-123' }

    // Exempt routes must never redirect to /welcome even if welcomeSeenAt is null
    const exemptRoutes = [
      '/login',
      '/signup',
      '/forgot-password',
      '/reset-password',
      '/auth/callback',
      '/auth/v1/verify',
      '/api/notifications/cron',
      '/welcome', // Crucial to prevent redirect loop
    ]

    for (const route of exemptRoutes) {
      assert.strictEqual(
        shouldRedirectToWelcome({ pathname: route, user, welcomeSeenAt: null }),
        false,
        `Route ${route} must be exempt from welcome redirect`
      )
    }

    // Logged out users (user: null) must not redirect to welcome
    assert.strictEqual(
      shouldRedirectToWelcome({ pathname: '/today', user: null, welcomeSeenAt: null }),
      false,
      'Logged out user must not redirect to welcome'
    )
  })

  it('6. The gate redirects away from /welcome if welcome_seen_at is already set', () => {
    const user = { id: 'test-user-123' }
    const timestamp = '2026-11-10T12:00:00.000Z'

    assert.strictEqual(
      shouldRedirectAwayFromWelcome({ pathname: '/welcome', user, welcomeSeenAt: timestamp }),
      true,
      'Must redirect away from /welcome when already seen'
    )
    assert.strictEqual(
      shouldRedirectAwayFromWelcome({ pathname: '/welcome', user, welcomeSeenAt: null }),
      false,
      'Must allow /welcome when welcomeSeenAt is null'
    )
  })

  it('7. markWelcomeSeen writes a timestamp to profiles table', async () => {
    let capturedTable = ''
    let capturedUpdates: Record<string, unknown> = {}
    let capturedEqField = ''
    let capturedEqVal = ''

    const mockSupabase = {
      from: (table: string) => {
        capturedTable = table
        return {
          update: (updates: Record<string, unknown>) => {
            capturedUpdates = updates
            return {
              eq: (field: string, val: string) => {
                capturedEqField = field
                capturedEqVal = val
                return Promise.resolve({ error: null })
              },
            }
          },
        }
      },
    } as any

    const res = await markWelcomeSeen(mockSupabase, 'user-456')

    assert.strictEqual(res.success, true, 'markWelcomeSeen must return success true')
    assert.ok(res.timestamp, 'markWelcomeSeen must return the written timestamp')
    assert.strictEqual(capturedTable, 'profiles', 'Must target profiles table')
    assert.strictEqual(capturedEqField, 'id', 'Must filter by profile id')
    assert.strictEqual(capturedEqVal, 'user-456', 'Must match provided user id')
    assert.ok(capturedUpdates.welcome_seen_at, 'Must write welcome_seen_at')
    assert.ok(
      !isNaN(Date.parse(capturedUpdates.welcome_seen_at as string)),
      'welcome_seen_at must be a valid ISO date timestamp'
    )
  })

  it('8. /welcome page renders splash and start screens with three options and Skip button', () => {
    assert.ok(fs.existsSync(welcomePagePath), 'src/app/welcome/page.tsx must exist')
    const pageContent = fs.readFileSync(welcomePagePath, 'utf8')

    // Screen 1: Splash screen with Revizora logo
    assert.ok(
      pageContent.includes('Revizora'),
      'Splash screen must contain Revizora logo text'
    )

    // Screen 2: Start screen heading & subtitle
    assert.ok(
      pageContent.includes('Welcome to Revizora'),
      'Start screen must contain "Welcome to Revizora"'
    )
    assert.ok(
      pageContent.includes("Let's get your study plan set up."),
      'Start screen must contain "Let\'s get your study plan set up."'
    )

    // Three full-width options
    assert.ok(
      pageContent.includes('Take a quick tour'),
      'Must contain option "Take a quick tour"'
    )
    assert.ok(
      pageContent.includes('Explore features'),
      'Must contain option "Explore features"'
    )
    assert.ok(
      pageContent.includes('Start using the app'),
      'Must contain option "Start using the app"'
    )

    // Skip button on screens
    assert.ok(
      pageContent.includes('Skip'),
      'Must contain Skip button'
    )
    assert.ok(
      pageContent.includes('markWelcomeSeen'),
      'Must call markWelcomeSeen'
    )
  })

  it('9. Middleware updateSession integrates welcome gate and seen cookie', () => {
    const middlewareContent = fs.readFileSync(middlewarePath, 'utf8')
    assert.ok(
      middlewareContent.includes('WELCOME_SEEN_COOKIE'),
      'Middleware must import or reference WELCOME_SEEN_COOKIE'
    )
    assert.ok(
      middlewareContent.includes('/welcome'),
      'Middleware must route to /welcome when welcome_seen_at is null'
    )
  })
})
