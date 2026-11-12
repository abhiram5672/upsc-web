import { describe, it, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  TIMER_NOTIFICATION_TAG,
  getTimerNotificationPayload,
  getTimerActionUrl,
  showTimerNotification,
  closeTimerNotification,
  formatNotificationTime,
  NotificationPayloadOptions,
} from '../src/lib/focus/timer-notification'
import fs from 'node:fs'
import path from 'node:path'

interface MockNotificationApi {
  permission: NotificationPermission
  prototype: Record<string, unknown>
}

describe('Focus Timer Phone Notifications Suite', () => {
  const fixedStart = new Date('2026-11-12T14:30:00.000Z')
  const fixedPaused = new Date('2026-11-12T15:15:00.000Z')
  const formattedStart = formatNotificationTime(fixedStart)
  const formattedPaused = formatNotificationTime(fixedPaused)

  describe('1. Notification text & options for Running state', () => {
    it('constructs correct title, body, tag, renotify and action buttons', () => {
      const payload = getTimerNotificationPayload({
        activity: 'Current Affairs',
        start: fixedStart,
        isPaused: false,
      }, { supportsActions: true })

      assert.equal(payload.title, 'Studying: Current Affairs')
      assert.equal(payload.options.tag, TIMER_NOTIFICATION_TAG)
      assert.equal(payload.options.tag, 'revizora-timer')
      assert.equal(payload.options.body, `Running since ${formattedStart}`)
      assert.equal(payload.options.renotify, false)
      assert.equal(payload.options.requireInteraction, true)
      assert.equal(payload.options.data.url, '/focus')

      // Verifies Pause and Stop action buttons on supported environments (Android Chrome)
      assert(Array.isArray(payload.options.actions), 'actions must be present')
      assert.equal(payload.options.actions?.length, 2)
      assert.deepEqual(payload.options.actions?.[0], { action: 'pause', title: 'Pause' })
      assert.deepEqual(payload.options.actions?.[1], { action: 'stop', title: 'Stop' })
    })

    it('handles different activity labels dynamically', () => {
      const payloadAw = getTimerNotificationPayload({
        activity: 'Answer Writing Practice',
        start: fixedStart,
        isPaused: false,
      })
      assert.equal(payloadAw.title, 'Studying: Answer Writing Practice')

      const payloadRev = getTimerNotificationPayload({
        activity: 'Spaced Revision',
        start: fixedStart,
        isPaused: false,
      })
      assert.equal(payloadRev.title, 'Studying: Spaced Revision')
    })
  })

  describe('2. Notification text & options for Paused state', () => {
    it('constructs correct title, body with pause time, and Resume button', () => {
      const payload = getTimerNotificationPayload({
        activity: 'Current Affairs',
        start: fixedStart,
        isPaused: true,
        pausedAt: fixedPaused,
      }, { supportsActions: true })

      assert.equal(payload.title, 'Studying: Current Affairs')
      assert.equal(payload.options.tag, 'revizora-timer')
      assert.equal(payload.options.body, `Paused at ${formattedPaused}`)
      assert.equal(payload.options.renotify, false)

      // Verifies Resume button is present
      assert(Array.isArray(payload.options.actions))
      const resumeAction = payload.options.actions?.find((a) => a.action === 'resume')
      assert(resumeAction, 'Resume action must be present when paused')
      assert.equal(resumeAction?.title, 'Resume')

      // Stop action also remains available while paused
      const stopAction = payload.options.actions?.find((a) => a.action === 'stop')
      assert(stopAction, 'Stop action must be present when paused')
      assert.equal(stopAction?.title, 'Stop')
    })
  })

  describe('3. Action links open the right query', () => {
    it('maps pause action to /focus?timer=pause', () => {
      assert.equal(getTimerActionUrl('pause'), '/focus?timer=pause')
    })

    it('maps stop action to /focus?timer=stop', () => {
      assert.equal(getTimerActionUrl('stop'), '/focus?timer=stop')
    })

    it('maps resume action to /focus?timer=resume', () => {
      assert.equal(getTimerActionUrl('resume'), '/focus?timer=resume')
    })

    it('maps notification body tap / empty action to /focus', () => {
      assert.equal(getTimerActionUrl(null), '/focus')
      assert.equal(getTimerActionUrl(''), '/focus')
      assert.equal(getTimerActionUrl(undefined), '/focus')
    })
  })

  describe('4. iPhone & other browsers without action button support', () => {
    it('omits action buttons when supportsActions is false while keeping title and body intact', () => {
      const payloadRunning = getTimerNotificationPayload(
        {
          activity: 'Current Affairs',
          start: fixedStart,
          isPaused: false,
        },
        { supportsActions: false }
      )

      assert.equal(payloadRunning.title, 'Studying: Current Affairs')
      assert.equal(payloadRunning.options.body, `Running since ${formattedStart}`)
      assert.equal(payloadRunning.options.actions, undefined)
      assert.equal(payloadRunning.options.data.url, '/focus')

      const payloadPaused = getTimerNotificationPayload(
        {
          activity: 'Current Affairs',
          start: fixedStart,
          isPaused: true,
          pausedAt: fixedPaused,
        },
        { supportsActions: false }
      )

      assert.equal(payloadPaused.title, 'Studying: Current Affairs')
      assert.equal(payloadPaused.options.body, `Paused at ${formattedPaused}`)
      assert.equal(payloadPaused.options.actions, undefined)
      assert.equal(payloadPaused.options.data.url, '/focus')
    })
  })

  describe('5. Permission refused & stopped state handling', () => {
    const originalWindow = global.window
    const originalNotification = (global as unknown as { Notification?: unknown }).Notification

    afterEach(() => {
      global.window = originalWindow
      ;(global as unknown as { Notification?: unknown }).Notification = originalNotification
    })

    it('shows no notification when permission is refused (denied)', async () => {
      let showNotificationCalled = false

      const mockRegistration = {
        showNotification: async () => {
          showNotificationCalled = true
        },
        getNotifications: async () => [],
      } as unknown as ServiceWorkerRegistration

      // Mock window and Notification with 'denied' permission
      global.window = {} as unknown as Window & typeof globalThis
      ;(global as unknown as { Notification?: MockNotificationApi }).Notification = {
        permission: 'denied',
        prototype: {},
      }

      const result = await showTimerNotification(
        {
          activity: 'Current Affairs',
          start: fixedStart,
          isPaused: false,
        },
        mockRegistration
      )

      assert.equal(result, false, 'must return false when permission is denied')
      assert.equal(showNotificationCalled, false, 'showNotification must NOT be called when denied')
    })

    it('shows no notification when permission is default / not granted', async () => {
      let showNotificationCalled = false

      const mockRegistration = {
        showNotification: async () => {
          showNotificationCalled = true
        },
        getNotifications: async () => [],
      } as unknown as ServiceWorkerRegistration

      global.window = {} as unknown as Window & typeof globalThis
      ;(global as unknown as { Notification?: MockNotificationApi }).Notification = {
        permission: 'default',
        prototype: {},
      }

      const result = await showTimerNotification(
        {
          activity: 'Current Affairs',
          start: fixedStart,
          isPaused: false,
        },
        mockRegistration
      )

      assert.equal(result, false)
      assert.equal(showNotificationCalled, false)
    })

    it('shows notification when permission is granted', async () => {
      let shownTitle = ''
      let shownOptions: NotificationPayloadOptions | null = null

      const mockRegistration = {
        showNotification: async (title: string, options: NotificationPayloadOptions) => {
          shownTitle = title
          shownOptions = options
        },
        getNotifications: async () => [],
      } as unknown as ServiceWorkerRegistration

      global.window = {} as unknown as Window & typeof globalThis
      ;(global as unknown as { Notification?: MockNotificationApi }).Notification = {
        permission: 'granted',
        prototype: { actions: true },
      }

      const result = await showTimerNotification(
        {
          activity: 'Current Affairs',
          start: fixedStart,
          isPaused: false,
        },
        mockRegistration
      )

      assert.equal(result, true)
      assert.equal(shownTitle, 'Studying: Current Affairs')
      const options = shownOptions as NotificationPayloadOptions | null
      assert.equal(options?.tag, 'revizora-timer')
      assert.equal(options?.renotify, false)
    })

    it('closes notification on stopped state (state=null)', async () => {
      let closedCount = 0
      const mockNotifications = [
        {
          tag: 'revizora-timer',
          close: () => {
            closedCount++
          },
        },
      ]

      const mockRegistration = {
        showNotification: async () => {},
        getNotifications: async ({ tag }: { tag: string }) => {
          if (tag === 'revizora-timer') return mockNotifications
          return []
        },
      } as unknown as ServiceWorkerRegistration

      global.window = {} as unknown as Window & typeof globalThis
      ;(global as unknown as { Notification?: MockNotificationApi }).Notification = {
        permission: 'granted',
        prototype: {},
      }

      await showTimerNotification(null, mockRegistration)
      assert.equal(closedCount, 1, 'must close existing notification when timer state is null')

      await closeTimerNotification(mockRegistration)
      assert.equal(closedCount, 2, 'closeTimerNotification directly closes notification')
    })
  })

  describe('6. Service Worker notificationclick handler audit', () => {
    it('verifies scripts/build-sw.js includes revizora-timer routing for pause, stop, and resume', () => {
      const swBuildPath = path.resolve('scripts/build-sw.js')
      const swBuildContent = fs.readFileSync(swBuildPath, 'utf8')

      assert(swBuildContent.includes("revizora-timer"), 'build-sw.js must handle revizora-timer tag')
      assert(swBuildContent.includes("/focus?timer=pause"), 'build-sw.js must route pause to /focus?timer=pause')
      assert(swBuildContent.includes("/focus?timer=stop"), 'build-sw.js must route stop to /focus?timer=stop')
      assert(swBuildContent.includes("/focus?timer=resume"), 'build-sw.js must route resume to /focus?timer=resume')
      assert(!swBuildContent.includes("from('active_timer')"), 'Service worker must not access Supabase directly')
    })

    it('verifies public/firebase-messaging-sw.js is generated with notificationclick timer routing', () => {
      const swPath = path.resolve('public/firebase-messaging-sw.js')
      assert(fs.existsSync(swPath), 'public/firebase-messaging-sw.js must exist')
      const swContent = fs.readFileSync(swPath, 'utf8')

      assert(swContent.includes("revizora-timer"), 'firebase-messaging-sw.js must contain revizora-timer')
      assert(swContent.includes("/focus?timer=pause"), 'firebase-messaging-sw.js must route pause')
      assert(swContent.includes("/focus?timer=stop"), 'firebase-messaging-sw.js must route stop')
      assert(swContent.includes("/focus?timer=resume"), 'firebase-messaging-sw.js must route resume')
    })
  })
})
