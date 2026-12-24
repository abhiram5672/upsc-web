'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Calendar,
  Timer,
  RotateCcw,
  BookOpen,
  GraduationCap,
  Library,
  Users,
  BarChart3,
  Settings,
  LogOut,
  ShieldCheck,
  Menu,
  X,
  Award,
  ClipboardCheck,
  Pin,
  Bell,
} from 'lucide-react'
import { useAppTheme } from '@/context/theme-context'
import { signOut } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { useUserProfile } from '@/hooks/use-user-profile'
import { RealtimeNotificationListener } from '@/components/notifications/RealtimeNotificationListener'
import { PushSubscriptionManager } from '@/components/notifications/PushSubscriptionManager'
import { useUserNotifications } from '@/hooks/use-user-notifications'

export interface NavItem {
  id: string
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'today', label: 'Today', href: '/', icon: Calendar },
  { id: 'focus', label: 'Focus', href: '/focus', icon: Timer },
  { id: 'revise', label: 'Revise', href: '/revise', icon: RotateCcw },
  { id: 'pts', label: 'Exams', href: '/pts', icon: Award },
  { id: 'quiz', label: 'Try Again', href: '/try-again', icon: ClipboardCheck },
  { id: 'syllabus', label: 'Syllabus', href: '/syllabus', icon: BookOpen },
  { id: 'classes', label: 'Classes', href: '/classes', icon: GraduationCap },
  { id: 'ncert', label: 'NCERT', href: '/ncert', icon: Library },
  { id: 'groups', label: 'Groups', href: '/groups', icon: Users },
  { id: 'notifications', label: 'Notifications', href: '/notifications', icon: Bell },
  { id: 'analytics', label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', href: '/settings', icon: Settings },
]

export interface AppLayoutProps {
  children: React.ReactNode
  contentClassName?: string
}

