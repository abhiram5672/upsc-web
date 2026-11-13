'use client'

import React, { useState, useEffect, useCallback, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  Smartphone,
  Check,
  X,
  Share2,
  Download,
  Loader2,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAppTheme } from '@/context/theme-context'
import {
  isTourRunning,
  isTourCompletedOrSkipped,
} from '@/components/tour/tours'
import {
  fetchInstallPromptSeen,
  setInstallPromptSeen,
} from '@/lib/rpc/profile'

const emptySubscribe = () => () => {}

interface ImageFallbackStepProps {
  stepNumber: number
  title: string
  detail: string
  imageSrc: string
  imageAlt: string
}

function ImageFallbackStep({
  stepNumber,
  title,
  detail,
  imageSrc,
  imageAlt,
}: ImageFallbackStepProps) {
  const [imageError, setImageError] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/5 dark:border-white/10 p-3 sm:p-3.5 transition-all">
      <div className="flex items-start gap-2.5">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white dark:bg-white dark:text-slate-900 mt-0.5">
          {stepNumber}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-slate-900 dark:text-white leading-tight">
            {title}
          </p>
          <p className="text-[12px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
            {detail}
          </p>
        </div>
      </div>

      {/* Image slot with automatic graceful fallback to text-only if file is missing */}
      {!imageError && imageLoaded && (
        <div className="relative mt-1 w-full overflow-hidden rounded-xl border border-black/5 dark:border-white/10 bg-slate-100 dark:bg-slate-800/50 aspect-[16/9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageSrc}
            alt={imageAlt}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {/* Hidden preloader to detect presence without showing broken layout if missing */}
      {!imageError && !imageLoaded && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={imageSrc}
          alt=""
          className="hidden"
          onLoad={() => setImageLoaded(true)}
          onError={() => setImageError(true)}
        />
      )}
    </div>
  )
}

