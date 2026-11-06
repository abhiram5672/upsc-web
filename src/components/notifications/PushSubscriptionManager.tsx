'use client'

import React, { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Bell, BellRing, Loader2, X, AlertCircle } from 'lucide-react'
import { useAppTheme } from '@/context/theme-context'
import { createClient } from '@/lib/supabase/client'
import {
  requestNotificationPermission,
  getNotificationPermissionStatus,
  DEVICE_TOKEN_KEY,
} from '@/lib/firebase/notifications'
import { translateError } from '@/lib/errors/translate-error'

export function PushSubscriptionManager() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const pathname = usePathname()
  const isDashboard = pathname === '/' || pathname === '/today'

  const [mounted, setMounted] = useState(false)
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // 1. Listen for auth changes to reset once-per-login session dismissal on sign out
  useEffect(() => {
    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        sessionStorage.removeItem('upsc_push_prompt_dismissed')
        setDismissed(false)
        setIsSubscribed(false)
      } else if (event === 'SIGNED_IN') {
        const hasSavedToken = Boolean(localStorage.getItem(DEVICE_TOKEN_KEY))
        if (hasSavedToken) {
          setIsSubscribed(true)
        }
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  // 2. Check existing device token and session dismissal on mount
  useEffect(() => {
    setMounted(true)

    // Check if dismissed for this login session
    const isDismissed = sessionStorage.getItem('upsc_push_prompt_dismissed') === 'true'
    if (isDismissed) {
      setDismissed(true)
      return
    }

    // Hide if device already has a saved token or is enabled
    const hasSavedToken = Boolean(localStorage.getItem(DEVICE_TOKEN_KEY))
    const status = getNotificationPermissionStatus()

    if (hasSavedToken || status === 'enabled') {
      setIsSubscribed(true)
    }
  }, [])

  // Call the shared enable function from Settings Notifications toggle
  const handleEnableAlerts = async () => {
    setLoading(true)
    setErrorMessage(null)

    try {
      const res = await requestNotificationPermission()
      if (res.status === 'enabled') {
        setIsSubscribed(true)
      } else if (res.status === 'denied') {
        setErrorMessage(
          'Notifications are blocked by your browser. Please allow notifications in your browser site settings.'
        )
      } else if (res.status === 'unsupported') {
        setErrorMessage('Push notifications are not supported on this browser.')
      } else {
        setErrorMessage('Notification permission was not granted.')
      }
    } catch (err: unknown) {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        setIsSubscribed(true)
      } else {
        const translated = translateError(err, 'Enable notifications')
        setErrorMessage(
          translated.message || (err as Error).message || 'Failed to enable notifications.'
        )
      }
    } finally {
      setLoading(false)
    }
  }

  const handleDismiss = () => {
    setDismissed(true)
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('upsc_push_prompt_dismissed', 'true')
    }
  }

  // Only render on dashboard for users without a device token, once per login
  if (!mounted || !isDashboard || dismissed || isSubscribed) {
    return null
  }

  if (typeof window !== 'undefined') {
    const hasSavedToken = Boolean(localStorage.getItem(DEVICE_TOKEN_KEY))
    if (hasSavedToken) {
      return null
    }
  }

  return (
    <div
      role="region"
      aria-label="Push Notification Permission Prompt"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-40 max-w-md animate-in fade-in slide-in-from-bottom-4 duration-300 pointer-events-auto"
    >
      <div className="rounded-2xl border border-white/60 dark:border-white/10 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-xl p-4 shadow-2xl flex items-start gap-3 text-slate-900 dark:text-white">
        <div
          className="size-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
          style={{
            backgroundColor: `${currentAccentColor}1A`,
            color: currentAccentColor,
          }}
        >
          <BellRing className="size-5" />
        </div>

        <div className="flex-1 min-w-0 pr-1">
          <h4 className="text-xs sm:text-sm font-bold tracking-tight">
            Enable Background Alerts
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
            Get Manglish study reminders, 6 PM / 8 PM check-ins, and squad wake-up pokes even when the app is closed!
          </p>

          {/* Error Message Display on Failure */}
          {errorMessage && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
              <span className="leading-snug">{errorMessage}</span>
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleEnableAlerts}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              {loading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Bell className="size-3.5" />
              )}
              <span>Enable Alerts</span>
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              Later
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          aria-label="Dismiss banner"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  )
}
