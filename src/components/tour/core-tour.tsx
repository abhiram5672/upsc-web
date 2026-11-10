'use client'

import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronRight, ChevronLeft, Check, Sparkles } from 'lucide-react'
import { useTour, type CorePageKey } from './use-tour'
import { useAppTheme } from '@/context/theme-context'
import { cn } from '@/lib/utils'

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

function computeCardPosition(
  targetBox: Rect | null,
  preferredSide: 'top' | 'bottom' | 'left' | 'right' | undefined,
  cardW: number,
  cardH: number,
  viewportW: number,
  viewportH: number
): { top: number; left: number } {
  const MARGIN = 16
  const GAP = 12

  // On phone (<640px), place card at bottom as a sheet with 16px margin
  if (viewportW < 640) {
    return {
      top: Math.max(MARGIN, viewportH - cardH - MARGIN),
      left: Math.max(MARGIN, (viewportW - cardW) / 2),
    }
  }

  // Centered position when no target box
  if (!targetBox) {
    return {
      top: Math.max(MARGIN, (viewportH - cardH) / 2),
      left: Math.max(MARGIN, (viewportW - cardW) / 2),
    }
  }

  let side = preferredSide || 'bottom'

  // Flip if requested side exceeds viewport boundaries
  if (side === 'bottom') {
    if (
      targetBox.bottom + GAP + cardH > viewportH - MARGIN &&
      targetBox.top - GAP - cardH >= MARGIN
    ) {
      side = 'top'
    }
  } else if (side === 'top') {
    if (
      targetBox.top - GAP - cardH < MARGIN &&
      targetBox.bottom + GAP + cardH <= viewportH - MARGIN
    ) {
      side = 'bottom'
    }
  } else if (side === 'left') {
    if (targetBox.left - GAP - cardW < MARGIN) {
      if (targetBox.right + GAP + cardW <= viewportW - MARGIN) {
        side = 'right'
      } else {
        side = targetBox.top - GAP - cardH >= MARGIN ? 'top' : 'bottom'
      }
    }
  } else if (side === 'right') {
    if (targetBox.right + GAP + cardW > viewportW - MARGIN) {
      if (targetBox.left - GAP - cardW >= MARGIN) {
        side = 'left'
      } else {
        side = targetBox.top - GAP - cardH >= MARGIN ? 'top' : 'bottom'
      }
    }
  }

  let top = 0
  let left = 0

  if (side === 'bottom') {
    top = targetBox.bottom + GAP
    left = targetBox.left + (targetBox.width - cardW) / 2
  } else if (side === 'top') {
    top = targetBox.top - GAP - cardH
    left = targetBox.left + (targetBox.width - cardW) / 2
  } else if (side === 'left') {
    left = targetBox.left - GAP - cardW
    top = targetBox.top + (targetBox.height - cardH) / 2
  } else if (side === 'right') {
    left = targetBox.right + GAP
    top = targetBox.top + (targetBox.height - cardH) / 2
  }

  // Clamp within viewport
  top = Math.max(MARGIN, Math.min(top, viewportH - cardH - MARGIN))
  left = Math.max(MARGIN, Math.min(left, viewportW - cardW - MARGIN))

  return { top, left }
}

export interface CoreTourProps {
  page: CorePageKey
  autoStart?: boolean
}

