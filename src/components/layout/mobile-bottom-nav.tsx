'use client'

import React, { useEffect, useRef } from 'react'
import Link from 'next/link'
import { MoreHorizontal } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { useMobileNav } from '@/components/layout/mobile-nav-context'
import { cn } from '@/lib/utils'

/**
 * Default primary navigation IDs shown directly in the mobile bottom bar.
 * Any other item in NAV_ITEMS automatically goes into the "More" panel.
 */
export const MOBILE_PRIMARY_NAV_IDS = ['today', 'focus', 'revise', 'quiz'] as const

export interface MobileNavItem {
  id: string
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
}

/**
 * Splits a navigation list into the fixed primary tabs (in primaryIds order)
 * and overflow items for the "More" sheet (preserving source order).
 */
export function splitMobileNavItems<T extends { id: string }>(
  items: readonly T[],
  primaryIds: readonly string[] = MOBILE_PRIMARY_NAV_IDS
): { primary: T[]; overflow: T[] } {
  const byId = new Map(items.map((item) => [item.id, item]))
  const primary: T[] = []
  const primarySet = new Set<string>()

  for (const id of primaryIds) {
    const found = byId.get(id)
    if (found && !primarySet.has(id)) {
      primary.push(found)
      primarySet.add(id)
    }
  }

  const overflow = items.filter((item) => !primarySet.has(item.id))
  return { primary, overflow }
}

export interface MobileBottomNavProps {
  items: readonly MobileNavItem[]
  isCurrent: (href: string) => boolean
  currentAccentColor: string
  currentAccentForeground: string
  unreadNotifCount?: number
}

