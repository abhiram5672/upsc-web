'use client'

import React, { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { SUPPORT_COFFEE_URL } from '@/lib/constants/support'
import {
  floatingActionsDisplayClass,
  useMobileNav,
} from '@/components/layout/mobile-nav-context'
import { cn } from '@/lib/utils'

export const COFFEE_ALLOWED_ROUTES = [
  '/',
  '/today',
  '/revise',
  '/focus',
  '/syllabus',
] as const

export const COFFEE_LAST_SHOWN_KEY = 'upsc_coffee_last_shown'
const REPEAT_INTERVAL_MS = 60000

export function normalizeCoffeeRoute(pathname: string | null | undefined): string {
  if (!pathname) return ''
  // Normalise root and remove any trailing slash for non-root paths (e.g. /today/ -> /today)
  const trimmed = pathname.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

export function isCoffeeRouteAllowed(pathname: string | null | undefined): boolean {
  const normalized = normalizeCoffeeRoute(pathname)
  return (COFFEE_ALLOWED_ROUTES as readonly string[]).includes(normalized)
}

export function CoffeeButton() {
  const pathname = usePathname()
  const [showPill, setShowPill] = useState(false)
  const [isFading, setIsFading] = useState(false)
  const { moreOpen } = useMobileNav()
  const visibilityClass = floatingActionsDisplayClass(moreOpen)

  const currentRoute = normalizeCoffeeRoute(pathname)
  const isAllowed = isCoffeeRouteAllowed(currentRoute)

  useEffect(() => {
    // If not on an allowed route (/, /today, /revise, /focus, /syllabus), do NOT start any timers
    if (!isAllowed) {
      return
    }

    let hideTimer: NodeJS.Timeout | null = null
    let fadeTimer: NodeJS.Timeout | null = null
    let intervalTimer: NodeJS.Timeout | null = null

    const displayPillCycle = () => {
      setShowPill(true)
      setIsFading(false)

      if (fadeTimer) clearTimeout(fadeTimer)
      if (hideTimer) clearTimeout(hideTimer)

      fadeTimer = setTimeout(() => {
        setIsFading(true)
      }, 1700)

      hideTimer = setTimeout(() => {
        setShowPill(false)
      }, 2000)
    }

    const checkAndTrigger = (): boolean => {
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          const lastShownStr = window.sessionStorage.getItem(COFFEE_LAST_SHOWN_KEY)
          const lastShown = lastShownStr ? parseInt(lastShownStr, 10) : 0
          const now = Date.now()

          if (!lastShown || isNaN(lastShown) || now - lastShown >= REPEAT_INTERVAL_MS) {
            window.sessionStorage.setItem(COFFEE_LAST_SHOWN_KEY, String(now))
            displayPillCycle()
          }
          return true
        }
      } catch {
        // If storage fails, show the text once per mount, not on a loop
        displayPillCycle()
        return false
      }
      return false
    }

    // Schedule initial check asynchronously to avoid triggering cascading setState in effect body
    const initialTimer = setTimeout(() => {
      const storageSupported = checkAndTrigger()

      // Only repeat every 60s if storage is available and working
      if (storageSupported) {
        intervalTimer = setInterval(() => {
          checkAndTrigger()
        }, REPEAT_INTERVAL_MS)
      }
    }, 50)

    // Clear all active timers on component unmount or route change
    return () => {
      clearTimeout(initialTimer)
      if (fadeTimer) clearTimeout(fadeTimer)
      if (hideTimer) clearTimeout(hideTimer)
      if (intervalTimer) clearInterval(intervalTimer)
    }
  }, [isAllowed])

  if (!isAllowed) {
    return null
  }

  return (
    <>
      <style>{`
        @keyframes coffee-float {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-3px);
          }
        }

        @keyframes coffee-glow {
          0%, 100% {
            transform: scale(1);
            opacity: 0.4;
          }
          50% {
            transform: scale(1.08);
            opacity: 0.7;
          }
        }

        @keyframes coffee-wiggle {
          0% {
            transform: rotate(0deg);
          }
          7.5% {
            transform: rotate(-6deg);
          }
          15% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(0deg);
          }
        }

        @keyframes coffee-steam {
          0% {
            transform: translateY(0px);
            opacity: 0;
          }
          30% {
            opacity: 0.8;
          }
          70% {
            opacity: 0.4;
          }
          100% {
            transform: translateY(-8px);
            opacity: 0;
          }
        }

        @media (prefers-reduced-motion: no-preference) {
          .animate-coffee-float {
            animation: coffee-float 3s ease-in-out infinite;
          }
          .animate-coffee-glow {
            animation: coffee-glow 3s ease-in-out infinite;
          }
          .animate-coffee-wiggle {
            animation: coffee-wiggle 4s ease-in-out infinite;
            transform-origin: 50% 90%;
          }
          .coffee-steam-1 {
            animation: coffee-steam 2.5s ease-out 0s infinite;
          }
          .coffee-steam-2 {
            animation: coffee-steam 2.5s ease-out 0.8s infinite;
          }
          .coffee-steam-3 {
            animation: coffee-steam 2.5s ease-out 1.6s infinite;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .animate-coffee-float {
            animation: none !important;
          }
          .animate-coffee-glow {
            animation: none !important;
            opacity: 0 !important;
            display: none !important;
          }
          .animate-coffee-wiggle {
            animation: none !important;
            transform: none !important;
          }
          .coffee-steam-1,
          .coffee-steam-2,
          .coffee-steam-3 {
            animation: none !important;
            opacity: 0 !important;
            display: none !important;
          }
        }
      `}</style>

      <div
        className={cn(
          'fixed z-40 items-center gap-2.5 pointer-events-none select-none',
          visibilityClass,
          // Positioned directly above To-do button:
          // To-do button is h-[56px] at bottom-20 (80px) on mobile and lg:bottom-8 (32px) on desktop.
          // Adding 56px height + 12px gap = 68px offset:
          // Mobile bottom: 80px + 68px = 148px (bottom-[148px])
          // Desktop bottom: 32px + 68px = 100px (lg:bottom-[100px])
          // Right alignment matches To-do button: right-5 sm:right-6 lg:right-8
          'bottom-[148px] right-5 sm:right-6 lg:bottom-[100px] lg:right-8'
        )}
      >
        {/* Intro text pill shown once every 60s for 2 seconds */}
        {showPill && (
          <div
            className={cn(
              'pointer-events-none px-3 py-1.5 rounded-full text-xs font-bold tracking-tight whitespace-nowrap shadow-lg border transition-all duration-300',
              'bg-[#FEF3C7] text-[#4A2C1A] border-[#EAB308]/60 shadow-[0_4px_16px_rgba(74,44,26,0.2)] dark:bg-slate-900/95 dark:text-amber-300 dark:border-amber-400/40',
              isFading ? 'opacity-0 translate-x-2' : 'opacity-100 translate-x-0'
            )}
            role="status"
          >
            Buy me a coffee
          </div>
        )}

        {/* Coffee Cup Link Button */}
        <a
          id="tour-coffee"
          href={SUPPORT_COFFEE_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Buy me a coffee"
          title="Buy me a coffee"
          className={cn(
            'pointer-events-auto relative block cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900 rounded-2xl',
            'animate-coffee-float'
          )}
        >
          {/* Pulsing yellow radial halo behind the cup */}
          <div
            className="absolute -inset-3 -z-10 rounded-full animate-coffee-glow pointer-events-none"
            style={{
              background: 'radial-gradient(circle, #FACC15 0%, rgba(250, 204, 21, 0) 70%)',
            }}
            aria-hidden="true"
          />

          <svg
            viewBox="0 0 60 68"
            className="w-[56px] h-[64px] sm:w-[60px] sm:h-[68px] overflow-visible drop-shadow-[0_8px_18px_rgba(0,0,0,0.22)] dark:drop-shadow-[0_8px_20px_rgba(0,0,0,0.45)] animate-coffee-wiggle"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Steam wisps rising from lid, looping every 2.5s staggered */}
            <g className="coffee-steam-group" aria-hidden="true">
              <path
                d="M 23 5 Q 21 1 23 -3 Q 25 -7 23 -11"
                className="coffee-steam-1 stroke-amber-800/60 dark:stroke-amber-200/60"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 30 4 Q 28 0 30 -4 Q 32 -8 30 -12"
                className="coffee-steam-2 stroke-amber-800/60 dark:stroke-amber-200/60"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 37 5 Q 35 1 37 -3 Q 39 -7 37 -11"
                className="coffee-steam-3 stroke-amber-800/60 dark:stroke-amber-200/60"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />
            </g>

            {/* Rounded lid on top: drinking stopper / spout */}
            <rect
              x="20"
              y="6"
              width="20"
              height="7"
              rx="2.5"
              fill="#EAB308"
              stroke="#4A2C1A"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Rounded lid on top: main lid rim */}
            <rect
              x="7"
              y="12"
              width="46"
              height="7"
              rx="3"
              fill="#EAB308"
              stroke="#4A2C1A"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Cup body: wider at top, narrower at bottom with rounded base */}
            <path
              d="M 11 19 L 49 19 L 44 59 Q 44 63 39 63 L 21 63 Q 16 63 16 59 Z"
              fill="#FACC15"
              stroke="#4A2C1A"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Band across the middle */}
            <path
              d="M 12.5 31 L 47.5 31 L 45.8 46 L 14.2 46 Z"
              fill="#FEF3C7"
              stroke="#4A2C1A"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      </div>
    </>
  )
}