export function CoreTour({ page, autoStart = true }: CoreTourProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    isOpen,
    currentStepIndex,
    currentStep,
    totalSteps,
    isLastStep,
    closeTour,
    nextStep,
    prevStep,
  } = useTour({ page, autoStart })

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
      if (!currentStep) {
        lastRectRef.current = null
        setTargetRect(null)
        return
      }

      const el = document.getElementById(currentStep.targetId)
      if (!el) {
        lastRectRef.current = null
        setTargetRect(null)
        return
      }

      const r = el.getBoundingClientRect()
      const computed = window.getComputedStyle(el)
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
  }, [currentStep])

  // Attach ResizeObserver and scroll/resize listeners for active target
  useEffect(() => {
    if (!isOpen || !currentStep) return

    const el = document.getElementById(currentStep.targetId)
    if (!el) return

    measure()

    const ro = new ResizeObserver(() => {
      measure()
    })
    ro.observe(el)

    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure, { passive: true })

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      ro.disconnect()
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [isOpen, currentStep, measure])

  // Scroll target into view once per step if not fully visible
  useEffect(() => {
    if (!isOpen || !currentStep) return
    const stepKey = `${page}-${currentStepIndex}-${currentStep.id}`

    if (lastScrolledStepRef.current === stepKey) {
      return
    }
    lastScrolledStepRef.current = stepKey

    const el = document.getElementById(currentStep.targetId)
    if (!el) return

    const r = el.getBoundingClientRect()
    const isFullyVisible =
      r.top >= 20 &&
      r.bottom <= window.innerHeight - 20 &&
      r.left >= 10 &&
      r.right <= window.innerWidth - 10

    if (!isFullyVisible) {
      const scrollRaf = requestAnimationFrame(() => setIsScrolling(true))
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })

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
  }, [isOpen, currentStep, currentStepIndex, page, measure])

  // Keyboard navigation: Esc, Left Arrow, Right Arrow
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
        e.preventDefault()
        prevStep()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, closeTour, nextStep, prevStep])

  // Shift focus to Next button when step changes
  useEffect(() => {
    if (isOpen && !isScrolling) {
      const timer = setTimeout(() => {
        nextButtonRef.current?.focus()
      }, 80)
      return () => clearTimeout(timer)
    }
  }, [isOpen, currentStepIndex, isScrolling])

  if (!mounted || !isOpen || !currentStep) return null

  // 8px concentric padding around target
  const pad = 8
  const targetBox: Rect | null =
    targetRect && currentStep.targetId
      ? {
          top: Math.max(0, targetRect.top - pad),
          left: Math.max(0, targetRect.left - pad),
          bottom: targetRect.bottom + pad,
          right: targetRect.right + pad,
          width: targetRect.width + pad * 2,
          height: targetRect.height + pad * 2,
        }
      : null

  // Concentric border radius: target's radius + pad
  const cutoutRadius = targetRadius + pad

  const cardW = Math.min(340, viewportSize.width - 32)
  const cardPos = computeCardPosition(
    targetBox,
    currentStep.side,
    cardW,
    cardHeight,
    viewportSize.width,
    viewportSize.height
  )

  const maskId = `tour-cutout-mask-${page}`

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] pointer-events-none select-none"
      aria-hidden="false"
    >
      {/* Pulse keyframe injected safely */}
      <style>{`
        @keyframes tour-ring-pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.4;
          }
        }
      `}</style>

      {/* SVG Mask Definition */}
      <svg
        aria-hidden="true"
        className="fixed top-0 left-0 w-full h-full pointer-events-none z-[-1]"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
        }}
      >
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            {/* White: covers entire viewport so blur and dim apply */}
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {/* Black: punches clean rounded hole over the target with 8px concentric padding */}
            {targetBox && (
              <rect
                x={targetBox.left}
                y={targetBox.top}
                width={targetBox.width}
                height={targetBox.height}
                rx={cutoutRadius}
                ry={cutoutRadius}
                fill="black"
              />
            )}
          </mask>
        </defs>
      </svg>

      {/* Single Overlay Layer: dim + blur masked by the SVG cutout */}
      <div
        className="fixed inset-0 pointer-events-none z-[9998] transition-opacity duration-200"
        style={{
          backgroundColor: 'rgba(0, 0, 0, 0.45)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          mask: `url(#${maskId})`,
          WebkitMask: `url(#${maskId})`,
        }}
      />

      {/* 2px Pulsing Highlight Ring around the cut-out */}
      {targetBox && (
        <div
          className="fixed top-0 left-0 pointer-events-none z-[9999]"
          style={{
            width: `${targetBox.width}px`,
            height: `${targetBox.height}px`,
            transform: `translate3d(${targetBox.left}px, ${targetBox.top}px, 0)`,
            borderRadius: `${cutoutRadius}px`,
            boxShadow: `0 0 0 2px ${currentAccentColor}, 0 0 20px ${currentAccentColor}66`,
            transition: 'transform 250ms cubic-bezier(0.4, 0, 0.2, 1), opacity 200ms ease',
            animation: 'tour-ring-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
          }}
        />
      )}

      {/* Tour Card Dialog */}
      <div
        ref={cardCallbackRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-dialog-title"
        className={cn(
          'fixed z-[10000] pointer-events-auto select-auto',
          'rounded-2xl p-5',
          'border-[1.2px] border-white/70 dark:border-white/15',
          'bg-white/95 dark:bg-slate-900/95',
          'backdrop-blur-xl',
          'shadow-[0_16px_48px_0_rgba(11,18,32,0.2)] dark:shadow-[0_16px_48px_0_rgba(0,0,0,0.65)]',
          'text-slate-900 dark:text-slate-100',
          'transition-all duration-200 ease-out',
          isScrolling ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'
        )}
        style={{
          width: `${cardW}px`,
          transform: `translate3d(${cardPos.left}px, ${cardPos.top}px, 0)`,
          top: 0,
          left: 0,
        }}
      >
        {/* Header: Step counter and Close */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <span
              className="size-7 rounded-lg flex items-center justify-center shrink-0 shadow-xs"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <Sparkles className="size-3.5" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 tabular-nums">
              Step {currentStepIndex + 1} of {totalSteps}
            </span>
          </div>

          <button
            type="button"
            onClick={closeTour}
            className="size-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Close tour"
            title="Close (Esc)"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Title */}
        <h3
          id="tour-dialog-title"
          className="text-[17px] font-bold text-slate-900 dark:text-white tracking-tight leading-snug mb-1.5"
        >
          {currentStep.title}
        </h3>

        {/* Text */}
        <p className="text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
          {currentStep.text}
        </p>

        {/* Action Buttons: Back / Skip and Next / Done */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/5 dark:border-white/10">
          <div>
            {currentStepIndex > 0 ? (
              <button
                type="button"
                onClick={prevStep}
                className="min-h-[44px] px-3.5 rounded-xl text-[14px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 transition-all inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="size-4" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={closeTour}
                className="min-h-[44px] px-3 text-[14px] font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
              >
                Skip
              </button>
            )}
          </div>

          <button
            ref={nextButtonRef}
            type="button"
            onClick={nextStep}
            className="min-h-[44px] px-5 rounded-xl text-[14px] font-semibold shadow-sm transition-all duration-150 transform-gpu active:scale-95 inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            <span>{isLastStep ? 'Done' : 'Next'}</span>
            {isLastStep ? (
              <Check className="size-4" strokeWidth={2.5} />
            ) : (
              <ChevronRight className="size-4" />
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
