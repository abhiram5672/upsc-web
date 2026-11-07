import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import { bucketRevisions, daysOverdue, type TopicItem } from '../src/lib/revisions'
import { parseSyllabusFile } from '../src/lib/syllabus/parse-upload'
import { parsePtsFile } from '../src/lib/pts/parse-upload'
import { getKolkataTodayString } from '../src/lib/kolkata-date'
import { addDaysToDateString } from '../src/lib/pts'
import { updateSession } from '../src/lib/supabase/middleware'
import { NextRequest } from 'next/server'

describe('E2E-003: Responsive Layout & Breakpoints Rules Audit', () => {
  it('verifies responsive classes and media queries in app-layout and globals', () => {
    const layoutPath = path.join(process.cwd(), 'src/components/layout/app-layout.tsx')
    const layoutSource = fs.readFileSync(layoutPath, 'utf8')

    // Mobile / Tablet navigation: Bottom navigation and header with lg:hidden
    assert(
      layoutSource.includes('lg:hidden') || layoutSource.includes('hidden lg:'),
      'Layout must define mobile/tablet visibility classes (lg:hidden)'
    )

    // Desktop sidebar: hidden lg:flex at 1024px+
    assert(
      layoutSource.includes('hidden lg:flex') || layoutSource.includes('lg:flex'),
      'Layout must define 1024px+ desktop sidebar classes'
    )

    // Desktop max content width: max-w-[1200px]
    assert(
      layoutSource.includes('max-w-[1200px]') || layoutSource.includes('lg:px-8'),
      'Layout must define desktop max-width container (1200px)'
    )
  })
})

describe('SEC-001: Configuration & Secrets Security Audit', () => {
  it('verifies server service role key is NOT exposed in public env files', () => {
    const envPath = path.join(process.cwd(), '.env.local')
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf8')

      // Ensure service role key is never prefixed with NEXT_PUBLIC_
      assert(
        !envContent.includes('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY'),
        'SUPABASE_SERVICE_ROLE_KEY must NEVER be prefixed with NEXT_PUBLIC_'
      )
    }
  })

  it('audits presence of required server secrets for background cron automation', () => {
    const envPath = path.join(process.cwd(), '.env.local')
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf8')
      for (const line of envContent.split(/\r?\n/)) {
        const match = line.match(/^([^=]+)=(.*)$/)
        if (match && !process.env[match[1]]) {
          process.env[match[1]] = match[2].trim()
        }
      }
    }

    const hasCronSecret = Boolean(process.env.CRON_SECRET)
    assert.strictEqual(
      hasCronSecret,
      true,
      'CRON_SECRET must be present in the test environment'
    )
  })
})

describe('SEC-002: Malicious Input Injection & XSS Resistance', () => {
  it('safely handles XSS payloads in syllabus JSON uploads without code execution or crashing', async () => {
    const xssPayload = '<script>alert("XSS")</script><img src=x onerror=alert(1)>'
    const json = JSON.stringify([
      {
        paper: 'GS1',
        subject: xssPayload,
        topic: xssPayload,
        subtopics: [xssPayload],
      },
    ])

    const file = new File([json], 'xss.json', { type: 'application/json' })
    const result = await parseSyllabusFile(file)

    assert.strictEqual(result.errors.length, 0)
    assert.strictEqual(result.items.length, 1)
    // Parsed as clean string without executing
    assert.strictEqual(result.items[0].topic, xssPayload)
  })

  it('safely handles SQL injection payloads in PTS CSV uploads without crashing', async () => {
    const sqlPayload = "'; DROP TABLE pts_tests; --"
    const csv = [
      'test_no,title,type,test_date,topic',
      `PTS 01,"${sqlPayload}",PTS test,2026-11-20,"${sqlPayload}"`,
    ].join('\r\n')

    const file = new File([csv], 'sql_inject.csv', { type: 'text/csv' })
    const result = await parsePtsFile(file)

    assert.strictEqual(result.errors.length, 0)
    assert.strictEqual(result.items.length, 1)
    assert.strictEqual(result.items[0].title, sqlPayload)
  })
})

describe('SEC-003: Upload Denial of Service (DOS) Limit Enforcement', () => {
  it('enforces 2 MB size limit on syllabus uploads', async () => {
    const largeMock = {
      name: 'bomb.json',
      size: 2 * 1024 * 1024 + 500, // > 2MB
      text: async () => '[]',
    } as unknown as File

    const result = await parseSyllabusFile(largeMock)
    assert.strictEqual(result.items.length, 0)
    assert(result.errors.some((e) => e.includes('2 MB')))
  })

  it('enforces 3 MB size limit on PTS exam schedule uploads', async () => {
    const largeMock = {
      name: 'bomb.csv',
      size: 3 * 1024 * 1024 + 100, // > 3MB
      text: async () => '',
    } as unknown as File

    const result = await parsePtsFile(largeMock)
    assert.strictEqual(result.items.length, 0)
    assert(result.errors.some((e) => e.includes('3 MB')))
  })

  it('enforces maximum 2,000 topics limit per syllabus file', async () => {
    const items = Array.from({ length: 2005 }, (_, i) => ({
      paper: 'GS1',
      subject: 'History',
      topic: `Topic ${i}`,
      subtopics: [],
    }))

    const file = new File([JSON.stringify(items)], 'over_limit.json', { type: 'application/json' })
    const result = await parseSyllabusFile(file)
    assert.strictEqual(result.items.length, 0)
    assert(result.errors.some((e) => e.includes('2,000')))
  })
})

