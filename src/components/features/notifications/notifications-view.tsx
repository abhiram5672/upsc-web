'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import {
  Bell,
  Clock,
  Flame,
  Coffee,
  AlertCircle,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Loader2,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { ShowAllList } from '@/components/shared/show-all-list'
import { useAppTheme } from '@/context/theme-context'
import {
  useUserNotifications,
  type AppNotification,
} from '@/hooks/use-user-notifications'

type TabFilter = 'all' | 'pokes' | 'reminders'

export function NotificationsView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    notifications,
    unreadCount,
    isLoading,
    isFetching,
    refetch,
    markAllNotificationsAsRead,
  } = useUserNotifications()

  const [activeFilter, setActiveFilter] = useState<TabFilter>('all')

  // Automatically mark all notifications as read when the user checks this page
  useEffect(() => {
    if (unreadCount > 0) {
      markAllNotificationsAsRead().catch(() => {})
    }
  }, [unreadCount, markAllNotificationsAsRead])

  const pokesCount = useMemo(() => {
    return notifications.filter((n) => n.type === 'GROUP_WAKEUP_POKE').length
  }, [notifications])

  const filteredNotifications = useMemo(() => {
    switch (activeFilter) {
      case 'pokes':
        return notifications.filter((n) => n.type === 'GROUP_WAKEUP_POKE')
      case 'reminders':
        return notifications.filter((n) => n.type !== 'GROUP_WAKEUP_POKE')
      default:
        return notifications
    }
  }, [notifications, activeFilter])

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'GROUP_WAKEUP_POKE':
        return <Flame className="size-5 text-amber-500" />
      case 'STUDY_BREAK_3HR':
        return <Coffee className="size-5 text-emerald-500" />
      case 'PENDING_8PM':
        return <AlertCircle className="size-5 text-red-500" />
      default:
        return <Sparkles className="size-5 text-blue-500" />
    }
  }

  const getPriorityBadge = (priority?: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30'
      case 'high':
        return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
      default:
        return 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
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
    <AppLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-bold tracking-widest uppercase text-slate-500 dark:text-slate-400">
                Alerts &amp; Activity
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Notifications
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              All received squad wake-up pokes, study break reminders, and accountability alerts.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isLoading || isFetching}
              title="Refresh notifications"
              className="p-2.5 rounded-xl border border-black/5 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <RefreshCw className={`size-4 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 w-fit overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All', count: notifications.length },
              { id: 'pokes', label: 'Squad Pokes', count: pokesCount },
              { id: 'reminders', label: 'Study Alerts', count: notifications.length - pokesCount },
            ] as const
          ).map((tab) => {
            const isSelected = activeFilter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'shadow-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isSelected
                        ? 'bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                        : 'bg-black/5 dark:bg-white/5 text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Notifications List */}
        <GlassCard className="p-4 sm:p-6 overflow-hidden">
          {isLoading && notifications.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="size-8 animate-spin mx-auto text-slate-400" />
              <p className="text-xs text-slate-500">Loading notifications…</p>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                <Bell className="size-6" />
              </div>
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                {activeFilter === 'pokes'
                  ? 'No squad wake-up pokes yet'
                  : 'No notifications yet'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                When your squad members poke you or when continuous study reminders trigger, they will be listed here.
              </p>
            </div>
          ) : (
            <ShowAllList
              items={filteredNotifications}
              initialLimit={10}
              listClassName="space-y-3"
              keyExtractor={(notif) => notif.id}
              renderItem={(notif) => {
                return (
                  <GlassCardInner
                    key={notif.id}
                    className="p-4 transition-all duration-200 hover:opacity-100 opacity-90"
                  >
                    <div className="flex items-start gap-3.5">
                      {/* Icon */}
                      <div className="size-10 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center shrink-0 mt-0.5">
                        {getTypeIcon(notif.type)}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {notif.title}
                          </h4>

                          <div className="flex items-center gap-2 shrink-0">
                            {notif.priority && (
                              <span
                                className={`text-[9px] font-bold px-2 py-0.5 rounded-md border uppercase tracking-wider ${getPriorityBadge(
                                  notif.priority
                                )}`}
                              >
                                {notif.priority}
                              </span>
                            )}
                            <span className="text-[11px] text-slate-400 flex items-center gap-1 tabular-nums">
                              <Clock className="size-3" />
                              <span>{formatRelativeTime(notif.created_at)}</span>
                            </span>
                          </div>
                        </div>

                        {/* Body text */}
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {notif.body}
                        </p>

                        {/* Sender info & Actions */}
                        <div className="flex items-center justify-between gap-3 mt-3 pt-2.5 border-t border-black/5 dark:border-white/5 flex-wrap">
                          <span className="text-[11px] text-slate-400">
                            {notif.sender_name
                              ? `Sent by ${notif.sender_name}`
                              : notif.type === 'GROUP_WAKEUP_POKE'
                              ? 'Squad Wake-Up Poke'
                              : 'System Reminder'}
                          </span>

                          <div className="flex items-center gap-2">
                            {notif.action_route && (
                              <Link
                                prefetch={false}
                                href={notif.action_route}
                                className="px-3 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-opacity hover:opacity-90 cursor-pointer shadow-xs"
                                style={{
                                  backgroundColor: currentAccentColor,
                                  color: currentAccentForeground,
                                }}
                              >
                                <span>Go to activity</span>
                                <ExternalLink className="size-3" />
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </GlassCardInner>
                )
}}
            />
          )}
        </GlassCard>
      </div>
    </AppLayout>
  )
}
