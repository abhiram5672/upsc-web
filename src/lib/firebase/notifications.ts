'use client'

import { getToken, onMessage, type MessagePayload } from 'firebase/messaging'
import { getMessagingIfSupported } from './client'
import { firebaseVapidKey } from './config'
import { saveDeviceToken, deleteDeviceToken } from '@/lib/rpc/devices'

export const DEVICE_TOKEN_KEY = 'upsc_device_token'
export const NOTIFICATIONS_STORAGE_KEY = 'upsc_recent_notifications'
export const UPSC_NOTIFICATION_EVENT = 'upsc-notification'

export interface InAppNotification {
  id: string
  title: string
  body: string
  timestamp: number
  url?: string
  type?: 'revision_scheduled' | 'fcm' | 'test'
}

export interface ScheduledRevisionNotificationInfo {
  topicTitle: string
  nextDueDate?: string | null
  stage: number
  totalStages: number
  paper?: string
  subject?: string
  isExam?: boolean
}

export type NotificationPermissionStatus =
  | 'idle'
  | 'unsupported'
  | 'denied'
  | 'enabled'

/**
 * Checks current notification permission and device registration state
 */
export function getNotificationPermissionStatus(): NotificationPermissionStatus {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator)
  ) {
    return 'unsupported'
  }

  if (Notification.permission === 'denied') {
    return 'denied'
  }

  if (Notification.permission === 'granted') {
    const savedToken = localStorage.getItem(DEVICE_TOKEN_KEY)
    if (savedToken) {
      return 'enabled'
    }
    return 'idle'
  }

  return 'idle'
}

/**
 * Requests browser permission, registers service worker, gets FCM token,
 * and saves device token to Supabase device_tokens table.
 */
export async function requestNotificationPermission(): Promise<{
  status: NotificationPermissionStatus
  token: string | null
}> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator)
  ) {
    return { status: 'unsupported', token: null }
  }

  const permission = await Notification.requestPermission()
  if (permission === 'denied') {
    return { status: 'denied', token: null }
  }

  if (permission !== 'granted') {
    return { status: 'idle', token: null }
  }

  // Register service worker
  const registration = await navigator.serviceWorker.register(
    '/firebase-messaging-sw.js',
    { scope: '/' }
  )
  await navigator.serviceWorker.ready

  const messaging = await getMessagingIfSupported()
  if (!messaging) {
    return { status: 'unsupported', token: null }
  }

  const token = await getToken(messaging, {
    vapidKey: firebaseVapidKey,
    serviceWorkerRegistration: registration,
  })

  if (!token) {
    throw new Error('Failed to retrieve notification token from Firebase.')
  }

  // Save to Supabase (best-effort)
  try {
    await saveDeviceToken(token)
  } catch (err) {
    console.warn('Could not sync device token:', err)
  }

  // Store in local storage
  try {
    localStorage.setItem(DEVICE_TOKEN_KEY, token)
  } catch {
    // Ignore storage errors
  }

  return { status: 'enabled', token }
}

/**
 * Unregisters notification device token
 */
export async function disableNotifications(): Promise<void> {
  if (typeof window === 'undefined') return
  const token = localStorage.getItem(DEVICE_TOKEN_KEY)
  if (token) {
    await deleteDeviceToken(token)
    localStorage.removeItem(DEVICE_TOKEN_KEY)
  }
}

/**
 * Dispatches an in-app and system notification when a foreground FCM message arrives
 */
