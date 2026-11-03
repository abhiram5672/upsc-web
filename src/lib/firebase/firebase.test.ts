import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import { firebaseConfig, firebaseVapidKey } from './config'
import { getFirebaseApp, getMessagingIfSupported } from './client'
import { saveDeviceToken, deleteDeviceToken } from '../rpc/devices'
import {
  scheduleRevisionNotification,
  triggerTestNotification,
  getNotificationPermissionStatus,
  requestNotificationPermission,
  disableNotifications,
} from './notifications'

describe('Firebase Cloud Messaging & Device Token Setup', () => {
  it('1. config builds valid Firebase config without missing values', () => {
    assert.strictEqual(typeof firebaseConfig.apiKey, 'string')
    assert(firebaseConfig.apiKey.length > 0, 'apiKey must not be empty')
    assert.strictEqual(typeof firebaseConfig.projectId, 'string')
    assert(firebaseConfig.projectId.length > 0, 'projectId must not be empty')
    assert.strictEqual(typeof firebaseConfig.messagingSenderId, 'string')
    assert(firebaseConfig.messagingSenderId.length > 0, 'messagingSenderId must not be empty')
    assert.strictEqual(typeof firebaseConfig.appId, 'string')
    assert(firebaseConfig.appId.length > 0, 'appId must not be empty')
    assert.strictEqual(typeof firebaseVapidKey, 'string')
    assert(firebaseVapidKey.length > 0, 'vapidKey must not be empty')
  })

  it('2. client initializes app once without duplicates', () => {
    const app1 = getFirebaseApp()
    const app2 = getFirebaseApp()
    assert.strictEqual(app1, app2, 'getFirebaseApp should return singleton instance')
  })

  it('3. getMessagingIfSupported returns null on server-side or non-browser environment', async () => {
    const messaging = await getMessagingIfSupported()
    // In Node.js environment without window/serviceWorker, must return null
    assert.strictEqual(messaging, null)
  })

  it('4. service worker file exists and contains inlined public web config and notification handlers', () => {
    const swPath = path.resolve('public/firebase-messaging-sw.js')
    assert(fs.existsSync(swPath), 'public/firebase-messaging-sw.js must exist')
    const swContent = fs.readFileSync(swPath, 'utf8')

    // Must import Firebase compat scripts
    assert(swContent.includes('firebase-app-compat.js'))
    assert(swContent.includes('firebase-messaging-compat.js'))

    // Must initialize Firebase with inlined config
    assert(swContent.includes('firebase.initializeApp'))
    assert(swContent.includes(firebaseConfig.projectId))
    assert(swContent.includes(firebaseConfig.apiKey))

    // Must handle onBackgroundMessage and notificationclick
    assert(swContent.includes('messaging.onBackgroundMessage'))
    assert(swContent.includes('self.registration.showNotification'))
    assert(swContent.includes('notificationclick'))

    // Must NOT contain VAPID key or secret private keys
    assert(!swContent.includes(firebaseVapidKey), 'SW must not contain VAPID key')
  })

  it('5. devices RPC functions saveDeviceToken and deleteDeviceToken are exported', () => {
    assert.strictEqual(typeof saveDeviceToken, 'function')
    assert.strictEqual(typeof deleteDeviceToken, 'function')
  })

  it('6. scheduleRevisionNotification constructs proper notification details for upcoming revision', () => {
    const notif = scheduleRevisionNotification({
      topicTitle: 'Fundamental Rights',
      nextDueDate: '2026-11-10',
      stage: 1,
      totalStages: 3,
      paper: 'GS 2',
      subject: 'Polity',
    })

    assert.strictEqual(notif.title, 'Revision Scheduled 📅')
    assert(notif.body.includes('Fundamental Rights'))
    assert(notif.body.includes('Stage 1 of 3'))
    assert.strictEqual(notif.type, 'revision_scheduled')
  })

  it('7. scheduleRevisionNotification constructs mastery notification for completed topic', () => {
    const notif = scheduleRevisionNotification({
      topicTitle: 'Fiscal Policy',
      stage: 3,
      totalStages: 3,
      paper: 'GS 3',
      subject: 'Economy',
    })

    assert.strictEqual(notif.title, 'Topic Mastered! 🎓')
    assert(notif.body.includes('Fiscal Policy'))
    assert(notif.body.includes('All 3 spaced revision stages completed'))
  })

  it('8. triggerTestNotification constructs test study reminder', () => {
    const notif = triggerTestNotification()
    assert.strictEqual(notif.title, 'Study Reminder Alert 🔔')
    assert.strictEqual(notif.type, 'test')
  })

  it('9. getNotificationPermissionStatus returns unsupported in Node.js runtime', () => {
    const status = getNotificationPermissionStatus()
    assert.strictEqual(status, 'unsupported')
  })

  it('10. requestNotificationPermission and disableNotifications are exported functions', () => {
    assert.strictEqual(typeof requestNotificationPermission, 'function')
    assert.strictEqual(typeof disableNotifications, 'function')
  })
})
