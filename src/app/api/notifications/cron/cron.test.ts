import { describe, it } from 'node:test'
import assert from 'node:assert'
import { NextRequest } from 'next/server'
import { GET } from './route'

describe('Cron Notifications API Route (/api/notifications/cron)', () => {
  it('1. returns 400 Bad Request when ?type is missing or invalid', async () => {
    const req = new NextRequest('http://localhost:3000/api/notifications/cron')
    const res = await GET(req)
    assert.strictEqual(res.status, 400)
    const json = await res.json()
    assert.strictEqual(json.success, false)
    assert(json.error.includes('Allowed types: MORNING, INACTIVITY_6PM, PENDING_8PM'))
  })

  it('2. handles MORNING cron request and returns 200 with payload', async () => {
    const req = new NextRequest('http://localhost:3000/api/notifications/cron?type=MORNING')
    const res = await GET(req)
    assert.strictEqual(res.status, 200)
    const json = await res.json()
    assert.strictEqual(json.success, true)
    assert.strictEqual(json.type, 'MORNING')
    assert.strictEqual(typeof json.date, 'string')
    assert.strictEqual(json.timeZone, 'Asia/Kolkata')
    assert(Array.isArray(json.notifications))
    assert(json.notifications.length > 0)
    assert(json.notifications[0].notification.title.length > 0)
  })

  it('3. handles INACTIVITY_6PM cron request and returns 200 with payload', async () => {
    const req = new NextRequest('http://localhost:3000/api/notifications/cron?type=INACTIVITY_6PM')
    const res = await GET(req)
    assert.strictEqual(res.status, 200)
    const json = await res.json()
    assert.strictEqual(json.success, true)
    assert.strictEqual(json.type, 'INACTIVITY_6PM')
    assert(Array.isArray(json.notifications))
    assert(json.notifications.length > 0)
    assert(json.notifications[0].notification.body.includes('6 PM') || json.notifications[0].notification.body.includes('syllabus'))
  })

  it('4. handles PENDING_8PM cron request and returns 200 with payload', async () => {
    const req = new NextRequest('http://localhost:3000/api/notifications/cron?type=PENDING_8PM')
    const res = await GET(req)
    assert.strictEqual(res.status, 200)
    const json = await res.json()
    assert.strictEqual(json.success, true)
    assert.strictEqual(json.type, 'PENDING_8PM')
    assert(Array.isArray(json.notifications))
    assert(json.notifications.length > 0)
    assert(json.notifications[0].notification.body.includes('8 PM'))
  })
})
