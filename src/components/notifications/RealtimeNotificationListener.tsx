'use client'

import React, { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import {
  Bell,
  X,
  Coffee,
  Flame,
  AlertCircle,
  ExternalLink,
  Sparkles,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useQueryClient } from '@tanstack/react-query'
import { useAppTheme } from '@/context/theme-context'
import {
  triggerStudyBreakNotification,
  logDailyUserActivity,
} from '@/app/actions/notificationActions'
import type { RunningTimer } from '@/hooks/use-focus-timer'
import { closeTimerNotification } from '@/lib/focus/timer-notification'

interface ToastNotification {
  id: string
  title: string
  body: string
  action_route?: string
  priority?: 'normal' | 'high' | 'urgent'
  type?: string
  sender_name?: string
}

const BREAK_NOTIFIED_SESSION_KEY = 'upsc_break_notified_session'
const THREE_HOURS_MS = 3 * 60 * 60 * 1000 // 3 hours in milliseconds

export function RealtimeNotificationListener() {
  const queryClient = useQueryClient()
  const { currentAccentColor } = useAppTheme()
  const [userId, setUserId] = useState<string | null>(null)
  const [activeToast, setActiveToast] = useState<ToastNotification | null>(null)
  const [isClosing, setIsClosing] = useState(false)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  const dismissToast = useCallback(() => {
    setIsClosing(true)
    setTimeout(() => {
      setActiveToast(null)
      setIsClosing(false)
    }, 200)
  }, [])

  const showToast = useCallback((notif: ToastNotification) => {
    setActiveToast(notif)
    setIsClosing(false)

    // Notify other components (e.g. bell badge and notification page)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('upsc-new-notification'))
    }

    // Auto dismiss after 8 seconds
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      dismissToast()
    }, 8000)
  }, [dismissToast])

  // 1. Resolve current user ID and track auth state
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

  // 2. Log daily user activity on mount
  useEffect(() => {
    logDailyUserActivity()
  }, [])

  // 3. Supabase Realtime subscription on `notifications` table
  useEffect(() => {
    if (!userId) return

    const supabase = createClient()
    const channel = supabase
      .channel(`notifications-user-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const newRow = payload.new as ToastNotification
          if (newRow && newRow.title) {
            showToast(newRow)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, showToast])

  // 3b. Supabase Realtime subscription on `active_timer` to sync queries and close notifications on remote stop
  useEffect(() => {
    if (!userId) return

    const supabase = createClient()
    const channel = supabase
      .channel(`active-timer-user-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'active_timer',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          queryClient.invalidateQueries({ queryKey: ['active_timer'] })
          if (payload.eventType === 'DELETE') {
            closeTimerNotification()
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, queryClient])

  // 4. Check Missed Notifications on Login / App Open
  useEffect(() => {
    if (!userId || typeof window === 'undefined') return

    const checkMissedNotifications = async () => {
      try {
        const supabase = createClient()
        // Query the latest unread notification
        const { data, error } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', userId)
          .eq('is_read', false)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        if (error || !data) return

        // Prevent repeatedly toasting the exact same notification in the same session
        const lastToastedId = sessionStorage.getItem('upsc_last_toasted_missed_notif_id')
        if (lastToastedId === data.id) return

        sessionStorage.setItem('upsc_last_toasted_missed_notif_id', data.id)

        // Show toast popup for the missed notification
        showToast(data as ToastNotification)
      } catch (err) {
        console.warn('[RealtimeNotificationListener] Error fetching missed notifications on login:', err)
      }
    }

    checkMissedNotifications()
  }, [userId, showToast])

  // 5. 3-Hour Continuous Study Break Timer (triggers only while focus timer is running)
  useEffect(() => {
    if (typeof window === 'undefined') return

    const checkStudyBreak = async () => {
      try {
        // Read running timer from TanStack Query cache first (shared with use-focus-timer.ts)
        let activeTimer = queryClient.getQueryData<RunningTimer | null>(['active_timer'])

        // If not in cache or undefined, fetch from active_timer table
        if (activeTimer === undefined) {
          const supabase = createClient()
          const { data: { user } } = await supabase.auth.getUser()
          if (!user) return

          const { data, error } = await supabase
            .from('active_timer')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle()

          if (error || !data) return

          // Skip check if timer is paused
          const activeTimerData = data as Record<string, unknown>
          if (activeTimerData.paused_at) return

          activeTimer = {
            activity: data.activity as 'ca' | 'aw' | 'rev',
            subject: data.subject,
            topic: data.topic || '',
            start: new Date(data.start_time),
          }
        }

        // If no timer running, do nothing
        if (!activeTimer) return

        // Skip if paused (if paused property exists on cached object or data)
        const timerObj = activeTimer as unknown as Record<string, unknown>
        if (activeTimer.isPaused || activeTimer.pausedAt || timerObj.paused_at || timerObj.is_paused) return

        const startTimeMs = activeTimer.start.getTime()
        const sessionId = activeTimer.start.toISOString()
        const elapsed = Date.now() - startTimeMs

        // If elapsed is 3 hours or more and session hasn't been notified yet
        if (elapsed >= THREE_HOURS_MS) {
          const lastNotifiedSession = localStorage.getItem(BREAK_NOTIFIED_SESSION_KEY)
          if (lastNotifiedSession === sessionId) return

          // Mark session as notified before triggering to prevent double trigger
          localStorage.setItem(BREAK_NOTIFIED_SESSION_KEY, sessionId)

          const res = await triggerStudyBreakNotification()
          if (res.success && res.data) {
            showToast(res.data as ToastNotification)
          }
        }
      } catch (err) {
        console.warn('[RealtimeNotificationListener] Error checking active study timer break:', err)
      }
    }

    // Run check every 60 seconds
    const interval = setInterval(checkStudyBreak, 60 * 1000)

    return () => {
      clearInterval(interval)
    }
  }, [queryClient, showToast])

  if (!activeToast) return null

  const getPriorityBorder = (priority?: string) => {
    switch (priority) {
      case 'urgent':
        return '#EF4444'
      case 'high':
        return '#F59E0B'
      default:
        return currentAccentColor
    }
  }

  const getToastIcon = (type?: string) => {
    switch (type) {
      case 'GROUP_WAKEUP_POKE':
        return <Flame className="size-5 text-amber-500" />
      case 'STUDY_BREAK_3HR':
        return <Coffee className="size-5 text-emerald-500" />
      case 'PENDING_8PM':
        return <AlertCircle className="size-5 text-red-500" />
      default:
        return <Bell className="size-5 text-blue-500" />
    }
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed bottom-6 right-6 z-50 max-w-sm w-[calc(100vw-3rem)] pointer-events-auto"
    >
      <div
        className={`rounded-2xl border p-4 shadow-2xl backdrop-blur-2xl transition-all duration-200 border-white/60 dark:border-white/15 bg-white/95 dark:bg-[#0B1220]/95 text-slate-900 dark:text-white ${
          isClosing
            ? 'opacity-0 translate-y-3 scale-95'
            : 'animate-in fade-in slide-in-from-bottom-5 duration-300'
        }`}
        style={{
          borderLeftWidth: '4px',
          borderLeftColor: getPriorityBorder(activeToast.priority),
          boxShadow: '0 20px 48px -8px rgba(0,0,0,0.3)',
        }}
      >
        <div className="flex items-start gap-3">
          <div className="size-9 rounded-xl bg-black/5 dark:bg-white/5 flex items-center justify-center shrink-0 mt-0.5">
            {getToastIcon(activeToast.type)}
          </div>

          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
                {activeToast.title}
              </span>
              {activeToast.priority === 'urgent' && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-red-500/15 text-red-600 dark:text-red-400 uppercase">
                  Urgent
                </span>
              )}
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeToast.body}
            </p>

            {activeToast.action_route && (
              <div className="mt-2.5 flex items-center gap-2">
                <Link
                  prefetch={false}
                  href={activeToast.action_route}
                  onClick={dismissToast}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-900 dark:text-white hover:underline"
                  style={{ color: currentAccentColor }}
                >
                  <span>Open Target</span>
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={dismissToast}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
