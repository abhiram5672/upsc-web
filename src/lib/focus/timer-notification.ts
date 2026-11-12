/**
 * Helpers for persistent study timer notifications on Android and supported browsers.
 * Reuses the existing app service worker.
 */

export const TIMER_NOTIFICATION_TAG = 'revizora-timer'

export interface TimerNotificationState {
  activity: string
  start: Date
  isPaused?: boolean
  pausedAt?: Date | null
}

export interface NotificationPayloadOptions {
  tag: string
  body: string
  renotify: boolean
  requireInteraction: boolean
  icon: string
  badge: string
  data: {
    url: string
    action_route?: string
  }
  actions?: Array<{ action: string; title: string }>
}

export interface TimerNotificationPayload {
  title: string
  options: NotificationPayloadOptions
}

/**
 * Formats time for display in notification body (e.g. "02:30 PM" or "14:30").
 */
export function formatNotificationTime(date: Date): string {
  try {
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    return `${hours}:${minutes}`
  }
}

/**
 * Checks whether Notification action buttons are supported in the current environment.
 */
export function supportsNotificationActions(): boolean {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return false
  }
  return 'actions' in Notification.prototype
}

/**
 * Maps notification action clicks to their corresponding app query URLs.
 */
export function getTimerActionUrl(action?: string | null): string {
  if (action === 'pause') {
    return '/focus?timer=pause'
  }
  if (action === 'stop') {
    return '/focus?timer=stop'
  }
  if (action === 'resume') {
    return '/focus?timer=resume'
  }
  return '/focus'
}

/**
 * Constructs the notification title and options for running or paused states.
 */
export function getTimerNotificationPayload(
  state: TimerNotificationState,
  options?: { supportsActions?: boolean; formattedTime?: string }
): TimerNotificationPayload {
  const allowActions =
    options?.supportsActions !== undefined
      ? options.supportsActions
      : supportsNotificationActions()

  const title = `Studying: ${state.activity}`
  const isPaused = Boolean(state.isPaused)

  let body = ''
  let actions: Array<{ action: string; title: string }> | undefined

  if (isPaused) {
    const pauseTime = state.pausedAt || new Date()
    const formatted = options?.formattedTime || formatNotificationTime(pauseTime)
    body = `Paused at ${formatted}`
    if (allowActions) {
      actions = [
        { action: 'resume', title: 'Resume' },
        { action: 'stop', title: 'Stop' },
      ]
    }
  } else {
    const formatted = options?.formattedTime || formatNotificationTime(state.start)
    body = `Running since ${formatted}`
    if (allowActions) {
      actions = [
        { action: 'pause', title: 'Pause' },
        { action: 'stop', title: 'Stop' },
      ]
    }
  }

  const payloadOptions: NotificationPayloadOptions = {
    tag: TIMER_NOTIFICATION_TAG,
    body,
    renotify: false,
    requireInteraction: true,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: {
      url: '/focus',
      action_route: '/focus',
    },
  }

  if (actions && actions.length > 0) {
    payloadOptions.actions = actions
  }

  return {
    title,
    options: payloadOptions,
  }
}

/**
 * Requests Notification permission safely without blocking timer execution.
 */
export async function requestTimerNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  if (Notification.permission !== 'default') {
    return Notification.permission
  }
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

/**
 * Displays or updates the persistent study timer notification using the active service worker.
 * Returns false if permission is denied or unsupported.
 */
export async function showTimerNotification(
  state: TimerNotificationState | null,
  customRegistration?: ServiceWorkerRegistration
): Promise<boolean> {
  const notifObj =
    typeof Notification !== 'undefined'
      ? Notification
      : typeof window !== 'undefined' && 'Notification' in window
        ? window.Notification
        : null

  if (!notifObj || notifObj.permission !== 'granted') {
    return false
  }

  try {
    let registration = customRegistration
    if (!registration && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      registration = await navigator.serviceWorker.ready
    }

    if (!registration) {
      return false
    }

    if (!state) {
      await closeTimerNotification(registration)
      return true
    }

    const payload = getTimerNotificationPayload(state)
    await registration.showNotification(payload.title, payload.options)
    return true
  } catch (err) {
    console.warn('[TimerNotification] Failed to show/update notification:', err)
    return false
  }
}

/**
 * Closes the persistent timer notification if present.
 */
export async function closeTimerNotification(
  customRegistration?: ServiceWorkerRegistration
): Promise<void> {
  try {
    let registration = customRegistration
    if (!registration) {
      if (
        typeof window === 'undefined' ||
        typeof navigator === 'undefined' ||
        !('serviceWorker' in navigator)
      ) {
        return
      }
      registration = await navigator.serviceWorker.ready
    }
    if (!registration) return

    const notifications = await registration.getNotifications({
      tag: TIMER_NOTIFICATION_TAG,
    })
    for (const notif of notifications) {
      notif.close()
    }
  } catch (err) {
    console.warn('[TimerNotification] Failed to close notification:', err)
  }
}