export function InstallAppPopup() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const [isOpen, setIsOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'android' | 'ios'>(() => {
    if (typeof navigator !== 'undefined') {
      return /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'ios' : 'android'
    }
    return 'android'
  })

  // Check tour status and install_prompt_seen flag
  const evaluateVisibility = useCallback(async (currentUserId?: string) => {
    if (typeof window === 'undefined') return

    const uid = currentUserId || userId
    if (!uid) return

    // Don't show during an active tour run or a replay from Settings
    if (isTourRunning()) {
      setIsOpen(false)
      return
    }

    try {
      const isReplaying =
        sessionStorage.getItem('revizora_tour_replay') === 'true'
      if (isReplaying) {
        setIsOpen(false)
        return
      }
    } catch {}

    // Must be finished or skipped
    const tourFinishedOrSkipped = isTourCompletedOrSkipped(uid)
    if (!tourFinishedOrSkipped) {
      setIsOpen(false)
      return
    }

    // Read install_prompt_seen flag from Supabase
    const supabase = createClient()
    const seen = await fetchInstallPromptSeen(supabase, uid)

    // If flag could not be read (null/error), do not show popup
    if (seen === null) {
      setIsOpen(false)
      return
    }

    // Show only when install_prompt_seen is false
    if (seen === false) {
      setIsOpen(true)
    } else {
      setIsOpen(false)
    }
  }, [userId])

  // Initial user fetch & evaluation
  useEffect(() => {
    if (!isMounted) return
    const supabase = createClient()

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.id) {
        setUserId(user.id)
        evaluateVisibility(user.id)
      }
    })
  }, [isMounted, evaluateVisibility])

  // Subscribe to tour events & storage changes
  useEffect(() => {
    if (!isMounted || !userId) return

    const handleTourChange = () => {
      evaluateVisibility(userId)
    }

    window.addEventListener('revizora_tour_change', handleTourChange)
    window.addEventListener('storage', handleTourChange)

    return () => {
      window.removeEventListener('revizora_tour_change', handleTourChange)
      window.removeEventListener('storage', handleTourChange)
    }
  }, [isMounted, userId, evaluateVisibility])

  const handleGotIt = async () => {
    if (!userId || submitting) return
    setSubmitting(true)

    try {
      const supabase = createClient()
      await setInstallPromptSeen(supabase, userId, true)
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[InstallAppPopup] Error updating install_prompt_seen:', err)
      }
    } finally {
      setSubmitting(false)
      setIsOpen(false)
    }
  }

  if (!isMounted || !isOpen) return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-app-dialog-title"
      className="fixed inset-0 z-[10050] flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        className="relative w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-black/10 dark:border-white/10 shadow-2xl text-slate-900 dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-black/5 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className="size-10 rounded-2xl flex items-center justify-center shrink-0 shadow-xs"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
            >
              <Smartphone className="size-5" />
            </div>
            <div>
              <h2
                id="install-app-dialog-title"
                className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-tight"
              >
                Install Revizora on your phone
              </h2>
              <p className="text-[12px] sm:text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
                Fast home-screen access with full-screen experience
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGotIt}
            aria-label="Close"
            className="size-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Platform Tabs Switcher (Visible on all sizes, especially useful on mobile) */}
        <div className="px-4 pt-3 shrink-0 sm:hidden">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5">
            <button
              type="button"
              onClick={() => setActiveTab('android')}
              className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'android'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              Android (Chrome)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ios')}
              className={`py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'ios'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              iPhone (Safari)
            </button>
          </div>
        </div>

        {/* Scrollable Body: Side-by-side on sm+ screens, Tabbed on phone */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Android Section */}
            <div
              className={`flex flex-col gap-3 rounded-2xl border border-black/5 dark:border-white/10 p-3.5 bg-slate-50/50 dark:bg-slate-950/20 ${
                activeTab !== 'android' ? 'hidden sm:flex' : 'flex'
              }`}
            >
              <div className="flex items-center gap-2 border-b border-black/5 dark:border-white/10 pb-2.5">
                <div className="size-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Download className="size-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Android
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Google Chrome
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <ImageFallbackStep
                  stepNumber={1}
                  title="Open Chrome menu"
                  detail="Tap the three dots (⋮) in the top-right corner of Chrome"
                  imageSrc="/install-guide/android-1.png"
                  imageAlt="Android Chrome menu step"
                />

                <ImageFallbackStep
                  stepNumber={2}
                  title="Install or Add to Home screen"
                  detail='Tap "Install app" or "Add to Home screen"'
                  imageSrc="/install-guide/android-2.png"
                  imageAlt="Android Add to Home Screen step"
                />
              </div>
            </div>

            {/* iPhone Section */}
            <div
              className={`flex flex-col gap-3 rounded-2xl border border-black/5 dark:border-white/10 p-3.5 bg-slate-50/50 dark:bg-slate-950/20 ${
                activeTab !== 'ios' ? 'hidden sm:flex' : 'flex'
              }`}
            >
              <div className="flex items-center gap-2 border-b border-black/5 dark:border-white/10 pb-2.5">
                <div className="size-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Share2 className="size-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    iPhone
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Apple Safari
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <ImageFallbackStep
                  stepNumber={1}
                  title="Tap Share button"
                  detail="Tap the Share button (square with arrow ↑) at the bottom"
                  imageSrc="/install-guide/ios-1.png"
                  imageAlt="iPhone Safari Share button step"
                />

                <ImageFallbackStep
                  stepNumber={2}
                  title="Add to Home Screen"
                  detail='Scroll down the share sheet and tap "Add to Home Screen"'
                  imageSrc="/install-guide/ios-2.png"
                  imageAlt="iPhone Add to Home Screen step"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-black/5 dark:border-white/10 bg-slate-50/50 dark:bg-slate-950/30 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={handleGotIt}
            disabled={submitting}
            className="h-[44px] px-6 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="size-4" />
                <span>Got it</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