export function AppLayout({ children, contentClassName }: AppLayoutProps) {
  const pathname = usePathname()
  const { currentAccentColor, currentAccentForeground, resolvedTheme } =
    useAppTheme()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isPinned, setIsPinned] = useState(false)
  const { unreadCount: unreadNotifCount } = useUserNotifications()
  const { profile } = useUserProfile()

  useEffect(() => {
    queueMicrotask(() => {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search)
        if (params.get('expanded') === 'true') {
          setIsPinned(true)
        }
      }
    })
  }, [])

  const isExpanded = isPinned || isHovered
  const isDark = resolvedTheme === 'dark'

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
      window.location.href = '/login'
    } catch {
      window.location.href = '/login'
    } finally {
      setSigningOut(false)
    }
  }

  const isCurrent = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <div className="min-h-screen bg-[#E6ECF5] dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 transition-colors duration-300">
      {/* Realtime Notification Listener & 3-hour study break timer */}
      <RealtimeNotificationListener />
      {/* Background Web Push Subscription Prompt & Manager */}
      <PushSubscriptionManager />

      {/* ========================================================= */}
      {/* 1. LEFT SIDEBAR (Wide screens: 1024px and up)            */}
      {/* ========================================================= */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={cn(
          'hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 z-40',
          'transition-all duration-300 ease-in-out',
          'rounded-r-3xl',
          'border-r-[1.2px] border-white/70 dark:border-white/10',
          'bg-white/85 dark:bg-[#0B1220]/90',
          'backdrop-blur-xl',
          'shadow-[4px_0_32px_rgba(11,18,32,0.06)] dark:shadow-[4px_0_32px_rgba(0,0,0,0.4)]',
          'overflow-x-hidden',
          isExpanded ? 'w-64' : 'w-20'
        )}
        style={{ borderWidth: '0 1.2px 0 0' }}
      >
        {/* User Profile / Avatar Header */}
        <div className="p-4 pb-3 flex items-center justify-between overflow-hidden">
          <Link
            href="/profile"
            title="View Profile"
            className="flex items-center gap-3 overflow-hidden group min-w-0 transition-opacity hover:opacity-90"
          >
            {profile.avatarId ? (
              <img
                suppressHydrationWarning
                src={`/avatars/avatar-${profile.avatarId}.webp`}
                alt={profile.displayName}
                width={48}
                height={48}
                loading="lazy"
                className="size-12 shrink-0 rounded-full object-cover shadow-sm transition-transform group-hover:scale-105"
              />
            ) : (
              <div
                suppressHydrationWarning
                className="size-12 shrink-0 rounded-full flex items-center justify-center font-bold text-lg text-white shadow-sm transition-transform group-hover:scale-105"
                style={{ backgroundColor: currentAccentColor }}
              >
                {profile.displayName.trim().charAt(0).toUpperCase() || 'A'}
              </div>
            )}
            <div
              className={cn(
                'transition-all duration-300 overflow-hidden whitespace-nowrap min-w-0',
                isExpanded ? 'opacity-100 max-w-[150px]' : 'opacity-0 max-w-0'
              )}
            >
              <span
                suppressHydrationWarning
                className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate block"
              >
                {profile.displayName}
              </span>
            </div>
          </Link>

          {/* Pin Toggle */}
          <div className="flex items-center gap-1 shrink-0">
            {isExpanded && (
              <button
                type="button"
                onClick={() => setIsPinned(!isPinned)}
                title={isPinned ? 'Unpin sidebar (collapse on leave)' : 'Pin sidebar (keep open)'}
                className="size-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0 ml-1"
              >
                <Pin
                  className={cn(
                    'size-4 transition-transform',
                    isPinned ? 'rotate-45 text-[var(--app-accent)] fill-current' : 'text-slate-400'
                  )}
                />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Items (Today, Focus, Revise, PTS, Syllabus, Classes, NCERT, Groups, Analytics, Settings) */}
        <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto overflow-x-hidden">
          {NAV_ITEMS.map((item) => {
            const active = isCurrent(item.href)
            const Icon = item.icon

            return (
              <Link
                key={item.id}
                href={item.href}
                title={item.label}
                className={cn(
                  'flex items-center gap-3.5 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-200 overflow-hidden relative',
                  active
                    ? 'shadow-sm font-bold bg-[var(--app-accent)] text-[var(--app-accent-foreground)]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5'
                )}
              >
                <div className="relative shrink-0 flex items-center justify-center">
                  <Icon className="size-5 shrink-0" />
                  {item.id === 'notifications' && unreadNotifCount > 0 && (
                    <span
                      className="absolute -top-1 -right-1 size-2 rounded-full animate-pulse shadow-xs"
                      style={{
                        backgroundColor: active ? '#ffffff' : currentAccentColor,
                      }}
                    />
                  )}
                </div>
                <span
                  className={cn(
                    'overflow-hidden whitespace-nowrap transition-all duration-300 flex items-center justify-between flex-1 min-w-0',
                    isExpanded ? 'opacity-100 max-w-[160px]' : 'opacity-0 max-w-0'
                  )}
                >
                  <span className="truncate">{item.label}</span>
                  {item.id === 'notifications' && unreadNotifCount > 0 && isExpanded && (
                    <span
                      className={cn(
                        'text-[10px] font-bold px-1.5 py-0.2 rounded-full shrink-0 ml-1.5',
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                      )}
                    >
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </span>
                  )}
                </span>
              </Link>
            )
          })}
        </nav>

        {/* Sign Out at Bottom of Sidebar */}
        <div className="p-3 border-t-[1.2px] border-white/60 dark:border-white/10 mt-auto overflow-hidden">
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            title="Sign out"
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-sm font-semibold cursor-pointer',
              'border-[1.2px] border-red-200/60 dark:border-red-900/40',
              'bg-red-50/50 dark:bg-red-950/20 text-red-700 dark:text-red-400',
              'hover:bg-red-100/60 dark:hover:bg-red-900/30 transition-all active:scale-[0.98]',
              'overflow-hidden',
              isExpanded ? 'justify-start' : 'justify-center'
            )}
            style={{ borderWidth: '1.2px' }}
          >
            <LogOut className="size-4 shrink-0" />
            <span
              className={cn(
                'overflow-hidden whitespace-nowrap transition-all duration-300',
                isExpanded ? 'opacity-100 max-w-[140px]' : 'opacity-0 max-w-0'
              )}
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </span>
          </button>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* 2. MOBILE TOP BAR (< 1024px)                              */}
      {/* ========================================================= */}
      <header
        className={cn(
          'lg:hidden sticky top-0 z-20 flex items-center justify-between px-4 py-3',
          'border-b-[1.2px] border-white/60 dark:border-white/10',
          'bg-gradient-to-b from-white/80 via-white/70 to-white/60 dark:from-white/[0.08] dark:via-white/[0.05] dark:to-white/[0.03]',
          'backdrop-blur-xl'
        )}
        style={{ borderWidth: '0 0 1.2px 0' }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="size-8 rounded-xl flex items-center justify-center shadow-sm"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            <ShieldCheck className="size-4" />
          </div>
          <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
            revizora
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/profile"
            title="View Profile"
            className="flex items-center transition-transform hover:scale-105"
          >
            {profile.avatarId ? (
              <img
                suppressHydrationWarning
                src={`/avatars/avatar-${profile.avatarId}.webp`}
                alt={profile.displayName}
                width={32}
                height={32}
                className="size-8 rounded-full object-cover shadow-xs border border-white/40 dark:border-white/20"
              />
            ) : (
              <div
                suppressHydrationWarning
                className="size-8 rounded-full flex items-center justify-center font-bold text-xs text-white shadow-xs"
                style={{ backgroundColor: currentAccentColor }}
              >
                {profile.displayName.trim().charAt(0).toUpperCase() || 'A'}
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer (if expanded) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex">
          <div
            className="w-4/5 max-w-xs h-full flex flex-col p-5 shadow-2xl transition-transform"
            style={{
              backgroundColor: isDark ? '#0B1220' : '#E6ECF5',
            }}
          >
            {/* User Profile in Mobile Drawer */}
            <div className="flex items-center justify-between pb-4 border-b border-black/10 dark:border-white/10 mb-4">
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                title="View Profile"
                className="flex items-center gap-3 overflow-hidden group min-w-0 flex-1 hover:opacity-90 transition-opacity"
              >
                {profile.avatarId ? (
                  <img
                    suppressHydrationWarning
                    src={`/avatars/avatar-${profile.avatarId}.webp`}
                    alt={profile.displayName}
                    width={44}
                    height={44}
                    loading="lazy"
                    className="size-11 shrink-0 rounded-full object-cover shadow-sm transition-transform group-hover:scale-105"
                  />
                ) : (
                  <div
                    suppressHydrationWarning
                    className="size-11 shrink-0 rounded-full flex items-center justify-center font-bold text-base text-white shadow-sm transition-transform group-hover:scale-105"
                    style={{ backgroundColor: currentAccentColor }}
                  >
                    {profile.displayName.trim().charAt(0).toUpperCase() || 'A'}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span
                    suppressHydrationWarning
                    className="font-bold text-base text-slate-900 dark:text-white truncate block"
                  >
                    {profile.displayName}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 block">
                    View profile
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 shrink-0 ml-2"
                aria-label="Close menu"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="space-y-1 flex-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const active = isCurrent(item.href)
                const Icon = item.icon
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all',
                      active
                        ? 'font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5'
                    )}
                    style={
                      active
                        ? {
                            backgroundColor: currentAccentColor,
                            color: currentAccentForeground,
                          }
                        : undefined
                    }
                  >
                    <Icon className="size-5" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </div>
            <div className="pt-4 border-t border-black/10 dark:border-white/10 mt-auto">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-red-500/10 text-red-600 dark:text-red-400"
              >
                <LogOut className="size-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
          <div
            className="flex-1"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. MAIN CONTENT AREA                                      */}
      {/* ========================================================= */}
      <main
        className={cn(
          'min-h-screen pb-36 sm:pb-32 lg:pb-12 transition-all duration-300 ease-in-out',
          isExpanded ? 'lg:pl-64' : 'lg:pl-20'
        )}
      >
        <div
          className={
            contentClassName ||
            'max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-8 sm:pb-12'
          }
        >
          {children}
        </div>
      </main>

      {/* ========================================================= */}
      {/* 4. BOTTOM NAVIGATION BAR (Phones: < 1024px)               */}
      {/* ========================================================= */}
      <nav
        className={cn(
          'lg:hidden fixed bottom-0 left-0 right-0 z-30',
          'border-t-[1.2px] border-white/60 dark:border-white/10',
          'bg-gradient-to-t from-white/90 via-white/80 to-white/70 dark:from-slate-950/90 dark:via-slate-900/80 dark:to-slate-900/70',
          'backdrop-blur-xl',
          'shadow-[0_-4px_24px_rgba(11,18,32,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.4)]',
          'px-2 py-1.5'
        )}
        style={{ borderWidth: '1.2px 0 0 0' }}
      >
        <div className="flex items-center justify-between overflow-x-auto no-scrollbar gap-1 px-1">
          {NAV_ITEMS.map((item) => {
            const active = isCurrent(item.href)
            const Icon = item.icon

            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  'flex flex-col items-center justify-center py-1 px-2.5 rounded-xl min-w-[54px] shrink-0 transition-all cursor-pointer',
                  active
                    ? 'font-bold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
                style={
                  active
                    ? {
                        color: currentAccentColor,
                      }
                    : undefined
                }
              >
                <div
                  className={cn(
                    'p-1 rounded-lg transition-transform',
                    active && 'scale-110'
                  )}
                  style={
                    active
                      ? {
                          backgroundColor: `${currentAccentColor}1A`, // 10% opacity tint
                        }
                      : undefined
                  }
                >
                  <Icon className="size-5" />
                </div>
                <span className="text-[10px] mt-0.5 tracking-tight font-medium whitespace-nowrap">
                  {item.label}
                </span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