export function MobileBottomNav({
  items,
  isCurrent,
  currentAccentColor,
  currentAccentForeground,
  unreadNotifCount = 0,
}: MobileBottomNavProps) {
  const { moreOpen, setMoreOpen } = useMobileNav()
  const moreButtonRef = useRef<HTMLButtonElement | null>(null)
  const firstOverflowRef = useRef<HTMLAnchorElement | null>(null)
  const wasOpenRef = useRef(false)
  const shouldRestoreFocusRef = useRef(false)

  const { primary, overflow } = splitMobileNavItems(items)
  const isOverflowCurrent = overflow.some((item) => isCurrent(item.href))
  const isMoreActive = moreOpen || isOverflowCurrent

  useEffect(() => {
    if (moreOpen && !wasOpenRef.current) {
      wasOpenRef.current = true
      firstOverflowRef.current?.focus()
    } else if (!moreOpen && wasOpenRef.current) {
      wasOpenRef.current = false
      if (shouldRestoreFocusRef.current) {
        shouldRestoreFocusRef.current = false
        moreButtonRef.current?.focus()
      }
    }
  }, [moreOpen])

  useEffect(() => {
    if (!moreOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        shouldRestoreFocusRef.current = true
        setMoreOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moreOpen, setMoreOpen])

  const dismissMore = () => {
    shouldRestoreFocusRef.current = true
    setMoreOpen(false)
  }

  const toggleMore = () => {
    if (moreOpen) {
      shouldRestoreFocusRef.current = true
      setMoreOpen(false)
    } else {
      shouldRestoreFocusRef.current = false
      setMoreOpen(true)
    }
  }

  const closeOnNavigate = () => {
    shouldRestoreFocusRef.current = false
    setMoreOpen(false)
  }

  return (
    <>
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/35 backdrop-blur-[2px] animate-in fade-in duration-150"
          onClick={dismissMore}
          aria-hidden="true"
        />
      )}

      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 flex flex-col pointer-events-none">
        {moreOpen && (
          <div className="px-2 pb-1.5 pointer-events-auto animate-in fade-in slide-in-from-bottom-2 duration-150">
            <GlassCard
              role="dialog"
              aria-modal="true"
              aria-label="More pages"
              className={cn(
                'rounded-t-3xl rounded-b-2xl p-4 sm:p-5',
                'bg-[#E6ECF5]/95 dark:bg-[#0B1220]/95',
                'shadow-[0_-8px_32px_rgba(11,18,32,0.14)] dark:shadow-[0_-8px_32px_rgba(0,0,0,0.55)]'
              )}
            >
              <div className="grid grid-cols-4 gap-x-2 gap-y-4">
                {overflow.map((item, idx) => {
                  const active = isCurrent(item.href)
                  const Icon = item.icon

                  return (
                    <Link
                      key={item.id}
                      ref={idx === 0 ? firstOverflowRef : undefined}
                      href={item.href}
                      aria-label={item.label}
                      onClick={closeOnNavigate}
                      className="flex flex-col items-center gap-1.5 min-w-0 group cursor-pointer focus-visible:outline-none"
                    >
                      <div
                        className={cn(
                          'relative size-14 rounded-full flex items-center justify-center border-[1.2px] transition-all',
                          'group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-[var(--app-accent)]',
                          active
                            ? 'shadow-sm'
                            : 'border-black/5 dark:border-white/10 bg-white/75 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 group-hover:bg-white dark:group-hover:bg-white/10'
                        )}
                        style={
                          active
                            ? {
                                backgroundColor: currentAccentColor,
                                color: currentAccentForeground,
                                borderColor: currentAccentColor,
                                borderWidth: '1.2px',
                              }
                            : { borderWidth: '1.2px' }
                        }
                      >
                        <Icon className="size-5 shrink-0" />
                        {item.id === 'notifications' && unreadNotifCount > 0 && (
                          <span
                            className="absolute top-2.5 right-2.5 size-2 rounded-full"
                            style={{
                              backgroundColor: active
                                ? currentAccentForeground
                                : currentAccentColor,
                            }}
                          />
                        )}
                      </div>
                      <span
                        className={cn(
                          'text-[11px] sm:text-[12px] leading-tight text-center break-words line-clamp-2 w-full',
                          active
                            ? 'font-bold'
                            : 'font-medium text-slate-700 dark:text-slate-300'
                        )}
                        style={active ? { color: currentAccentColor } : undefined}
                      >
                        {item.label}
                      </span>
                    </Link>
                  )
                })}
              </div>
            </GlassCard>
          </div>
        )}

        <nav
          aria-label="Mobile navigation"
          className={cn(
            'pointer-events-auto',
            'border-t-[1.2px] border-white/60 dark:border-white/10',
            'bg-gradient-to-t from-white/90 via-white/80 to-white/70 dark:from-slate-950/90 dark:via-slate-900/80 dark:to-slate-900/70',
            'backdrop-blur-xl',
            'shadow-[0_-4px_24px_rgba(11,18,32,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.4)]',
            'px-2 pt-1.5'
          )}
          style={{
            borderWidth: '1.2px 0 0 0',
            paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom))',
          }}
        >
          <div className="grid grid-cols-5 items-stretch gap-1">
            {primary.map((item) => {
              const active = isCurrent(item.href)
              const Icon = item.icon

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={closeOnNavigate}
                  className={cn(
                    'flex flex-col items-center justify-center py-1 px-1 rounded-xl min-w-0 transition-all cursor-pointer',
                    active
                      ? 'font-bold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  )}
                  style={active ? { color: currentAccentColor } : undefined}
                >
                  <div
                    className={cn(
                      'p-1 rounded-lg transition-transform',
                      active && 'scale-110'
                    )}
                    style={
                      active
                        ? { backgroundColor: `${currentAccentColor}1A` }
                        : undefined
                    }
                  >
                    <Icon className="size-5" />
                  </div>
                  <span className="text-[10px] mt-0.5 tracking-tight font-medium whitespace-nowrap truncate max-w-full block text-center">
                    {item.label}
                  </span>
                </Link>
              )
            })}

            <button
              ref={moreButtonRef}
              type="button"
              onClick={toggleMore}
              aria-expanded={moreOpen}
              aria-haspopup="dialog"
              className={cn(
                'flex flex-col items-center justify-center py-1 px-1 rounded-xl min-w-0 transition-all cursor-pointer',
                isMoreActive
                  ? 'font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              )}
              style={isMoreActive ? { color: currentAccentColor } : undefined}
            >
              <div
                className={cn(
                  'relative p-1 rounded-lg transition-transform',
                  isMoreActive && 'scale-110'
                )}
                style={
                  isMoreActive
                    ? { backgroundColor: `${currentAccentColor}1A` }
                    : undefined
                }
              >
                <MoreHorizontal className="size-5" />
                {unreadNotifCount > 0 && !moreOpen && (
                  <span
                    className="absolute top-0.5 right-0.5 size-1.5 rounded-full"
                    style={{ backgroundColor: currentAccentColor }}
                  />
                )}
              </div>
              <span className="text-[10px] mt-0.5 tracking-tight font-medium whitespace-nowrap truncate max-w-full block text-center">
                More
              </span>
            </button>
          </div>
        </nav>
      </div>
    </>
  )
}
