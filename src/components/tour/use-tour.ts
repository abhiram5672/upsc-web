'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import {
  type CorePageKey,
  type TourStep,
  TOURS_CONFIG,
  getTourStorageKey,
} from './tours'

export { type CorePageKey, type TourStep, TOURS_CONFIG, getTourStorageKey }

export function isTourCompleted(page: CorePageKey): boolean {
  try {
    if (typeof window === 'undefined' && typeof localStorage === 'undefined') return false
    return localStorage.getItem(getTourStorageKey(page)) === '1'
  } catch {
    return false
  }
}

export function markTourCompleted(page: CorePageKey): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(getTourStorageKey(page), '1')
    }
  } catch {
    // Ignore restricted environments
  }
}

export function resetTourCompletion(page: CorePageKey): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(getTourStorageKey(page))
    }
  } catch {
    // Ignore restricted environments
  }
}

// Backwards compatibility for legacy imports
export const TOUR_STORAGE_KEY = getTourStorageKey('today')

export function findValidStepIndex(
  fromIndex: number,
  direction: 1 | -1,
  steps: TourStep[]
): number {
  if (typeof document === 'undefined') {
    return fromIndex >= 0 && fromIndex < steps.length ? fromIndex : -1
  }
  let idx = fromIndex
  while (idx >= 0 && idx < steps.length) {
    const step = steps[idx]
    if (!step.targetId) {
      return idx
    }
    const el = document.getElementById(step.targetId)
    if (el) {
      return idx
    }
    idx += direction
  }
  return -1
}

export interface UseTourOptions {
  page: CorePageKey
  autoStart?: boolean
}

export function useTour({ page, autoStart = true }: UseTourOptions) {
  const steps = useMemo(() => TOURS_CONFIG[page] || [], [page])
  const [isOpen, setIsOpen] = useState(false)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const hasStartedRef = useRef(false)

  const startTour = useCallback(
    (initialStep = 0) => {
      const validIndex = findValidStepIndex(initialStep, 1, steps)
      if (validIndex !== -1) {
        setCurrentStepIndex(validIndex)
        setIsOpen(true)
      }
    },
    [steps]
  )

  const closeTour = useCallback(() => {
    setIsOpen(false)
    markTourCompleted(page)

    // Clean up ?tour=1 query parameter if present
    if (typeof window !== 'undefined' && window.location.search.includes('tour=1')) {
      try {
        const url = new URL(window.location.href)
        url.searchParams.delete('tour')
        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : '') + url.hash)
      } catch {
        // Ignore URL mutation restrictions
      }
    }
  }, [page])

  const nextStep = useCallback(() => {
    const nextIdx = findValidStepIndex(currentStepIndex + 1, 1, steps)
    if (nextIdx !== -1) {
      setCurrentStepIndex(nextIdx)
    } else {
      closeTour()
    }
  }, [currentStepIndex, steps, closeTour])

  const prevStep = useCallback(() => {
    const prevIdx = findValidStepIndex(currentStepIndex - 1, -1, steps)
    if (prevIdx !== -1) {
      setCurrentStepIndex(prevIdx)
    }
  }, [currentStepIndex, steps])

  // Auto-start logic with 5-second RAF polling
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!autoStart) return
    if (hasStartedRef.current) return

    const searchParams = new URLSearchParams(window.location.search)
    const isForcedByQuery = searchParams.get('tour') === '1'
    const alreadyDone = isTourCompleted(page)

    if (alreadyDone && !isForcedByQuery) {
      return
    }

    let rafId: number
    const startTime = performance.now()

    const poll = (now: number) => {
      if (hasStartedRef.current) return

      const firstValid = findValidStepIndex(0, 1, steps)
      if (firstValid !== -1) {
        hasStartedRef.current = true
        startTour(firstValid)
        return
      }

      // Poll up to 5 seconds
      if (now - startTime < 5000) {
        rafId = requestAnimationFrame(poll)
      }
    }

    rafId = requestAnimationFrame(poll)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [autoStart, page, steps, startTour])

  const currentStep = isOpen && steps[currentStepIndex] ? steps[currentStepIndex] : null
  const isFirstStep = currentStepIndex === 0
  const isLastStep =
    findValidStepIndex(currentStepIndex + 1, 1, steps) === -1

  return {
    isOpen,
    currentStepIndex,
    currentStep,
    totalSteps: steps.length,
    isFirstStep,
    isLastStep,
    startTour,
    closeTour,
    nextStep,
    prevStep,
  }
}
