'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import {
  CONTINUOUS_TOUR_STEPS,
  getTourRunState,
  setTourRunState,
} from './tours'

export function useContinuousTour() {
  const router = useRouter()
  const pathname = usePathname()

  const [isOpen, setIsOpen] = useState(false)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null)

  const activeStep = CONTINUOUS_TOUR_STEPS[currentStepIndex] || null
  const totalSteps = CONTINUOUS_TOUR_STEPS.length
  const isFirstStep = currentStepIndex === 0
  const isLastStep = currentStepIndex === totalSteps - 1

  // Keep a ref to the current observer and timeout to avoid duplicate observers
  const observerRef = useRef<MutationObserver | null>(null)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isHandlingNavRef = useRef(false)

  // Cleanup helper for observer and timeout
  const cleanupObserver = useCallback(() => {
    if (observerRef.current) {
      observerRef.current.disconnect()
      observerRef.current = null
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  // Close tour and mark as dismissed (e.g. on Esc)
  const closeTour = useCallback(() => {
    cleanupObserver()
    setIsOpen(false)
    setTargetElement(null)
    setTourRunState({ status: 'dismissed', step: currentStepIndex })
  }, [cleanupObserver, currentStepIndex])

  // Move to next step (or finish if on last step)
  const nextStep = useCallback(() => {
    cleanupObserver()
    if (currentStepIndex < totalSteps - 1) {
      const nextIdx = currentStepIndex + 1
      const nextStepObj = CONTINUOUS_TOUR_STEPS[nextIdx]
      setTourRunState({ status: 'running', step: nextIdx })
      setCurrentStepIndex(nextIdx)
      setTargetElement(null)
      setIsOpen(false)

      const currentPath = typeof window !== 'undefined' ? window.location.pathname : pathname
      if (nextStepObj.route !== currentPath) {
        isHandlingNavRef.current = true
        router.push(nextStepObj.route)
      }
    } else {
      // Tour completed
      setTourRunState({ status: 'done', step: totalSteps - 1 })
      setIsOpen(false)
      setTargetElement(null)
    }
  }, [cleanupObserver, currentStepIndex, pathname, router, totalSteps])

  // Move to previous step
  const prevStep = useCallback(() => {
    cleanupObserver()
    if (currentStepIndex > 0) {
      const prevIdx = currentStepIndex - 1
      const prevStepObj = CONTINUOUS_TOUR_STEPS[prevIdx]
      setTourRunState({ status: 'running', step: prevIdx })
      setCurrentStepIndex(prevIdx)
      setTargetElement(null)
      setIsOpen(false)

      const currentPath = typeof window !== 'undefined' ? window.location.pathname : pathname
      if (prevStepObj.route !== currentPath) {
        isHandlingNavRef.current = true
        router.push(prevStepObj.route)
      }
    }
  }, [cleanupObserver, currentStepIndex, pathname, router])

  // Replay tour from step 0
  const replayTour = useCallback(() => {
    cleanupObserver()
    setTourRunState({ status: 'running', step: 0 })
    setCurrentStepIndex(0)
    setTargetElement(null)
    setIsOpen(false)

    const currentPath = typeof window !== 'undefined' ? window.location.pathname : pathname
    if (currentPath !== '/today' && currentPath !== '/') {
      isHandlingNavRef.current = true
      router.push('/today')
    }
  }, [cleanupObserver, pathname, router])

  // Step resolution and target detection on route or step change
  useEffect(() => {
    if (typeof window === 'undefined') return

    // 1. Check current stored state
    let state = getTourRunState()

    const isTodayPage = pathname === '/today' || pathname === '/'
    if (!state && isTodayPage) {
      state = { status: 'running', step: 0 }
      setTourRunState(state)
    }

    // 3. If tour is not in 'running' state, remain dormant (no RAF, no observer)
    if (!state || state.status !== 'running') {
      cleanupObserver()
      requestAnimationFrame(() => {
        setIsOpen((prev) => (prev ? false : prev))
        setTargetElement((prev) => (prev ? null : prev))
      })
      return
    }

    // 4. Synchronize local state with storage
    const targetStepIndex = state.step
    if (targetStepIndex !== currentStepIndex) {
      requestAnimationFrame(() => {
        setCurrentStepIndex(targetStepIndex)
      })
    }

    const stepObj = CONTINUOUS_TOUR_STEPS[targetStepIndex]
    if (!stepObj) {
      cleanupObserver()
      requestAnimationFrame(() => {
        setIsOpen((prev) => (prev ? false : prev))
      })
      return
    }

    // 5. If step belongs to another route, navigate to it
    const isMatchingRoute =
      stepObj.route === pathname ||
      (stepObj.route === '/today' && pathname === '/') ||
      (stepObj.route === '/' && pathname === '/today')

    if (!isMatchingRoute) {
      cleanupObserver()
      requestAnimationFrame(() => {
        setIsOpen((prev) => (prev ? false : prev))
        setTargetElement((prev) => (prev ? null : prev))
      })
      router.push(stepObj.route)
      return
    }

    // 6. We are on the correct route; find the target element
    cleanupObserver()

    const checkTarget = (): boolean => {
      const el = document.getElementById(stepObj.targetId)
      if (el) {
        setTargetElement(el)
        setIsOpen(true)
        return true
      }
      return false
    }

    // Immediate check
    if (checkTarget()) {
      return
    }

    // If not found immediately, use a MutationObserver with a 3-second timeout
    const observer = new MutationObserver(() => {
      if (checkTarget()) {
        cleanupObserver()
      }
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })
    observerRef.current = observer

    // Fallback: 5s on initial step (to allow data to load), 1.5s on subsequent steps
    const waitTimeout = targetStepIndex === 0 ? 5000 : 1500
    timeoutRef.current = setTimeout(() => {
      cleanupObserver()
      const el = document.getElementById(stepObj.targetId)
      if (el) {
        setTargetElement(el)
        setIsOpen(true)
      } else if (targetStepIndex > 0) {
        // Skip missing intermediate step cleanly and log dev-only warning
        if (process.env.NODE_ENV !== 'production') {
          console.warn(
            `[Tour] Step "${stepObj.id}" target "#${stepObj.targetId}" not found in DOM, skipping step.`
          )
        }
        nextStep()
      } else {
        // On initial step, if target still not found after 5s, give up quietly
        setIsOpen(false)
        setTargetElement(null)
      }
    }, waitTimeout)

    return () => {
      cleanupObserver()
    }
  }, [pathname, currentStepIndex, cleanupObserver, nextStep, router])

  return {
    isOpen,
    currentStepIndex,
    currentStep: activeStep,
    totalSteps,
    isFirstStep,
    isLastStep,
    targetElement,
    nextStep,
    prevStep,
    closeTour,
    replayTour,
  }
}
