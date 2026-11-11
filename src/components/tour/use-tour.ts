'use client'

import { useState, useEffect, useCallback, useRef, startTransition } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  CONTINUOUS_TOUR_STEPS,
  TOUR_STORAGE_KEY,
  getTourRunState,
  setTourRunState,
  isTourCompletedOrSkipped,
  isExistingUser,
  isReturningPopupShown,
  setReturningPopupShown,
} from './tours'

const ALL_TOUR_ROUTES = ['/today', '/revise', '/focus', '/syllabus', '/classes', '/settings']

export function useContinuousTour() {
  const router = useRouter()
  const pathname = usePathname()

  const [isOpen, setIsOpen] = useState(false)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [showReturningPrompt, setShowReturningPrompt] = useState(false)
  const [authLoaded, setAuthLoaded] = useState(false)
  const [currentUser, setCurrentUser] = useState<{
    id: string
    created_at?: string
    last_sign_in_at?: string | null
  } | null>(null)

  const activeStep = CONTINUOUS_TOUR_STEPS[currentStepIndex] || null
  const totalSteps = CONTINUOUS_TOUR_STEPS.length
  const isFirstStep = currentStepIndex === 0
  const isLastStep = currentStepIndex === totalSteps - 1

  // Navigation and lifecycle refs to guarantee single source of truth and cancel stale transitions
  const isMountedRef = useRef(true)
  const navTokenRef = useRef(0)
  const isNavigatingRef = useRef(false)
  const pendingTargetStepRef = useRef<number | null>(null)
  const stepIndexRef = useRef(0)
  const observerRef = useRef<MutationObserver | null>(null)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Track mount status
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  // Keep stepIndexRef synced with currentStepIndex
  useEffect(() => {
    stepIndexRef.current = currentStepIndex
  }, [currentStepIndex])

  // Safety timeout: never leave isTransitioning stuck on "Loading…" for longer than 3 seconds
  useEffect(() => {
    if (!isTransitioning) return
    const timer = setTimeout(() => {
      if (isMountedRef.current && isTransitioning) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[Tour] Transition timed out after 3000ms, re-enabling button.')
        }
        setIsTransitioning(false)
      }
    }, 3000)
    return () => clearTimeout(timer)
  }, [isTransitioning])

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

  // Fetch current user details to distinguish new vs returning accounts
  useEffect(() => {
    if (typeof window === 'undefined') return
    const supabase = createClient()
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (isMountedRef.current) {
          if (user) {
            setCurrentUser(user)
          }
          setAuthLoaded(true)
        }
      })
      .catch(() => {
        if (isMountedRef.current) {
          setAuthLoaded(true)
        }
      })
  }, [])

  // Prefetch all tour routes on mount and when tour is active or running
  const prefetchAllRoutes = useCallback(() => {
    ALL_TOUR_ROUTES.forEach((route) => {
      try {
        router.prefetch(route)
      } catch {
        // Ignore prefetch errors in unsupported environments
      }
    })
  }, [router])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const state = getTourRunState(currentUser?.id)
    if (isOpen || state?.status === 'running') {
      prefetchAllRoutes()
    }
  }, [isOpen, prefetchAllRoutes, currentUser])

  // Close tour and mark as dismissed (e.g. on Esc or Close button)
  const closeTour = useCallback(() => {
    cleanupObserver()
    navTokenRef.current++
    isNavigatingRef.current = false
    pendingTargetStepRef.current = null
    setIsOpen(false)
    setTargetElement(null)
    setIsTransitioning(false)
    setTourRunState({ status: 'dismissed', step: stepIndexRef.current }, currentUser?.id)
  }, [cleanupObserver, currentUser])

  // Single internal updater: ensures step index and target element update synchronously in one place
  const applyStep = useCallback(
    (targetIdx: number, el: HTMLElement, token: number) => {
      if (token !== navTokenRef.current || !isMountedRef.current) return
      cleanupObserver()
      stepIndexRef.current = targetIdx
      pendingTargetStepRef.current = null
      setCurrentStepIndex(targetIdx)
      setTargetElement(el)
      setIsOpen(true)
      setIsTransitioning(false)
      isNavigatingRef.current = false
      setTourRunState({ status: 'running', step: targetIdx }, currentUser?.id)

      // Proactively prefetch adjacent routes for instant transitions
      if (targetIdx < CONTINUOUS_TOUR_STEPS.length - 1) {
        const nextRoute = CONTINUOUS_TOUR_STEPS[targetIdx + 1].route
        try {
          router.prefetch(nextRoute)
        } catch {}
      }
      if (targetIdx > 0) {
        const prevRoute = CONTINUOUS_TOUR_STEPS[targetIdx - 1].route
        try {
          router.prefetch(prevRoute)
        } catch {}
      }
    },
    [cleanupObserver, currentUser, router]
  )

  // Move to next step (or finish if on last step)
  const nextStep = useCallback(() => {
    // If navigation already in progress, drop subsequent rapid clicks
    if (isNavigatingRef.current) return

    const currentIdx = stepIndexRef.current
    if (currentIdx >= totalSteps - 1) {
      // Tour completed
      cleanupObserver()
      navTokenRef.current++
      setTourRunState({ status: 'done', step: totalSteps - 1 }, currentUser?.id)
      setIsOpen(false)
      setTargetElement(null)
      setIsTransitioning(false)
      isNavigatingRef.current = false
      pendingTargetStepRef.current = null
      return
    }

    const nextIdx = currentIdx + 1
    const nextStepObj = CONTINUOUS_TOUR_STEPS[nextIdx]
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : pathname
    const isMatchingRoute =
      nextStepObj.route === currentPath ||
      (nextStepObj.route === '/today' && currentPath === '/') ||
      (nextStepObj.route === '/' && currentPath === '/today')

    cleanupObserver()
    const token = ++navTokenRef.current
    isNavigatingRef.current = true
    setIsTransitioning(true)

    if (!isMatchingRoute) {
      // Cross-route transition: keep current popup in place with "Loading…" on Next button!
      // Do NOT advance currentStepIndex or setTargetElement(null).
      pendingTargetStepRef.current = nextIdx
      startTransition(() => {
        router.push(nextStepObj.route)
      })
    } else {
      // Same-route transition: locate the target
      pendingTargetStepRef.current = null
      const existingEl = document.getElementById(nextStepObj.targetId)
      if (existingEl) {
        applyStep(nextIdx, existingEl, token)
      } else {
        // Target not yet in DOM, observe
        const observer = new MutationObserver(() => {
          const el = document.getElementById(nextStepObj.targetId)
          if (el) {
            applyStep(nextIdx, el, token)
          }
        })
        observer.observe(document.body, { childList: true, subtree: true })
        observerRef.current = observer

        timeoutRef.current = setTimeout(() => {
          if (token !== navTokenRef.current || !isMountedRef.current) return
          cleanupObserver()
          const el = document.getElementById(nextStepObj.targetId)
          if (el) {
            applyStep(nextIdx, el, token)
          } else {
            if (process.env.NODE_ENV !== 'production') {
              console.warn(
                `[Tour] Step "${nextStepObj.id}" target "#${nextStepObj.targetId}" not found after 2000ms. Skipping step.`
              )
            }
            isNavigatingRef.current = false
            setIsTransitioning(false)
            // Skip to next step
            stepIndexRef.current = nextIdx
            setCurrentStepIndex(nextIdx)
            setTourRunState({ status: 'running', step: nextIdx }, currentUser?.id)
          }
        }, 2000)
      }
    }
  }, [totalSteps, pathname, cleanupObserver, router, applyStep, currentUser])

  // Move to previous step
  const prevStep = useCallback(() => {
    if (isNavigatingRef.current) return
    const currentIdx = stepIndexRef.current
    if (currentIdx <= 0) return

    const prevIdx = currentIdx - 1
    const prevStepObj = CONTINUOUS_TOUR_STEPS[prevIdx]
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : pathname
    const isMatchingRoute =
      prevStepObj.route === currentPath ||
      (prevStepObj.route === '/today' && currentPath === '/') ||
      (prevStepObj.route === '/' && currentPath === '/today')

    cleanupObserver()
    const token = ++navTokenRef.current
    isNavigatingRef.current = true
    setIsTransitioning(true)

    if (!isMatchingRoute) {
      pendingTargetStepRef.current = prevIdx
      startTransition(() => {
        router.push(prevStepObj.route)
      })
    } else {
      pendingTargetStepRef.current = null
      const existingEl = document.getElementById(prevStepObj.targetId)
      if (existingEl) {
        applyStep(prevIdx, existingEl, token)
      } else {
        const observer = new MutationObserver(() => {
          const el = document.getElementById(prevStepObj.targetId)
          if (el) {
            applyStep(prevIdx, el, token)
          }
        })
        observer.observe(document.body, { childList: true, subtree: true })
        observerRef.current = observer

        timeoutRef.current = setTimeout(() => {
          if (token !== navTokenRef.current || !isMountedRef.current) return
          cleanupObserver()
          const el = document.getElementById(prevStepObj.targetId)
          if (el) {
            applyStep(prevIdx, el, token)
          } else {
            isNavigatingRef.current = false
            setIsTransitioning(false)
          }
        }, 2000)
      }
    }
  }, [pathname, cleanupObserver, router, applyStep])

  // Skip failing step (used by Error Boundary)
  const skipStep = useCallback(() => {
    cleanupObserver()
    navTokenRef.current++
    isNavigatingRef.current = false
    setIsTransitioning(false)
    const currentIdx = stepIndexRef.current
    if (currentIdx < totalSteps - 1) {
      const nextIdx = currentIdx + 1
      stepIndexRef.current = nextIdx
      setCurrentStepIndex(nextIdx)
      setTourRunState({ status: 'running', step: nextIdx }, currentUser?.id)
      const nextObj = CONTINUOUS_TOUR_STEPS[nextIdx]
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : pathname
      if (nextObj.route !== currentPath) {
        startTransition(() => {
          router.push(nextObj.route)
        })
      }
    } else {
      setTourRunState({ status: 'done', step: totalSteps - 1 }, currentUser?.id)
      setIsOpen(false)
      setTargetElement(null)
    }
  }, [cleanupObserver, totalSteps, currentUser, pathname, router])

  // Replay tour from step 0
  const replayTour = useCallback(() => {
    cleanupObserver()
    navTokenRef.current++
    isNavigatingRef.current = false
    pendingTargetStepRef.current = null
    stepIndexRef.current = 0
    setCurrentStepIndex(0)
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify({ status: 'running', step: 0 }))
        if (currentUser?.id) {
          localStorage.removeItem(`revizora_tour_status_${currentUser.id}`)
        }
      } catch {}
    }
    setTourRunState({ status: 'running', step: 0 }, currentUser?.id)
    setShowReturningPrompt(false)
    setIsOpen(true)
    prefetchAllRoutes()

    const currentPath = typeof window !== 'undefined' ? window.location.pathname : pathname
    if (currentPath !== '/today' && currentPath !== '/') {
      setIsTransitioning(true)
      startTransition(() => {
        router.push('/today')
      })
    }
  }, [cleanupObserver, currentUser, prefetchAllRoutes, pathname, router])

  // Prompt action: user accepts "Take a quick tour"
  const acceptTourPrompt = useCallback(() => {
    setShowReturningPrompt(false)
    if (currentUser?.id) {
      setReturningPopupShown(currentUser.id)
      try {
        sessionStorage.setItem(`revizora_tour_prompt_session_${currentUser.id}`, 'true')
      } catch {}
    }
    replayTour()
  }, [currentUser, replayTour])

  // Prompt action: user skips returning tour prompt
  const skipTourPrompt = useCallback(() => {
    setShowReturningPrompt(false)
    if (currentUser?.id) {
      setReturningPopupShown(currentUser.id)
      try {
        sessionStorage.setItem(`revizora_tour_prompt_session_${currentUser.id}`, 'true')
        localStorage.setItem(`revizora_tour_status_${currentUser.id}`, 'skipped')
      } catch {}
    }
    setTourRunState({ status: 'dismissed', step: 0 }, currentUser?.id)
  }, [currentUser])

  // Step resolution and target detection on route change or initial load
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!isMountedRef.current) return

    // Wait until auth state is loaded to avoid misclassifying existing accounts
    if (!authLoaded) return

    const userId = currentUser?.id
    const isTodayPage = pathname === '/today' || pathname === '/'

    // Test override
    if (typeof localStorage !== 'undefined' && localStorage.getItem('revizora_tour_prompt_test') === 'true') {
      requestAnimationFrame(() => {
        if (isMountedRef.current) {
          setShowReturningPrompt(true)
        }
      })
      return
    }

    // 1. Check current stored state
    let state = getTourRunState(userId)

    // If tour is actively in 'running' state (from ongoing tour or Replay click),
    // start or resume the tour immediately without showing returning-user popup or early bailout
    if (state && state.status === 'running') {
      requestAnimationFrame(() => {
        if (isMountedRef.current) {
          setShowReturningPrompt(false)
        }
      })
    } else {
      // Existing user logic: accounts created before TOUR_RELEASE_CUTOFF
      // Show one-time popup on /today on first login after release, whether or not completed previously.
      if (currentUser && isExistingUser(currentUser)) {
        const alreadyShown = isReturningPopupShown(userId)
        if (!alreadyShown) {
          const sessionShown = userId
            ? Boolean(sessionStorage.getItem(`revizora_tour_prompt_session_${userId}`))
            : false

          if (!sessionShown && isTodayPage) {
            try {
              if (userId) {
                sessionStorage.setItem(`revizora_tour_prompt_session_${userId}`, 'true')
              }
            } catch {}
            requestAnimationFrame(() => {
              if (isMountedRef.current) {
                setShowReturningPrompt(true)
              }
            })
            return
          }

          // If not on /today, or already shown in session without action, do not auto-start tour
          if (!isOpen) {
            return
          }
        }
      }

      // If tour is already marked as completed or skipped for this user, remain dormant
      const alreadyCompletedOrSkipped = isTourCompletedOrSkipped(userId)
      if (alreadyCompletedOrSkipped) {
        return
      }

      // New users (accounts created after release cutoff): auto-start on /today with no popup
      if (!state && isTodayPage && currentUser && !isExistingUser(currentUser)) {
        state = { status: 'running', step: 0 }
        setTourRunState(state, userId)
      }
    }

    // 2. If tour is not in 'running' state, remain dormant
    if (!state || state.status !== 'running') {
      cleanupObserver()
      requestAnimationFrame(() => {
        if (!isMountedRef.current) return
        setIsOpen(false)
        setTargetElement(null)
        setIsTransitioning(false)
        isNavigatingRef.current = false
      })
      return
    }

    // 3. Determine the target step index
    // If pendingTargetStepRef has a value (cross-page move initiated), resolve that!
    const targetIdx = pendingTargetStepRef.current ?? state.step
    const stepObj = CONTINUOUS_TOUR_STEPS[targetIdx]
    if (!stepObj) {
      cleanupObserver()
      requestAnimationFrame(() => {
        if (!isMountedRef.current) return
        setIsOpen(false)
        isNavigatingRef.current = false
      })
      return
    }

    // 4. Verify route match
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : pathname
    const isMatchingRoute =
      stepObj.route === currentPath ||
      (stepObj.route === '/today' && currentPath === '/') ||
      (stepObj.route === '/' && currentPath === '/today')

    if (!isMatchingRoute) {
      // Still on intermediate route, start navigation
      startTransition(() => {
        router.push(stepObj.route)
      })
      return
    }

    // 5. Route matches! Detect target element
    const token = navTokenRef.current

    const checkAndApply = (): boolean => {
      const el = document.getElementById(stepObj.targetId)
      if (!el || !el.isConnected) return false

      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return false

      // For step 4 (revise-queues), wait only for #tour-revise-queues to exist
      // and contain at least one visible child, or a skeleton with that id
      if (stepObj.id === 'revise-queues') {
        const hasVisibleChild =
          el.children.length > 0
            ? Array.from(el.children).some((child) => {
                const childRect = (child as HTMLElement).getBoundingClientRect?.()
                return childRect ? childRect.width > 0 && childRect.height > 0 : false
              })
            : rect.width > 0 && rect.height > 0
        if (!hasVisibleChild) {
          return false
        }
      }

      applyStep(targetIdx, el, token)
      return true
    }

    // Immediate check
    if (checkAndApply()) {
      return
    }

    // Target not yet rendered: observe DOM mutations
    cleanupObserver()
    const observer = new MutationObserver(() => {
      if (checkAndApply()) {
        cleanupObserver()
      }
    })

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })
    observerRef.current = observer

    // Safety timeout: 8000ms on initial step (allowing page/auth to warm up), 3000ms on subsequent steps
    const waitTimeout = targetIdx === 0 ? 8000 : 3000
    timeoutRef.current = setTimeout(() => {
      if (token !== navTokenRef.current || !isMountedRef.current) return
      cleanupObserver()
      const el = document.getElementById(stepObj.targetId)
      if (el && el.isConnected) {
        if (process.env.NODE_ENV !== 'production' && stepObj.id === 'revise-queues') {
          console.warn(
            `[Tour] Step "${stepObj.id}" target "#${stepObj.targetId}" fallback applied after 3000ms.`
          )
        }
        applyStep(targetIdx, el, token)
        return
      }

      if (targetIdx > 0) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn(
            `[Tour] Step "${stepObj.id}" target "#${stepObj.targetId}" not found in DOM after 3000ms, advancing tour.`
          )
        }
        pendingTargetStepRef.current = null
        isNavigatingRef.current = false
        setIsTransitioning(false)
        nextStep()
      } else {
        // Step 0: if target not found after cap, close quietly
        pendingTargetStepRef.current = null
        isNavigatingRef.current = false
        setIsTransitioning(false)
        setIsOpen(false)
        setTargetElement(null)
      }
    }, waitTimeout)

    return () => {
      cleanupObserver()
    }
  }, [pathname, currentUser, authLoaded, isOpen, cleanupObserver, nextStep, router, applyStep])

  return {
    isOpen,
    isTransitioning,
    showReturningPrompt,
    acceptTourPrompt,
    skipTourPrompt,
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
    skipStep,
  }
}
