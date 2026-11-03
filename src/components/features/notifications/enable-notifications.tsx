'use client'

import React, { useState, useEffect } from 'react'
import {
  Bell,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Info,
  Sparkles,
} from 'lucide-react'
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  disableNotifications,
  triggerTestNotification,
  type NotificationPermissionStatus,
} from '@/lib/firebase/notifications'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'
import { useAppTheme } from '@/context/theme-context'

export function EnableNotifications() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [status, setStatus] = useState<NotificationPermissionStatus>(() =>
    getNotificationPermissionStatus()
  )
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)
  const [testSent, setTestSent] = useState(false)

  const handleEnable = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const res = await requestNotificationPermission()
      setStatus(res.status)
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
      await disableNotifications()
      setStatus(getNotificationPermissionStatus())
    } catch (err: unknown) {
      setError(translateError(err, 'Disable notifications'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleTest = () => {
    triggerTestNotification()
    setTestSent(true)
    setTimeout(() => setTestSent(false), 3000)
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
                Firebase notifications enabled on this device
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                This device receives automated alerts whenever a revision schedule is created or updated.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1 sm:pt-0 shrink-0">
            <button
              type="button"
              onClick={handleTest}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5"
              title="Test notification"
            >
              <Sparkles className="size-3.5 text-amber-500" />
              <span>{testSent ? 'Sent!' : 'Test alert'}</span>
            </button>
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
              Firebase Push Notifications
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Get timely notifications whenever a revision is scheduled or due.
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