export function initForegroundMessaging(
  onReceived?: (notif: InAppNotification) => void
): () => void {
  if (typeof window === 'undefined') return () => {}

  let unsubscribe: (() => void) | null = null

  getMessagingIfSupported().then((messaging) => {
    if (!messaging) return

    unsubscribe = onMessage(messaging, (payload: MessagePayload) => {
      const title =
        payload.notification?.title ||
        payload.data?.title ||
        'revizora'
      const body =
        payload.notification?.body ||
        payload.data?.body ||
        'You have a new update.'
      const url = payload.data?.url || '/revise'

      const notifItem: InAppNotification = {
        id: `fcm-${Date.now()}-${Math.random()}`,
        title,
        body,
        timestamp: Date.now(),
        url,
        type: 'fcm',
      }

      // 1. Dispatch custom window event for in-app toast
      window.dispatchEvent(
        new CustomEvent(UPSC_NOTIFICATION_EVENT, { detail: notifItem })
      )

      // 2. Trigger native notification if document is not visible
      if (document.visibilityState !== 'visible' && 'Notification' in window) {
        showSystemNotification(title, {
          body,
          icon: '/icon.svg',
          badge: '/icon.svg',
          data: { url },
        })
      }

      if (onReceived) {
        onReceived(notifItem)
      }
    })
  })

  return () => {
    if (unsubscribe) {
      unsubscribe()
    }
  }
}

/**
 * Displays a native browser notification via Service Worker or Notification API
 */
export async function showSystemNotification(
  title: string,
  options?: NotificationOptions
): Promise<void> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return
  }

  const defaultOptions: NotificationOptions = {
    icon: '/icon.svg',
    badge: '/icon.svg',
    ...options,
  }

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready
      if (registration && registration.showNotification) {
        await registration.showNotification(title, defaultOptions)
        return
      }
    }
  } catch {
    // Fall back to Notification constructor
  }

  try {
    new Notification(title, defaultOptions)
  } catch {
    // Ignore notification constructor errors (e.g. on mobile browsers requiring SW)
  }
}

function formatReadableDate(dateStr?: string | null): string {
  if (!dateStr) return 'soon'
  try {
    const parts = dateStr.split('T')[0].split('-').map(Number)
    if (parts.length === 3) {
      const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      })
    }
    return dateStr
  } catch {
    return dateStr
  }
}

/**
 * Triggers and records a notification whenever a revision is scheduled.
 * Displays system notification (if allowed) and dispatches an in-app glass alert.
 */
export function scheduleRevisionNotification(
  info: ScheduledRevisionNotificationInfo
): InAppNotification {
  const isMastered = info.stage >= info.totalStages

  let title: string
  let body: string

  if (isMastered) {
    title = info.isExam ? 'Exam Revisions Mastered! 🎓' : 'Topic Mastered! 🎓'
    body = `All ${info.totalStages} spaced revision stages completed for "${info.topicTitle}". Outstanding effort!`
  } else {
    const formattedDate = formatReadableDate(info.nextDueDate)
    const stageText = `Stage ${info.stage} of ${info.totalStages}`
    title = info.isExam ? 'Exam Revision Scheduled 📅' : 'Revision Scheduled 📅'
    body = `Next revision for "${info.topicTitle}" scheduled for ${formattedDate} (${stageText}).`
  }

  const notifItem: InAppNotification = {
    id: `rev-${Date.now()}-${Math.random()}`,
    title,
    body,
    timestamp: Date.now(),
    url: '/revise',
    type: 'revision_scheduled',
  }

  // 1. Show native browser notification if granted
  showSystemNotification(title, {
    body,
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: `revision-${Date.now()}`,
    data: { url: '/revise' },
  })

  // 2. Dispatch custom in-app event for immediate visual feedback
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(UPSC_NOTIFICATION_EVENT, { detail: notifItem })
    )

    // Store in recent notifications
    try {
      const stored = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY)
      const list: InAppNotification[] = stored ? JSON.parse(stored) : []
      const updated = [notifItem, ...list.slice(0, 19)]
      localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(updated))
    } catch {
      // Ignore local storage error
    }
  }

  return notifItem
}

/**
 * Triggers a test notification to verify Firebase notification setup
 */
export function triggerTestNotification(): InAppNotification {
  const notifItem: InAppNotification = {
    id: `test-${Date.now()}`,
    title: 'Study Reminder Alert 🔔',
    body: 'Firebase Cloud Messaging is connected and notifications are active!',
    timestamp: Date.now(),
    url: '/revise',
    type: 'test',
  }

  showSystemNotification(notifItem.title, {
    body: notifItem.body,
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: `test-${Date.now()}`,
  })

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(UPSC_NOTIFICATION_EVENT, { detail: notifItem })
    )
  }

  return notifItem
}
