'use client'

import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronRight, ChevronLeft, Check } from 'lucide-react'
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

export function ContinuousTour() {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    isOpen,
    currentStepIndex,
    currentStep,
    totalSteps,
    isFirstStep,
    isLastStep,
    targetElement,
    nextStep,
    prevStep,
    closeTour,
  } = useContinuousTour()

  const [targetRect, setTargetRect] = useState<Rect | null>(null)
  const [targetRadius, setTargetRadius] = useState<number>(16)
  const [viewportSize, setViewportSize] = useState({ width: 1280, height: 800 })
  const [isScrolling, setIsScrolling] = useState(false)
  const [cardHeight, setCardHeight] = useState(240)

  const lastRectRef = useRef<Rect | null>(null)
  const rafRef = useRef<number | null>(null)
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

  // Passive RAF-scheduled measurement of target element
  const measure = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => {
      if (!targetElement) {
        lastRectRef.current = null
        setTargetRect(null)
        return
      }

      const r = targetElement.getBoundingClientRect()
      const computed = window.getComputedStyle(targetElement)
      const rawRadius = parseFloat(computed.borderRadius) || 16

      const newRect: Rect = {
        top: r.top,
        left: r.left,
        bottom: r.bottom,
        right: r.right,
        width: r.width,
        height: r.height,
      }

      // Avoid unnecessary state updates if rect has not meaningfully moved
      if (!rectEquals(lastRectRef.current, newRect)) {
        lastRectRef.current = newRect
        setTargetRect(newRect)
        setTargetRadius(rawRadius)
      }
    })
  }, [targetElement])

  // Attach ResizeObserver and scroll/resize listeners ONLY while open
  useEffect(() => {
    if (!isOpen || !targetElement) return

    measure()

    const ro = new ResizeObserver(() => {
      measure()
    })
    ro.observe(targetElement)

    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure, { passive: true })

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      ro.disconnect()
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [isOpen, targetElement, measure])

  // Scroll target into view once per step if not fully visible
  useEffect(() => {
    if (!isOpen || !targetElement || !currentStep) return
    const stepKey = `${currentStepIndex}-${currentStep.id}`

    if (lastScrolledStepRef.current === stepKey) {
      return
    }
    lastScrolledStepRef.current = stepKey

    const r = targetElement.getBoundingClientRect()
    const isFullyVisible =
      r.top >= 20 &&
      r.bottom <= window.innerHeight - 20 &&
      r.left >= 10 &&
      r.right <= window.innerWidth - 10

    if (!isFullyVisible) {
      const scrollRaf = requestAnimationFrame(() => setIsScrolling(true))
      targetElement.scrollIntoView({ block: 'center', behavior: 'smooth' })

      let ended = false
      const onScrollEnd = () => {
        if (ended) return
        ended = true
        window.removeEventListener('scrollend', onScrollEnd)
        setIsScrolling(false)
        measure()
      }

      window.addEventListener('scrollend', onScrollEnd, { once: true, passive: true })
      const fallbackTimer = setTimeout(() => {
        if (!ended) onScrollEnd()
      }, 400)

      return () => {
        cancelAnimationFrame(scrollRaf)
        clearTimeout(fallbackTimer)
        window.removeEventListener('scrollend', onScrollEnd)
      }
    } else {
      measure()
    }
  }, [isOpen, targetElement, currentStepIndex, currentStep, measure])

  // Focus next button on step transition
  useEffect(() => {
    if (isOpen && nextButtonRef.current) {
      const timer = setTimeout(() => {
        nextButtonRef.current?.focus()
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [isOpen, currentStepIndex])

  // Keyboard navigation: Esc to close, Arrow keys to navigate
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeTour()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        nextStep()
      } else if (e.key === 'ArrowLeft') {
        if (!isFirstStep) {
          e.preventDefault()
          prevStep()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, closeTour, nextStep, prevStep, isFirstStep])

  if (!isMounted || !isOpen || !currentStep || !targetElement) {
    return null
  }

  const isMobile = viewportSize.width < 640
  const padding = 4
  const ringRadius = targetRadius === 0 ? 0 : targetRadius >= 999 ? 9999 : targetRadius + padding

  // Cut-out rect dimensions (fallback to center of screen if not measured yet)
  const cutoutRect = targetRect
    ? {
        x: targetRect.left - padding,
        y: targetRect.top - padding,
        width: Math.max(0, targetRect.width + padding * 2),
        height: Math.max(0, targetRect.height + padding * 2),
      }
    : {
        x: viewportSize.width / 2 - 100,
        y: viewportSize.height / 2 - 100,
        width: 200,
        height: 200,
      }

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
    }
  } else if (targetRect) {
    const cardWidth = 340
    const margin = 16
    let preferredSide = currentStep.side

    // Bounds checking and flip calculation
    if (preferredSide === 'bottom' && targetRect.bottom + margin + cardHeight > viewportSize.height) {
      if (targetRect.top - margin - cardHeight >= 0) {
        preferredSide = 'top'
      }
    } else if (preferredSide === 'top' && targetRect.top - margin - cardHeight < 0) {
      if (targetRect.bottom + margin + cardHeight <= viewportSize.height) {
        preferredSide = 'bottom'
      }
    } else if (preferredSide === 'right' && targetRect.right + margin + cardWidth > viewportSize.width) {
      if (targetRect.left - margin - cardWidth >= 0) {
        preferredSide = 'left'
      }
    } else if (preferredSide === 'left' && targetRect.left - margin - cardWidth < 0) {
      if (targetRect.right + margin + cardWidth <= viewportSize.width) {
        preferredSide = 'right'
      }
    }

    let top = 0
    let left = 0

    if (preferredSide === 'bottom') {
      top = targetRect.bottom + margin
      left = targetRect.left + (targetRect.width - cardWidth) / 2
    } else if (preferredSide === 'top') {
      top = targetRect.top - margin - cardHeight
      left = targetRect.left + (targetRect.width - cardWidth) / 2
    } else if (preferredSide === 'right') {
      top = targetRect.top + (targetRect.height - cardHeight) / 2
      left = targetRect.right + margin
    } else {
      // left
      top = targetRect.top + (targetRect.height - cardHeight) / 2
      left = targetRect.left - margin - cardWidth
    }

    // Viewport clamping with 16px padding
    const clampedTop = Math.max(margin, Math.min(viewportSize.height - cardHeight - margin, top))
    const clampedLeft = Math.max(margin, Math.min(viewportSize.width - cardWidth - margin, left))

    cardStyle = {
      position: 'fixed',
      top: `${clampedTop}px`,
      left: `${clampedLeft}px`,
      width: `${cardWidth}px`,
      zIndex: 10001,
      pointerEvents: 'auto',
      transition: isScrolling ? 'none' : 'transform 200ms ease-out, opacity 200ms ease-out',
    }
  }

  const maskId = 'continuous-tour-cutout-mask'

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] pointer-events-none"
      style={{ overflow: 'hidden' }}
    >
      {/* 1. Global Dim & Blur Mask Overlay */}
      {/* SVG mask definition */}
      <svg
        className="fixed inset-0 w-0 h-0 pointer-events-none"
        style={{ width: 0, height: 0, position: 'absolute' }}
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            {/* White covers entire viewport (visible dim & blur) */}
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {/* Black rounded rect cuts out the target (fully transparent, original colors preserved) */}
            <rect
              x={cutoutRect.x}
              y={cutoutRect.y}
              width={cutoutRect.width}
              height={cutoutRect.height}
              rx={ringRadius}
              ry={ringRadius}
              fill="black"
            />
          </mask>
        </defs>
      </svg>

      {/* Viewport Dim & Blur Overlay div masked by the SVG mask */}
      <div
        className="fixed inset-0 w-full h-full pointer-events-none"
        style={{
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0, 0, 0, 0.32)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          mask: `url(#${maskId})`,
          WebkitMask: `url(#${maskId})`,
        }}
      />

      {/* 2. 2px Pulsing Highlight Ring around target */}
      {targetRect && (
        <div
          className="fixed pointer-events-none z-[10000]"
          style={{
            top: `${cutoutRect.y}px`,
            left: `${cutoutRect.x}px`,
            width: `${cutoutRect.width}px`,
            height: `${cutoutRect.height}px`,
            borderRadius: `${ringRadius}px`,
            border: `2px solid ${currentAccentColor}`,
            boxShadow: `0 0 16px ${currentAccentColor}44`,
            boxSizing: 'border-box',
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
          <span
            className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
            style={{
              backgroundColor: `${currentAccentColor}1A`,
              color: currentAccentColor,
            }}
          >
            Step {currentStepIndex + 1} of {totalSteps}
          </span>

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
              className="h-[44px] px-3.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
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
            className="h-[44px] px-5 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            <span>{isLastStep ? 'Finish' : 'Next'}</span>
            {isLastStep ? (
              <Check className="size-4" />
            ) : (
              <ChevronRight className="size-4" />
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
  )
}
