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
import { useTour } from './use-tour'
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

  top = Math.max(MARGIN, Math.min(viewportH - cardH - MARGIN, top))
  left = Math.max(MARGIN, Math.min(viewportW - cardW - MARGIN, left))

  return { top, left }
}

const subscribeEmpty = () => () => {}

export function TodayTour({ autoStart = true }: { autoStart?: boolean }) {
  const {
    isOpen,
    currentStepIndex,
    currentStep,
    totalSteps,
    isLastStep,
    closeTour,
    nextStep,
    prevStep,
  } = useTour(autoStart)

  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const mounted = useSyncExternalStore(
    subscribeEmpty,
    () => true,
    () => false
  )

  const [targetRect, setTargetRect] = useState<Rect | null>(null)
  const [viewportSize, setViewportSize] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  })
  const [isScrolling, setIsScrolling] = useState(false)
  const [cardHeight, setCardHeight] = useState(190)

  const nextButtonRef = useRef<HTMLButtonElement>(null)
  const targetRectRef = useRef<Rect | null>(null)
  const targetElementRef = useRef<HTMLElement | null>(null)
  const hasScrolledForStepRef = useRef<number | null>(null)

  const cardCallbackRef = useCallback((node: HTMLDivElement | null) => {
    if (node) {
      const h = node.offsetHeight
      if (h > 0) {
        setCardHeight((prev) => (Math.abs(prev - h) > 2 ? h : prev))
      }
    }
  }, [])

  // Focus Next button whenever a step opens
  useEffect(() => {
    if (isOpen && !isScrolling) {
      const timer = setTimeout(() => {
        nextButtonRef.current?.focus()
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [isOpen, currentStepIndex, isScrolling])

  // Keyboard navigation: Escape closes, ArrowRight next, ArrowLeft prev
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

  // Measure target bounding rect using requestAnimationFrame with lag-free deduplication
  const measure = useCallback(() => {
    const el = targetElementRef.current
    if (!el) {
      if (targetRectRef.current !== null) {
        targetRectRef.current = null
        setTargetRect(null)
      }
      return
    }

    const b = el.getBoundingClientRect()
    const nextRect: Rect = {
      top: b.top,
      left: b.left,
      bottom: b.bottom,
      right: b.right,
      width: b.width,
      height: b.height,
    }

    if (!rectEquals(targetRectRef.current, nextRect)) {
      targetRectRef.current = nextRect
      setTargetRect(nextRect)
    }
  }, [])

  // Handle active step changes, element discovery, smooth scrolling, and observers
  useEffect(() => {
    if (!isOpen || !currentStep) {
      targetElementRef.current = null
      return
    }

    if (!currentStep.targetId) {
      targetElementRef.current = null
      return
    }

    const el = document.getElementById(currentStep.targetId)
    if (!el) {
      nextStep()
      return
    }

    targetElementRef.current = el

    // Check if target needs scrolling into view
    const initialRect = el.getBoundingClientRect()
    const isFullyVisible =
      initialRect.top >= 20 &&
      initialRect.bottom <= window.innerHeight - 20 &&
      initialRect.left >= 16 &&
      initialRect.right <= window.innerWidth - 16

    if (!isFullyVisible && hasScrolledForStepRef.current !== currentStepIndex) {
      hasScrolledForStepRef.current = currentStepIndex
      setIsScrolling(true)

      el.scrollIntoView({ block: 'center', behavior: 'smooth' })

      let done = false
      let scrollTimer: NodeJS.Timeout | null = null

      const onScrollFinish = () => {
        if (done) return
        done = true
        if (scrollTimer) clearTimeout(scrollTimer)
        window.removeEventListener('scrollend', onScrollFinish)
        setIsScrolling(false)
        measure()
      }

      if ('onscrollend' in window) {
        window.addEventListener('scrollend', onScrollFinish, { once: true })
        scrollTimer = setTimeout(onScrollFinish, 400)
      } else {
        scrollTimer = setTimeout(onScrollFinish, 400)
      }
    } else {
      measure()
    }

    let rafId: number | null = null
    const scheduleMeasure = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        measure()
      })
    }

    const handleResize = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      })
      scheduleMeasure()
    }

    window.addEventListener('scroll', scheduleMeasure, { passive: true })
    window.addEventListener('resize', handleResize, { passive: true })

    const resizeObserver = new ResizeObserver(() => {
      scheduleMeasure()
    })
    resizeObserver.observe(el)

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', scheduleMeasure)
      window.removeEventListener('resize', handleResize)
      resizeObserver.disconnect()
    }
  }, [isOpen, currentStepIndex, currentStep, measure, nextStep])

  if (!mounted || !isOpen || !currentStep) return null

  const pad = currentStep.pointerRadius === 999 ? 6 : 8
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

  const cardW = Math.min(340, viewportSize.width - 32)
  const cardPos = computeCardPosition(
    targetBox,
    currentStep.side,
    cardW,
    cardHeight,
    viewportSize.width,
    viewportSize.height
  )

  const hasSpotlight = Boolean(targetBox && currentStep.targetId)

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] pointer-events-none select-none"
      aria-hidden="false"
    >
      {/* 4 Spotlight Dim Rectangles */}
      {hasSpotlight && targetBox && (
        <>
          <div
            className="fixed top-0 left-0 right-0 h-[1px] origin-top bg-slate-950/60 dark:bg-black/75 pointer-events-auto transition-transform duration-250 ease-out will-change-transform"
            style={{
              transform: `scaleY(${Math.max(0, targetBox.top)})`,
            }}
          />
          <div
            className="fixed top-0 left-0 right-0 h-[1px] origin-top bg-slate-950/60 dark:bg-black/75 pointer-events-auto transition-transform duration-250 ease-out will-change-transform"
            style={{
              transform: `translateY(${targetBox.bottom}px) scaleY(${Math.max(
                0,
                viewportSize.height - targetBox.bottom
              )})`,
            }}
          />
          <div
            className="fixed top-0 left-0 w-[1px] h-[1px] origin-top-left bg-slate-950/60 dark:bg-black/75 pointer-events-auto transition-transform duration-250 ease-out will-change-transform"
            style={{
              transform: `translateY(${targetBox.top}px) scaleX(${Math.max(
                0,
                targetBox.left
              )}) scaleY(${Math.max(0, targetBox.bottom - targetBox.top)})`,
            }}
          />
          <div
            className="fixed top-0 left-0 w-[1px] h-[1px] origin-top-left bg-slate-950/60 dark:bg-black/75 pointer-events-auto transition-transform duration-250 ease-out will-change-transform"
            style={{
              transform: `translate(${targetBox.right}px, ${
                targetBox.top
              }px) scaleX(${Math.max(
                0,
                viewportSize.width - targetBox.right
              )}) scaleY(${Math.max(0, targetBox.bottom - targetBox.top)})`,
            }}
          />
          <div
            className="fixed top-0 left-0 pointer-events-none transition-transform duration-250 ease-out will-change-transform border-[1.5px] border-white/60 dark:border-white/40 shadow-[0_0_16px_rgba(255,255,255,0.2)]"
            style={{
              transform: `translate(${targetBox.left}px, ${targetBox.top}px)`,
              width: `${targetBox.width}px`,
              height: `${targetBox.height}px`,
              borderRadius:
                currentStep.pointerRadius === 999
                  ? '9999px'
                  : `${currentStep.pointerRadius || 18}px`,
            }}
          />
        </>
      )}

      {/* For Step 9 without spotlight: Soft backdrop */}
      {!hasSpotlight && (
        <div
          onClick={closeTour}
          className="fixed inset-0 bg-slate-950/60 dark:bg-black/75 pointer-events-auto transition-opacity duration-300"
        />
      )}

      {/* Tour Card Dialog */}
      <div
        ref={cardCallbackRef}
        role="dialog"
        aria-modal="true"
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
          transform: `translate(${cardPos.left}px, ${cardPos.top}px)`,
          top: 0,
          left: 0,
        }}
      >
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

        <h3
          id="tour-dialog-title"
          className="text-base font-bold text-slate-900 dark:text-white tracking-tight leading-snug mb-1.5"
        >
          {currentStep.title}
        </h3>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
          {currentStep.content}
        </p>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/5 dark:border-white/10">
          <div>
            {currentStepIndex > 0 ? (
              <button
                type="button"
                onClick={prevStep}
                className="min-h-[40px] px-3.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 transition-all inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="size-4" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={closeTour}
                className="min-h-[40px] px-3 text-sm font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
              >
                Skip
              </button>
            )}
          </div>

          <button
            ref={nextButtonRef}
            type="button"
            onClick={nextStep}
            className="min-h-[40px] px-5 rounded-xl text-sm font-semibold shadow-sm transition-all duration-150 transform-gpu active:scale-95 inline-flex items-center gap-1.5 cursor-pointer"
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
