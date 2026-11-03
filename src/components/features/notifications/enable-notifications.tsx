'use client'

import React, { useState, useEffect } from 'react'
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ShieldAlert,
  Info,
  RotateCcw,
} from 'lucide-react'
import { getToken } from 'firebase/messaging'
import { getMessagingIfSupported } from '@/lib/firebase/client'
import { firebaseVapidKey } from '@/lib/firebase/config'
import { saveDeviceToken, deleteDeviceToken } from '@/lib/rpc/devices'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'
import { useAppTheme } from '@/context/theme-context'

export type NotificationStatus =
  | 'idle'
  | 'unsupported'
  | 'denied'
  | 'enabled'

const STORAGE_KEY = 'upsc_device_token'

export function EnableNotifications() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [status, setStatus] = useState<NotificationStatus>('idle')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)

  useEffect(() => {
    // Check initial browser capability and permission
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator)
    ) {
      setStatus('unsupported')
      return
    }

    if (Notification.permission === 'denied') {
      setStatus('denied')
      return
    }

    if (Notification.permission === 'granted') {
      const savedToken = localStorage.getItem(STORAGE_KEY)
      if (savedToken) {
        setStatus('enabled')
      } else {
        setStatus('idle')
      }
      return
    }

    setStatus('idle')
  }, [])

  const handleEnable = async () => {
    setIsLoading(true)
    setError(null)

    try {
      // 1. Verify browser support
      if (
        typeof window === 'undefined' ||
        !('Notification' in window) ||
        !('serviceWorker' in navigator)
      ) {
        setStatus('unsupported')
        return
      }

      // 2. Request browser permission
      const permission = await Notification.requestPermission()
      if (permission === 'denied') {
        setStatus('denied')
        return
      }

      if (permission !== 'granted') {
        // User dismissed the permission dialog
        return
      }

      // 3. Register service worker
      const registration = await navigator.serviceWorker.register(
        '/firebase-messaging-sw.js'
      )
      await navigator.serviceWorker.ready

      // 4. Check Firebase messaging support and get instance
      const messaging = await getMessagingIfSupported()
      if (!messaging) {
        setStatus('unsupported')
        return
      }

      // 5. Get FCM device token using VAPID key
      const token = await getToken(messaging, {
        vapidKey: firebaseVapidKey,
        serviceWorkerRegistration: registration,
      })

      if (!token) {
        throw new Error('Failed to retrieve notification token from Firebase.')
      }

      // 6. Save device token to Supabase
      await saveDeviceToken(token)

      // Store token locally
      try {
        localStorage.setItem(STORAGE_KEY, token)
      } catch {
        // Ignore localStorage restrictions
      }

      setStatus('enabled')
    } catch (err: unknown) {
      setError(translateError(err, 'Enable notifications'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleDisable = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const token = localStorage.getItem(STORAGE_KEY)
      if (token) {
        await deleteDeviceToken(token)
      }
      localStorage.removeItem(STORAGE_KEY)
      setStatus(Notification.permission === 'denied' ? 'denied' : 'idle')
    } catch (err: unknown) {
      setError(translateError(err, 'Disable notifications'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Error state */}
      {error && (
        <ErrorMessage
          title={error.title}
          message={error.message}
          action={error.action}
          onRetry={handleEnable}
        />
      )}

      {/* 1. Unsupported Browser State */}
      {status === 'unsupported' && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 text-amber-800 dark:text-amber-300">
          <Info className="size-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-semibold">
              Notifications not supported in this browser
            </p>
            <p className="text-xs text-amber-700/90 dark:text-amber-400/80 leading-relaxed">
              Your current browser does not support web push notifications or service workers.
              For notifications, please open this app in Google Chrome, Microsoft Edge, Firefox, or Safari on macOS/iOS.
            </p>
          </div>
        </div>
      )}

      {/* 2. Permission Denied State */}
      {status === 'denied' && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-red-500/20 bg-red-500/5 text-red-800 dark:text-red-300">
          <ShieldAlert className="size-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
          <div className="space-y-2">
            <div>
              <p className="text-xs sm:text-sm font-semibold">
                Notifications are blocked
              </p>
              <p className="text-xs text-red-700/90 dark:text-red-400/80 leading-relaxed mt-0.5">
                Your browser is currently blocking notifications for this site.
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-black/5 dark:bg-white/5 text-[11px] sm:text-xs text-slate-700 dark:text-slate-300 space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white">
                How to re-enable in your browser:
              </p>
              <ol className="list-decimal list-inside space-y-0.5 text-slate-600 dark:text-slate-400">
                <li>Click the tune / lock icon in your browser address bar (next to the URL).</li>
                <li>Find <span className="font-semibold text-slate-800 dark:text-slate-200">Notifications</span> and change it to <span className="font-semibold text-slate-800 dark:text-slate-200">Allow</span>.</li>
                <li>Reload this page and click &quot;Enable notifications&quot;.</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* 3. Enabled State */}
      {status === 'enabled' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-800 dark:text-emerald-300">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <div>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                Notifications enabled on this device
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                This browser is registered to receive study updates and revision reminders.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1 sm:pt-0">
            <button
              type="button"
              onClick={handleEnable}
              disabled={isLoading}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer text-slate-700 dark:text-slate-300 disabled:opacity-50"
              title="Refresh registration token"
            >
              Sync
            </button>
            <button
              type="button"
              onClick={handleDisable}
              disabled={isLoading}
              className="text-xs font-medium px-3 py-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              Disable
            </button>
          </div>
        </div>
      )}

      {/* 4. Idle / Default State */}
      {status === 'idle' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white">
              Push notifications
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Get timely alerts for daily study schedules and spaced revisions.
            </p>
          </div>

          <button
            type="button"
            onClick={handleEnable}
            disabled={isLoading}
            className="w-full sm:w-auto h-10 px-5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-all hover:opacity-95 active:scale-95 disabled:opacity-50 cursor-pointer"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Enabling notifications...</span>
              </>
            ) : (
              <>
                <Bell className="size-4" />
                <span>Enable notifications</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  )
}