describe('SEC-004: Performance & Stress Testing (10,000 Topics)', () => {
  const todayStr = getKolkataTodayString()

  it('partitions 10,000 topics through bucketRevisions in under 100ms', () => {
    const topics: TopicItem[] = Array.from({ length: 10000 }, (_, i) => {
      const offset = (i % 60) - 30 // -30 to +29 days
      return {
        id: `topic-${i}`,
        topicId: `topic-${i}`,
        paper: `GS${(i % 4) + 1}`,
        subject: `Subject ${i % 10}`,
        topic: `Topic Title ${i}`,
        completedOn: addDaysToDateString(todayStr, -10),
        revisionLog: ['2026-10-01'],
        nextDue: addDaysToDateString(todayStr, offset),
        stage: 1,
        archived: i % 100 === 0, // 1% archived
      }
    })

    const start = performance.now()
    const buckets = bucketRevisions(topics, 3)
    const elapsed = performance.now() - start

    assert(buckets.overdue.length > 0)
    assert(buckets.dueToday.length > 0)
    assert(buckets.upcoming.length > 0)

    // Verify high throughput performance
    assert(
      elapsed < 100,
      `Expected bucketRevisions for 10,000 topics to take < 100ms, took ${elapsed.toFixed(2)}ms`
    )
  })
})

describe('SEC-005: Service Resilience on Corrupted and Malformed Syntax', () => {
  it('returns clean syntax error message on corrupt JSON without unhandled throw', async () => {
    const corruptJson = '{"paper": "GS1", "broken...'
    const file = new File([corruptJson], 'bad.json', { type: 'application/json' })
    const result = await parseSyllabusFile(file)

    assert.strictEqual(result.items.length, 0)
    assert(result.errors.length > 0)
    assert(result.errors[0].toLowerCase().includes('json'))
  })

  it('returns clean error message on unclosed quote in CSV', async () => {
    const corruptCsv = 'paper,subject,topic\nGS1,History,"Unclosed quote topic'
    const file = new File([corruptCsv], 'bad.csv', { type: 'text/csv' })
    const result = await parseSyllabusFile(file)

    assert.strictEqual(result.items.length, 0)
    assert(result.errors.length > 0)
    assert(result.errors.some((e) => e.includes('Unclosed quoted field')))
  })
})

describe('SEC-006: Route Protection & Preview Bypass Prevention', () => {
  it('redirects logged-out requests to /login even when ?preview=true is present', async () => {
    const envPath = path.join(process.cwd(), '.env.local')
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf8')
      for (const line of envContent.split(/\r?\n/)) {
        const match = line.match(/^([^=]+)=(.*)$/)
        if (match && !process.env[match[1]]) {
          process.env[match[1]] = match[2].trim()
        }
      }
    }

    const normalReq = new NextRequest('http://localhost:3000/today')
    const normalRes = await updateSession(normalReq)
    assert.strictEqual(normalRes.status, 307)
    const normalLocation = new URL(normalRes.headers.get('location')!)
    assert.strictEqual(normalLocation.pathname, '/login')

    const previewReq = new NextRequest('http://localhost:3000/today?preview=true')
    const previewRes = await updateSession(previewReq)
    assert.strictEqual(previewRes.status, 307)
    const previewLocation = new URL(previewRes.headers.get('location')!)
    assert.strictEqual(previewLocation.pathname, '/login')

    const loginReq = new NextRequest('http://localhost:3000/login')
    const loginRes = await updateSession(loginReq)
    assert.strictEqual(loginRes.headers.get('location'), null)
  })

  it('does not redirect logged-out requests to /api/notifications/cron to /login, while /today is redirected', async () => {
    const cronReq = new NextRequest('http://localhost:3000/api/notifications/cron')
    const cronRes = await updateSession(cronReq)
    assert.notStrictEqual(cronRes.status, 307)
    assert.strictEqual(cronRes.headers.get('location'), null)

    const todayReq = new NextRequest('http://localhost:3000/today')
    const todayRes = await updateSession(todayReq)
    assert.strictEqual(todayRes.status, 307)
    const todayLocation = new URL(todayRes.headers.get('location')!)
    assert.strictEqual(todayLocation.pathname, '/login')
  })
})
