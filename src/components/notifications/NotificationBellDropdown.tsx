'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  Sparkles,
  ExternalLink,
  Flame,
  Coffee,
  AlertCircle,
} from 'lucide-react'
import { useAppTheme } from '@/context/theme-context'
import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '@/app/actions/notificationActions'

export interface AppNotification {
  id: string
  user_id: string
  sender_name?: string
  type: string
  title: string
  body: string
  action_route?: string
  priority?: 'normal' | 'high' | 'urgent'
  is_read: boolean
  created_at: string
}

export function NotificationBellDropdown() {
  const { currentAccentColor } = useAppTheme()
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const loadNotifications = useCallback(async () => {
    try {
      setIsLoading(true)
      const list = (await getUserNotifications()) as AppNotification[]
      setNotifications(list || [])
    } catch {
      // Soft fail
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadNotifications()

    // Listen for custom event triggered by realtime listener
    const handleNewNotif = () => {
      loadNotifications()
    }

    window.addEventListener('upsc-new-notification', handleNewNotif)
    return () => {
      window.removeEventListener('upsc-new-notification', handleNewNotif)
    }
  }, [loadNotifications])

  // Click outside listener to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const unreadCount = notifications.filter((n) => !n.is_read).length

  const handleMarkAsRead = async (id: string) => {
    await markNotificationAsRead(id)
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    )
  }

  const handleMarkAllRead = async () => {
    await markAllNotificationsAsRead()
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
  }

  const getPriorityStyle = (priority?: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
      case 'high':
        return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
      default:
        return 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'GROUP_WAKEUP_POKE':
        return <Flame className="size-4 text-amber-500" />
      case 'STUDY_BREAK_3HR':
        return <Coffee className="size-4 text-emerald-500" />
      case 'PENDING_8PM':
        return <AlertCircle className="size-4 text-red-500" />
      default:
        return <Sparkles className="size-4 text-blue-500" />
    }
  }

  const formatRelativeTime = (isoString: string) => {
    try {
      const diffSec = Math.floor(
        (Date.now() - new Date(isoString).getTime()) / 1000
      )
      if (diffSec < 60) return 'Just now'
      const diffMin = Math.floor(diffSec / 60)
      if (diffMin < 60) return `${diffMin}m ago`
      const diffHr = Math.floor(diffMin / 60)
      if (diffHr < 24) return `${diffHr}h ago`
      return `${Math.floor(diffHr / 24)}d ago`
    } catch {
      return 'Recently'
    }
  }

  return (
    <div ref={dropdownRef} className="relative inline-block text-left">
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen)
          if (!isOpen) loadNotifications()
        }}
        aria-label="View notifications"
        className="relative size-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
      >
        <Bell className="size-5" />

        {/* Unread Counter Badge */}
        {unreadCount > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center shadow-sm animate-pulse"
            style={{ backgroundColor: currentAccentColor }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-white/60 dark:border-white/15 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          style={{ boxShadow: '0 16px 48px -8px rgba(0,0,0,0.3)' }}
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-black/5 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400">
                  {unreadCount} unread
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <CheckCheck className="size-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
            {isLoading && notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-1.5">
                <div className="size-10 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto mb-2">
                  <Bell className="size-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No notifications yet
                </p>
                <p className="text-[11px] text-slate-400">
                  You are all caught up! Revisions, reminders, and squad pokes will appear here.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] ${
                    !item.is_read
                      ? 'bg-black/[0.015] dark:bg-white/[0.02]'
                      : 'opacity-80'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="size-7 rounded-xl bg-black/5 dark:bg-white/5 flex items-center justify-center shrink-0 mt-0.5">
                      {getTypeIcon(item.type)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.priority && (
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border uppercase tracking-wider ${getPriorityStyle(
                                item.priority
                              )}`}
                            >
                              {item.priority}
                            </span>
                          )}
                          {!item.is_read && (
                            <span
                              className="size-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: currentAccentColor }}
                            />
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug line-clamp-3">
                        {item.body}
                      </p>

                      <div className="flex items-center justify-between mt-2 pt-1 border-t border-black/5 dark:border-white/5">
                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Clock className="size-3" />
                          <span>{formatRelativeTime(item.created_at)}</span>
                        </span>

                        <div className="flex items-center gap-2">
                          {!item.is_read && (
                            <button
                              type="button"
                              onClick={() => handleMarkAsRead(item.id)}
                              className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 inline-flex items-center gap-0.5"
                              title="Mark as read"
                            >
                              <Check className="size-3" />
                              <span>Read</span>
                            </button>
                          )}

                          {item.action_route && (
                            <Link
                              href={item.action_route}
                              onClick={() => {
                                handleMarkAsRead(item.id)
                                setIsOpen(false)
                              }}
                              className="text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:underline inline-flex items-center gap-0.5"
                            >
                              <span>Open</span>
                              <ExternalLink className="size-2.5" />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
