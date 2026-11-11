'use client'

import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronRight, ChevronLeft, Check, Loader2 } from 'lucide-react'
import { useAppTheme } from '@/context/theme-context'
import { useContinuousTour } from './use-tour'

interface Rect {
  top: number
  left: number
  bottom: number
  right: number
  width: number
  height: number
}

function rectEquals(a: Rect | null, b: Rect | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  )
}

const emptySubscribe = () => () => {}

// Error boundary to catch any unexpected step failure, skip step, and preserve overlay
interface TourErrorBoundaryProps {
  children: React.ReactNode
  onSkipStep: () => void
}

interface TourErrorBoundaryState {
  hasError: boolean
}

export class TourErrorBoundary extends React.Component<
  TourErrorBoundaryProps,
  TourErrorBoundaryState
> {
  constructor(props: TourErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): TourErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[Tour Error Boundary] Caught error:', error, errorInfo)
    }
    this.props.onSkipStep()
    this.setState({ hasError: false })
  }

  render() {
    if (this.state.hasError) {
      return null
    }
    return this.props.children
  }
}

function ContinuousTourInner() {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    isOpen,
    isTransitioning,
    showReturningPrompt,
    acceptTourPrompt,
    skipTourPrompt,
    currentStepIndex,
    currentStep,
    totalSteps,
    isFirstStep,
    isLastStep,
    targetElement,
    nextStep,
    prevStep,
    closeTour,
    skipStep,
  } = useContinuousTour()

  const [targetRect, setTargetRect] = useState<Rect | null>(null)
  const [targetRadius, setTargetRadius] = useState<number>(16)
  const [viewportSize, setViewportSize] = useState({ width: 1280, height: 800 })
  const [cardHeight, setCardHeight] = useState(240)

  const isScrollingRef = useRef(false)
  const lastRectRef = useRef<Rect | null>(null)
  const lastRadiusRef = useRef<number>(16)
  const nextButtonRef = useRef<HTMLButtonElement | null>(null)
  const lastScrolledStepRef = useRef<string | null>(null)

  // Measure card element height when mounted
  const cardCallbackRef = useCallback((node: HTMLDivElement | null) => {
    if (node) {
      const h = node.offsetHeight
      if (h > 0) setCardHeight(h)
    }
  }, [])

  // Keep track of viewport dimensions
  useEffect(() => {
    if (typeof window === 'undefined') return
    const updateSize = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      })
    }
    updateSize()
    window.addEventListener('resize', updateSize, { passive: true })
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  // Single RAF-scheduled measurement loop: measures target once per frame
  useEffect(() => {
    if (!isOpen || !targetElement) {
      lastRectRef.current = null
      const timer = requestAnimationFrame(() => {
        setTargetRect(null)
      })
      return () => cancelAnimationFrame(timer)
    }

    // Immediately measure target on the same frame it appears
    const r0 = targetElement.getBoundingClientRect()
    const computed0 = window.getComputedStyle(targetElement)
    const rawRadius0 = parseFloat(computed0.borderRadius) || 0
    const initialRect: Rect = {
      top: r0.top,
      left: r0.left,
      bottom: r0.bottom,
      right: r0.right,
      width: r0.width,
      height: r0.height,
    }
    lastRectRef.current = initialRect
    lastRadiusRef.current = rawRadius0
    const initTimer = requestAnimationFrame(() => {
      setTargetRect(initialRect)
      setTargetRadius(rawRadius0)
    })

    let rafId: number
    let active = true

    const tick = () => {
      if (!active) return
      if (targetElement && targetElement.isConnected) {
        const r = targetElement.getBoundingClientRect()
        const computed = window.getComputedStyle(targetElement)
        const rawRadius = parseFloat(computed.borderRadius) || 0

        const newRect: Rect = {
          top: r.top,
          left: r.left,
          bottom: r.bottom,
          right: r.right,
          width: r.width,
          height: r.height,
        }

        if (
          !rectEquals(lastRectRef.current, newRect) ||
          Math.abs(lastRadiusRef.current - rawRadius) > 0.5
        ) {
          lastRectRef.current = newRect
          lastRadiusRef.current = rawRadius
          setTargetRect(newRect)
          setTargetRadius(rawRadius)
        }
      } else if (currentStep) {
        const reacquired = document.getElementById(currentStep.targetId)
        if (reacquired && reacquired.isConnected) {
          const r = reacquired.getBoundingClientRect()
          const computed = window.getComputedStyle(reacquired)
          const rawRadius = parseFloat(computed.borderRadius) || 0
          const newRect: Rect = {
            top: r.top,
            left: r.left,
            bottom: r.bottom,
            right: r.right,
            width: r.width,
            height: r.height,
          }
          if (
            !rectEquals(lastRectRef.current, newRect) ||
            Math.abs(lastRadiusRef.current - rawRadius) > 0.5
          ) {
            lastRectRef.current = newRect
            lastRadiusRef.current = rawRadius
            setTargetRect(newRect)
            setTargetRadius(rawRadius)
          }
        } else if (lastRectRef.current !== null) {
          lastRectRef.current = null
          setTargetRect(null)
        }
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)

    const ro = new ResizeObserver(() => {
      // Observer notifies on element dimension changes
    })
    ro.observe(targetElement)

    return () => {
      active = false
      cancelAnimationFrame(initTimer)
      cancelAnimationFrame(rafId)
      ro.disconnect()
    }
  }, [isOpen, targetElement, currentStep])

  // Scroll target into view once per step if not fully visible
  // If target is tall (e.g. settings cards > viewport height - 80), scroll to block: 'start' so header is visible
  useEffect(() => {
    if (!isOpen || !targetElement || !currentStep) return
    const stepKey = `${currentStepIndex}-${currentStep.id}`

    if (lastScrolledStepRef.current === stepKey) {
      return
    }
    lastScrolledStepRef.current = stepKey

    const r = targetElement.getBoundingClientRect()
    const isTall = targetElement.offsetHeight > window.innerHeight - 80
    const isFullyVisible = isTall
      ? r.top >= 40 && r.top <= 140
      : r.top >= 20 &&
        r.bottom <= window.innerHeight - 20 &&
        r.left >= 10 &&
        r.right <= window.innerWidth - 10

    if (!isFullyVisible) {
      isScrollingRef.current = true
      if (isTall) {
        targetElement.scrollIntoView({ block: 'start', behavior: 'smooth' })
      } else {
        targetElement.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }

      let ended = false
      const onScrollEnd = () => {
        if (ended) return
        ended = true
        window.removeEventListener('scrollend', onScrollEnd)
        isScrollingRef.current = false

        if (targetElement) {
          const r2 = targetElement.getBoundingClientRect()
          const computed = window.getComputedStyle(targetElement)
          const rawRadius = parseFloat(computed.borderRadius) || 0
          const newRect: Rect = {
            top: r2.top,
            left: r2.left,
            bottom: r2.bottom,
            right: r2.right,
            width: r2.width,
            height: r2.height,
          }
          lastRectRef.current = newRect
          lastRadiusRef.current = rawRadius
          setTargetRect(newRect)
          setTargetRadius(rawRadius)

          requestAnimationFrame(() => {
            if (!targetElement) return
            const r3 = targetElement.getBoundingClientRect()
            const comp3 = window.getComputedStyle(targetElement)
            const rad3 = parseFloat(comp3.borderRadius) || 0
            const finalRect: Rect = {
              top: r3.top,
              left: r3.left,
              bottom: r3.bottom,
              right: r3.right,
              width: r3.width,
              height: r3.height,
            }
            lastRectRef.current = finalRect
            lastRadiusRef.current = rad3
            setTargetRect(finalRect)
            setTargetRadius(rad3)
          })
        }
      }

      window.addEventListener('scrollend', onScrollEnd, { once: true, passive: true })
      const fallbackTimer = setTimeout(() => {
        if (!ended) onScrollEnd()
      }, 400)

      return () => {
        clearTimeout(fallbackTimer)
        window.removeEventListener('scrollend', onScrollEnd)
      }
    }
  }, [isOpen, targetElement, currentStepIndex, currentStep])

  // Focus next button on step transition
  useEffect(() => {
    if (isOpen && nextButtonRef.current && !isTransitioning) {
      const timer = setTimeout(() => {
        nextButtonRef.current?.focus()
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [isOpen, currentStepIndex, isTransitioning])

  // Keyboard navigation: Esc to close, Arrow keys to navigate
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeTour()
      } else if (e.key === 'ArrowRight') {
        if (!isTransitioning) {
          e.preventDefault()
          nextStep()
        }
      } else if (e.key === 'ArrowLeft') {
        if (!isFirstStep && !isTransitioning) {
          e.preventDefault()
          prevStep()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, closeTour, nextStep, prevStep, isFirstStep, isTransitioning])

  // Keyboard navigation for returning user prompt
  useEffect(() => {
    if (!showReturningPrompt) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        skipTourPrompt()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showReturningPrompt, skipTourPrompt])

  if (!isMounted) return null

  // Returning user popup prompt
  if (showReturningPrompt && !isOpen) {
    const isMobile = viewportSize.width < 640
    return createPortal(
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center p-4 pointer-events-auto"
        style={{
          backgroundColor: 'rgba(0, 0, 0, 0.08)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="returning-tour-dialog-title"
          className="rounded-2xl border border-black/10 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl p-6 text-slate-900 dark:text-white pointer-events-auto"
          style={
            isMobile
              ? {
                  position: 'fixed',
                  bottom: '16px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: 'min(360px, calc(100vw - 32px))',
                  zIndex: 10001,
                }
              : {
                  position: 'relative',
                  width: 'min(420px, calc(100vw - 32px))',
                  zIndex: 10001,
                }
          }
        >
          {/* Header with Title & Close button */}
          <div className="flex items-start justify-between gap-3 mb-2.5">
            <h3
              id="returning-tour-dialog-title"
              className="text-[18px] font-bold text-slate-900 dark:text-white leading-snug"
            >
              Take a quick tour?
            </h3>
            <button
              type="button"
              onClick={skipTourPrompt}
              aria-label="Skip tour"
              className="size-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Copy */}
          <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300 font-normal mb-6">
            See how your study time, revisions, to-dos and classes work. It takes about two minutes, and you can replay it any time from Settings.
          </p>

          {/* Action buttons: both at least 44px tall */}
          <div className="flex flex-col sm:flex-row-reverse items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={acceptTourPrompt}
              className="h-[44px] px-5 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <span>Take a quick tour</span>
              <ChevronRight className="size-4" />
            </button>

            <button
              type="button"
              onClick={skipTourPrompt}
              className="h-[44px] px-5 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all cursor-pointer border border-black/10 dark:border-white/10"
            >
              <span>Skip</span>
            </button>
          </div>
        </div>
      </div>,
      document.body
    )
  }

  if (!isOpen || !currentStep) {
    return null
  }

  const isMobile = viewportSize.width < 640
  const ringRadius = targetRadius === 0 ? 0 : targetRadius >= 999 ? 9999 : targetRadius + 4

  // Calculate card position on desktop (side anchored with boundary clamp & flip)
  let cardStyle: React.CSSProperties = {}

  if (isMobile) {
    // Bottom-sheet layout on mobile
    cardStyle = {
      position: 'fixed',
      bottom: '16px',
      left: '50%',
      transform: 'translateX(-50%)',
      width: 'min(340px, calc(100vw - 32px))',
      zIndex: 10001,
      pointerEvents: 'auto',
      transition: 'none',
    }
  } else if (targetRect) {
    const cardWidth = 340
    const margin = 16
    let preferredSide = currentStep.side

    // Ring outer boundaries (ring has 4px border outside target)
    const ringTop = targetRect.top - 4
    const ringBottom = targetRect.bottom + 4
    const ringLeft = targetRect.left - 4
    const ringRight = targetRect.right + 4

    // Bounds checking and flip calculation against ring outer boundaries
    if (preferredSide === 'bottom' && ringBottom + margin + cardHeight > viewportSize.height) {
      if (ringTop - margin - cardHeight >= 0) {
        preferredSide = 'top'
      }
    } else if (preferredSide === 'top' && ringTop - margin - cardHeight < 0) {
      if (ringBottom + margin + cardHeight <= viewportSize.height) {
        preferredSide = 'bottom'
      }
    } else if (preferredSide === 'right' && ringRight + margin + cardWidth > viewportSize.width) {
      if (ringLeft - margin - cardWidth >= 0) {
        preferredSide = 'left'
      }
    } else if (preferredSide === 'left' && ringLeft - margin - cardWidth < 0) {
      if (ringRight + margin + cardWidth <= viewportSize.width) {
        preferredSide = 'right'
      }
    }

    let top = 0
    let left = 0

    if (preferredSide === 'bottom') {
      top = ringBottom + margin
      left = targetRect.left + (targetRect.width - cardWidth) / 2
    } else if (preferredSide === 'top') {
      top = ringTop - margin - cardHeight
      left = targetRect.left + (targetRect.width - cardWidth) / 2
    } else if (preferredSide === 'right') {
      top = targetRect.top + (targetRect.height - cardHeight) / 2
      left = ringRight + margin
    } else {
      // left
      top = targetRect.top + (targetRect.height - cardHeight) / 2
      left = ringLeft - margin - cardWidth
    }

    // Viewport clamping with 16px padding
    const clampedTop = Math.max(margin, Math.min(viewportSize.height - cardHeight - margin, top))
    const clampedLeft = Math.max(margin, Math.min(viewportSize.width - cardWidth - margin, left))

    cardStyle = {
      position: 'fixed',
      top: 0,
      left: 0,
      transform: `translate3d(${clampedLeft}px, ${clampedTop}px, 0)`,
      width: `${cardWidth}px`,
      zIndex: 10001,
      pointerEvents: 'auto',
      transition: 'none',
    }
  } else {
    // If target not yet resolved, keep in center
    cardStyle = {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: 'min(360px, calc(100vw - 32px))',
      zIndex: 10001,
      pointerEvents: 'auto',
      transition: 'none',
    }
  }

  return (
    <TourErrorBoundary onSkipStep={skipStep}>
      {createPortal(
        <div
          className="fixed inset-0 z-[10000] pointer-events-none"
          style={{ overflow: 'hidden' }}
        >
      {/* 1. Four Blurred & Dimmed Boundary Strips (Top, Bottom, Left, Right) */}
      {/* Top Strip */}
      <div
        data-testid="tour-strip-top"
        className="fixed pointer-events-none z-[10000]"
        style={{
          top: 0,
          left: 0,
          right: 0,
          height: targetRect ? `${Math.max(0, targetRect.top)}px` : '100vh',
          backgroundColor: 'rgba(0, 0, 0, 0.08)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          transition: 'none',
        }}
      />
      {/* Bottom Strip */}
      <div
        data-testid="tour-strip-bottom"
        className="fixed pointer-events-none z-[10000]"
        style={{
          display: targetRect ? 'block' : 'none',
          top: targetRect ? `${Math.max(0, targetRect.bottom)}px` : 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.08)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          transition: 'none',
        }}
      />
      {/* Left Strip */}
      <div
        data-testid="tour-strip-left"
        className="fixed pointer-events-none z-[10000]"
        style={{
          display: targetRect ? 'block' : 'none',
          top: targetRect ? `${Math.max(0, targetRect.top)}px` : 0,
          left: 0,
          width: targetRect ? `${Math.max(0, targetRect.left)}px` : 0,
          height: targetRect ? `${Math.max(0, targetRect.height)}px` : 0,
          backgroundColor: 'rgba(0, 0, 0, 0.08)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          transition: 'none',
        }}
      />
      {/* Right Strip */}
      <div
        data-testid="tour-strip-right"
        className="fixed pointer-events-none z-[10000]"
        style={{
          display: targetRect ? 'block' : 'none',
          top: targetRect ? `${Math.max(0, targetRect.top)}px` : 0,
          left: targetRect ? `${Math.max(0, targetRect.right)}px` : 0,
          right: 0,
          height: targetRect ? `${Math.max(0, targetRect.height)}px` : 0,
          backgroundColor: 'rgba(0, 0, 0, 0.08)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          transition: 'none',
        }}
      />

      {/* 2. 4px Solid Pulsing Highlight Ring hugging target */}
      {targetRect && (
        <div
          data-testid="tour-highlight-ring"
          className="fixed pointer-events-none z-[10000]"
          style={{
            top: 0,
            left: 0,
            width: `${targetRect.width + 8}px`,
            height: `${targetRect.height + 8}px`,
            transform: `translate3d(${targetRect.left - 4}px, ${targetRect.top - 4}px, 0)`,
            borderRadius: `${ringRadius}px`,
            border: `4px solid ${currentAccentColor}`,
            boxSizing: 'border-box',
            transition: 'none',
            animation: 'tour-ring-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
          }}
        />
      )}

      {/* 3. Dialog Card */}
      <div
        ref={cardCallbackRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="continuous-tour-dialog-title"
        className="rounded-2xl border border-black/10 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl p-5 text-slate-900 dark:text-white pointer-events-auto"
        style={cardStyle}
      >
        {/* Card Header: Step Pill & Close Button */}
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2">
            <span
              className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
            >
              Step {currentStepIndex + 1} of {totalSteps}
            </span>
          </div>

          <button
            type="button"
            onClick={closeTour}
            aria-label="Close tour"
            className="size-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Title */}
        <h3
          id="continuous-tour-dialog-title"
          className="text-[17px] font-bold text-slate-900 dark:text-white leading-snug mb-1.5"
        >
          {currentStep.title}
        </h3>

        {/* Content */}
        <p className="text-[14px] leading-relaxed text-slate-600 dark:text-slate-300 font-normal mb-5">
          {currentStep.text}
        </p>

        {/* Navigation Actions */}
        <div className="flex items-center justify-between gap-2.5 pt-1 border-t border-black/5 dark:border-white/10">
          {!isFirstStep ? (
            <button
              type="button"
              onClick={prevStep}
              disabled={isTransitioning}
              className="h-[44px] px-3.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="size-4" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          <button
            ref={nextButtonRef}
            type="button"
            onClick={nextStep}
            disabled={isTransitioning}
            className="h-[44px] px-5 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            {isTransitioning ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Loading…</span>
              </>
            ) : (
              <>
                <span>{isLastStep ? 'Finish' : 'Next'}</span>
                {isLastStep ? (
                  <Check className="size-4" />
                ) : (
                  <ChevronRight className="size-4" />
                )}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Keyframe pulse animation for highlight ring */}
      <style jsx global>{`
        @keyframes tour-ring-pulse {
          0%,
          100% {
            opacity: 0.6;
          }
          50% {
            opacity: 1;
          }
        }
      `}</style>
        </div>,
        document.body
      )}
    </TourErrorBoundary>
  )
}

export function ContinuousTour() {
  return <ContinuousTourInner />
}
