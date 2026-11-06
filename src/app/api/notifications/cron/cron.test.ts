import { describe, it, before, after } from 'node:test'
import assert from 'node:assert'
import { NextRequest } from 'next/server'
import { GET } from './route'

const MOCK_CRON_SECRET = 'test_cron_secret_key_2026'
const MOCK_SERVICE_ROLE_KEY = 'test_service_role_key_mock'
const MOCK_SUPABASE_URL = 'https://mock-test.supabase.co'

describe('Cron Notifications API Route (/api/notifications/cron)', () => {
  const originalEnv = { ...process.env }
  const originalFetch = globalThis.fetch

  before(() => {
    process.env.CRON_SECRET = MOCK_CRON_SECRET
    process.env.SUPABASE_SERVICE_ROLE_KEY = MOCK_SERVICE_ROLE_KEY
    process.env.NEXT_PUBLIC_SUPABASE_URL = MOCK_SUPABASE_URL

    // Mock Supabase fetch responses so route tests execute offline without database dependencies
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = String(input)

      if (urlStr.includes('/rest/v1/profiles')) {
        return new Response(
          JSON.stringify([
            {
              id: 'mock-user-001',
              display_name: 'Test Aspirant',
              email: 'aspirant@example.com',
              time_zone: 'Asia/Kolkata',
            },
          ]),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      if (urlStr.includes('/rest/v1/topics')) {
        return new Response(
          JSON.stringify([
            {
              id: 'topic-001',
              topic: 'Fundamental Rights',
              subject: 'Polity',
              paper: 'GS2',
              next_due: '2026-11-06',
            },
          ]),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      }

      // Default mock for other tables (classes, pts_tests, notifications, time_log, user_activity_logs)
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  })

  after(() => {
    process.env = originalEnv
    globalThis.fetch = originalFetch
  })

  function createAuthorizedCronRequest(queryString: string): NextRequest {
    return new NextRequest(`http://localhost:3000/api/notifications/cron${queryString}`, {
      headers: {
        authorization: `Bearer ${MOCK_CRON_SECRET}`,
      },
    })
  }

  it('1. returns 400 Bad Request when ?type is missing or invalid', async () => {
    const req = new NextRequest('http://localhost:3000/api/notifications/cron')
    const res = await GET(req)
    assert.strictEqual(res.status, 400)
    const json = await res.json()
    assert.strictEqual(json.success, false)
    assert(json.error.includes('Allowed types: MORNING, INACTIVITY_6PM, PENDING_8PM'))
  })

  it('2. handles MORNING cron request and returns 200 with payload', async () => {
    const req = createAuthorizedCronRequest('?type=MORNING')
    const res = await GET(req)
    assert.strictEqual(res.status, 200)
    const json = await res.json()
    assert.strictEqual(json.success, true)
    assert.strictEqual(json.type, 'MORNING')
    assert.strictEqual(typeof json.date, 'string')
    assert.strictEqual(typeof json.usersProcessed, 'number')
    assert(json.usersProcessed >= 1)
  })

  it('3. handles INACTIVITY_6PM cron request and returns 200 with payload', async () => {
    const req = createAuthorizedCronRequest('?type=INACTIVITY_6PM')
    const res = await GET(req)
    assert.strictEqual(res.status, 200)
    const json = await res.json()
    assert.strictEqual(json.success, true)
    assert.strictEqual(json.type, 'INACTIVITY_6PM')
    assert.strictEqual(typeof json.date, 'string')
    assert.strictEqual(typeof json.usersProcessed, 'number')
    assert(json.usersProcessed >= 1)
  })

  it('4. handles PENDING_8PM cron request and returns 200 with payload', async () => {
    const req = createAuthorizedCronRequest('?type=PENDING_8PM')
    const res = await GET(req)
    assert.strictEqual(res.status, 200)
    const json = await res.json()
    assert.strictEqual(json.success, true)
    assert.strictEqual(json.type, 'PENDING_8PM')
    assert.strictEqual(typeof json.date, 'string')
    assert.strictEqual(typeof json.usersProcessed, 'number')
    assert(json.usersProcessed >= 1)
  })
})
