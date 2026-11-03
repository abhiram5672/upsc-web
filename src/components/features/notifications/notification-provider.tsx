'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  Bell,
  Calendar,
  CheckCircle2,
  X,
  ExternalLink,
} from 'lucide-react'
import {
  initForegroundMessaging,
  UPSC_NOTIFICATION_EVENT,
  type InAppNotification,
} from '@/lib/firebase/notifications'
import { useAppTheme } from '@/context/theme-context'

export function NotificationProvider({
  children,
}: {
  children?: React.ReactNode
}) {
  const { currentAccentColor } = useAppTheme()
  const [notifications, setNotifications] = useState<InAppNotification[]>([])

  const addNotification = useCallback((item: InAppNotification) => {
    setNotifications((prev) => [item, ...prev.slice(0, 2)]) // Show up to 3 notifications
  }, [])

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return

    // 1. Initialize Firebase foreground message listener
    const cleanupMessaging = initForegroundMessaging((notif) => {
      addNotification(notif)
    })

    // 2. Listen for custom notification events (e.g. revision scheduled, test alerts)
    const handleCustomEvent = (event: Event) => {
      const customEvent = event as CustomEvent<InAppNotification>
      if (customEvent.detail) {
        addNotification(customEvent.detail)
      }
    }

    window.addEventListener(UPSC_NOTIFICATION_EVENT, handleCustomEvent)

    return () => {
      cleanupMessaging()
      window.removeEventListener(UPSC_NOTIFICATION_EVENT, handleCustomEvent)
    }
  }, [addNotification])

  return (
    <>
      {children}

      {/* Floating Notification Toast Container */}
      <div
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-50 flex flex-col gap-2.5 max-w-[380px] w-[calc(100vw-32px)] pointer-events-none"
        aria-live="polite"
      >
        {notifications.map((notif) => (
          <NotificationToastItem
            key={notif.id}
            notification={notif}
            accentColor={currentAccentColor}
            onDismiss={() => removeNotification(notif.id)}
          />
        ))}
      </div>
    </>
  )
}

function NotificationToastItem({
  notification,
  accentColor,
  onDismiss,
}: {
  notification: InAppNotification
  accentColor: string
  onDismiss: () => void
}) {
  const [isClosing, setIsClosing] = useState(false)

  const handleClose = useCallback(() => {
    setIsClosing(true)
    setTimeout(() => {
      onDismiss()
    }, 200)
  }, [onDismiss])

  useEffect(() => {
    // Auto dismiss after 6 seconds
    const timer = setTimeout(() => {
      handleClose()
    }, 6000)

    return () => clearTimeout(timer)
  }, [handleClose])

  const isMastered = notification.title.includes('Mastered') || notification.title.includes('Complete')
  const isExam = notification.title.includes('Exam')

  return (
    <div
      role="alert"
      className={`pointer-events-auto rounded-2xl border p-4 shadow-xl backdrop-blur-xl transition-all duration-200 ${
        isClosing
          ? 'opacity-0 translate-y-[-8px] scale-95'
          : 'animate-in fade-in slide-in-from-top-4 duration-300'
      } border-white/60 dark:border-white/15 bg-white/90 dark:bg-[#0B1220]/95 text-slate-900 dark:text-white shadow-[0_12px_32px_rgba(0,0,0,0.15)]`}
      style={{
        borderLeftWidth: '4px',
        borderLeftColor: isMastered ? '#10B981' : isExam ? '#6366F1' : accentColor,
      }}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div
          className="size-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
          style={{
            backgroundColor: isMastered
              ? 'rgba(16, 185, 129, 0.15)'
              : isExam
              ? 'rgba(99, 102, 241, 0.15)'
              : `${accentColor}1F`,
            color: isMastered ? '#10B981' : isExam ? '#6366F1' : accentColor,
          }}
        >
          {isMastered ? (
            <CheckCircle2 className="size-4.5" />
          ) : isExam ? (
            <Calendar className="size-4.5" />
          ) : (
            <Bell className="size-4.5" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 pr-1">
          <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
            {notification.title}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed line-clamp-3">
            {notification.body}
          </p>

          {notification.url && (
            <div className="mt-2.5 flex items-center gap-2">
              <Link
                href={notification.url}
                onClick={handleClose}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:underline"
              >
                <span>View Revision Schedule</span>
                <ExternalLink className="size-3" />
              </Link>
            </div>
          )}
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          aria-label="Dismiss notification"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  )
}
