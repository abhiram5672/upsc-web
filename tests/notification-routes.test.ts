import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import templatesData from '../src/lib/constants/notificationTemplates.json'

const FORBIDDEN_ROUTES = ['/dashboard', '/tests', '/revisions', '/daily-focus']
const VALID_ROUTE_PREFIXES = [
  '/today',
  '/focus',
  '/revise',
  '/syllabus',
  '/pts',
  '/ncert',
  '/classes',
  '/groups',
  '/analytics',
  '/settings',
  '/profile',
  '/notifications',
]

describe('Notification Routes & Prefetch Configuration', () => {
  const templates = Object.entries(templatesData.notification_templates).flatMap(
    ([type, items]) => items.map((item) => ({ ...item, category: type }))
  )

  it('1. verifies notificationTemplates.json has entries and valid structure', () => {
    assert.ok(templates.length > 0, 'Templates should not be empty')
    assert.strictEqual(templates.length, 92, 'Expected exactly 92 notification templates')
  })

  it('2. confirms no template action_route is in the forbidden list', () => {
    for (const t of templates) {
      assert.ok(
        !FORBIDDEN_ROUTES.includes(t.action_route),
        `Template "${t.id}" (${t.category}) has forbidden action_route "${t.action_route}". Allowed routes must not be in: ${FORBIDDEN_ROUTES.join(', ')}`
      )
    }
  })

  it('3. confirms every template action_route starts with a valid app route', () => {
    for (const t of templates) {
      assert.ok(
        typeof t.action_route === 'string' && t.action_route.startsWith('/'),
        `Template "${t.id}" must have action_route starting with "/"`
      )

      const matchesValidRoute = VALID_ROUTE_PREFIXES.some(
        (prefix) => t.action_route === prefix || t.action_route.startsWith(prefix + '/') || t.action_route.startsWith(prefix + '?')
      )

      assert.ok(
        matchesValidRoute,
        `Template "${t.id}" (${t.category}) action_route "${t.action_route}" must match one of valid app routes: ${VALID_ROUTE_PREFIXES.join(', ')}`
      )
    }
  })

  it('4. verifies notifications-view.tsx disables prefetch on action_route Link', () => {
    const filePath = path.join(process.cwd(), 'src/components/features/notifications/notifications-view.tsx')
    const content = fs.readFileSync(filePath, 'utf8')

    assert.ok(
      content.includes('prefetch={false}'),
      'notifications-view.tsx must include prefetch={false} on action_route Link'
    )
    assert.match(
      content,
      /<Link[^>]*prefetch=\{false\}[^>]*href=\{notif\.action_route\}|<Link[^>]*href=\{notif\.action_route\}[^>]*prefetch=\{false\}/,
      'Link with href={notif.action_route} must have prefetch={false}'
    )
  })

  it('5. verifies RealtimeNotificationListener.tsx disables prefetch on action_route Link', () => {
    const filePath = path.join(process.cwd(), 'src/components/notifications/RealtimeNotificationListener.tsx')
    const content = fs.readFileSync(filePath, 'utf8')

    assert.ok(
      content.includes('prefetch={false}'),
      'RealtimeNotificationListener.tsx must include prefetch={false} on action_route Link'
    )
    assert.match(
      content,
      /<Link[^>]*prefetch=\{false\}[^>]*href=\{activeToast\.action_route\}|<Link[^>]*href=\{activeToast\.action_route\}[^>]*prefetch=\{false\}/,
      'Link with href={activeToast.action_route} must have prefetch={false}'
    )
  })
})
