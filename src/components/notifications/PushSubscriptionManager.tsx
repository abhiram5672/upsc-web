'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Bell, BellRing, Check, Loader2, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAppTheme } from '@/context/theme-context'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function PushSubscriptionManager() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [userId, setUserId] = useState<string | null>(null)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default')
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  // 1. Resolve current user
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setUserId(user.id)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  // 2. Register service worker and inspect existing subscription
  useEffect(() => {
    if (typeof window === 'undefined') return

    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setPermission('unsupported')
      return
    }

    setPermission(Notification.permission)

    // Check if dismissed in session
    const isDismissed = sessionStorage.getItem('upsc_push_prompt_dismissed') === 'true'
    if (isDismissed) setDismissed(true)

    // Register service worker
    navigator.serviceWorker
      .register('/sw.js')
      .then(async (registration) => {
        try {
          const sub = await registration.pushManager.getSubscription()
          if (sub) {
            setIsSubscribed(true)
            // Sync to database if user is known
            if (userId) {
              const p256dh = sub.toJSON().keys?.p256dh
              const auth = sub.toJSON().keys?.auth
              if (sub.endpoint && p256dh && auth) {
                const supabase = createClient()
                await supabase.from('push_subscriptions').upsert(
                  {
                    user_id: userId,
                    endpoint: sub.endpoint,
                    p256dh,
                    auth,
                  },
                  { onConflict: 'endpoint' }
                )
              }
            }
          }
        } catch (err) {
          console.warn('[WebPush] Error checking existing subscription:', err)
        }
      })
      .catch((err) => {
        console.warn('[WebPush] Service Worker registration failed:', err)
      })
  }, [userId])

  const handleSubscribe = async () => {
    if (typeof window === 'undefined') return
    if (!('serviceWorker' in navigator) || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return

    setLoading(true)
    try {
      const perm = await Notification.requestPermission()
      setPermission(perm)

      if (perm !== 'granted') {
        return
      }

      const registration = await navigator.serviceWorker.ready
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      const convertedVapidKey = urlBase64ToUint8Array(vapidKey)

      let sub = await registration.pushManager.getSubscription()
      if (!sub) {
        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertedVapidKey,
        })
      }

      const p256dh = sub.toJSON().keys?.p256dh
      const auth = sub.toJSON().keys?.auth

      if (sub.endpoint && p256dh && auth && userId) {
        const supabase = createClient()
        await supabase.from('push_subscriptions').upsert(
          {
            user_id: userId,
            endpoint: sub.endpoint,
            p256dh,
            auth,
          },
          { onConflict: 'endpoint' }
        )
      }

      setIsSubscribed(true)
    } catch (err) {
      console.error('[WebPush] Failed to subscribe user to background alerts:', err)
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

  // Only render banner if logged in, push is supported, permission is 'default' (not yet prompted), and not dismissed
  if (!userId || permission !== 'default' || isSubscribed || dismissed) {
    return null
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

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleSubscribe}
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
