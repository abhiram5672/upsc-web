'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

export const TOUR_STORAGE_KEY = 'revizora_tour_today_v2'

export interface TourStep {
  id: string
  title: string
  content: string
  targetId?: string
  side?: 'top' | 'bottom' | 'left' | 'right'
  pointerRadius?: number
  optional?: boolean
}

export const TODAY_TOUR_STEPS: TourStep[] = [
  {
    id: 'banner',
    title: 'Welcome to Revizora',
    content:
      'This is your daily command centre. The date always follows Indian time (Asia/Kolkata), so your day resets at midnight IST.',
    targetId: 'tour-banner',
    side: 'bottom',
  },
  {
    id: 'targets',
    title: 'Your study targets',
    content:
      'The rings compare the hours you have logged for Current Affairs, Answer Writing and Revision with what you planned for today.',
    targetId: 'tour-targets',
    side: 'bottom',
  },
  {
    id: 'allocation',
    title: 'Adjust your plan',
    content:
      'Your targets depend on how many class hours you attend. Tap Time allocation to change the study hours for each class tier.',
    targetId: 'tour-allocation',
    side: 'bottom',
  },
  {
    id: 'summary',
    title: 'Jump to your work',
    content:
      "Tap a card to go straight to Revise (what's due for review), Classes (your timetable) or Focus (the study timer).",
    targetId: 'tour-summary',
    side: 'top',
  },
  {
    id: 'classes',
    title: "Today's classes",
    content:
      "Set each class to Attended, Missed, Watch again or Cancelled. Attended classes count towards today's hours, and the venue shows where to go.",
    targetId: 'tour-classes',
    side: 'top',
  },
  {
    id: 'todos',
    title: "Today's to-dos",
    content:
      'Your list combines your own tasks, syllabus revisions due today and exam topics. Tick an item when it\'s done.',
    targetId: 'tour-todos',
    side: 'top',
  },
  {
    id: 'todo-button',
    title: 'Add to your list',
    content:
      "Use this button to add several syllabus subtopics or exam topics at once. Items already on today's list are skipped, so you won't get duplicates.",
    targetId: 'tour-todo-button',
    side: 'left',
    pointerRadius: 999,
  },
  {
    id: 'coffee',
    title: 'Support Revizora',
    content:
      'If Revizora helps your preparation, you can support its development here.',
    targetId: 'tour-coffee',
    side: 'right',
    optional: true,
  },
  {
    id: 'all-set',
    title: "You're all set",
    content:
      'Start with your first class or your first to-do. You can replay this tour any time from Settings.',
    // no targetId -> centred card with no spotlight
  },
]

export function isTourCompleted(): boolean {
  try {
    if (typeof window === 'undefined') return true
    return localStorage.getItem(TOUR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function markTourCompleted(): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(TOUR_STORAGE_KEY, '1')
    }
  } catch {
    // Ignore in restricted environments
  }
}

export function resetTourCompletion(): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TOUR_STORAGE_KEY)
    }
  } catch {
    // Ignore in restricted environments
  }
}

function findValidStepIndex(
  fromIndex: number,
  direction: 1 | -1,
  steps: TourStep[]
): number {
  let idx = fromIndex
  while (idx >= 0 && idx < steps.length) {
    const step = steps[idx]
    if (!step.targetId) {
      // Step without target (like the final centered step) is always valid
      return idx
    }
    const el = document.getElementById(step.targetId)
    if (el) {
      return idx
    }
    // If target is missing, skip in given direction
    idx += direction
  }
  return -1
}

export function useTour(autoStart: boolean = false) {
  const [isOpen, setIsOpen] = useState(false)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const hasStartedRef = useRef(false)

  // Start the tour at step 0 (or first valid step)
  const startTour = useCallback(() => {
    const firstValid = findValidStepIndex(0, 1, TODAY_TOUR_STEPS)
    if (firstValid !== -1) {
      setCurrentStepIndex(firstValid)
      setIsOpen(true)
    }
  }, [])

  // Close the tour and persist completion flag
  const closeTour = useCallback(() => {
    setIsOpen(false)
    markTourCompleted()
  }, [])

  // Go to next valid step or close if done
  const nextStep = useCallback(() => {
    setCurrentStepIndex((prev) => {
      const nextIdx = findValidStepIndex(prev + 1, 1, TODAY_TOUR_STEPS)
      if (nextIdx === -1) {
        setIsOpen(false)
        markTourCompleted()
        return prev
      }
      return nextIdx
    })
  }, [])

  // Go to previous valid step
  const prevStep = useCallback(() => {
    setCurrentStepIndex((prev) => {
      const prevIdx = findValidStepIndex(prev - 1, -1, TODAY_TOUR_STEPS)
      if (prevIdx === -1) return prev
      return prevIdx
    })
  }, [])

  // Replay tour (clears localStorage flag and starts from step 1)
  const replayTour = useCallback(() => {
    resetTourCompletion()
    startTour()
  }, [startTour])

  // Automatic start on mount when autoStart is enabled
  useEffect(() => {
    if (!autoStart) return
    if (hasStartedRef.current) return

    // Check if explicit replay query parameter is present (e.g., /today?tour=1)
    let isExplicitReplay = false
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search)
        if (urlParams.get('tour') === '1') {
          isExplicitReplay = true
          urlParams.delete('tour')
          const cleanUrl =
            window.location.pathname +
            (urlParams.toString() ? `?${urlParams.toString()}` : '') +
            window.location.hash
          window.history.replaceState({}, '', cleanUrl)
          resetTourCompletion()
        }
      }
    } catch {
      // Ignore URL parsing errors
    }

    if (!isExplicitReplay && isTourCompleted()) {
      return
    }

    let rafId: number | null = null
    const startTime = Date.now()
    const MAX_WAIT_MS = 5000

    // Poll using requestAnimationFrame until required elements exist
    const checkRequiredTargets = () => {
      if (hasStartedRef.current) return

      // Primary core targets that indicate page data has loaded
      const hasBanner = Boolean(document.getElementById('tour-banner'))
      const hasTargets = Boolean(document.getElementById('tour-targets'))

      if (hasBanner && hasTargets) {
        hasStartedRef.current = true
        startTour()
        return
      }

      if (Date.now() - startTime < MAX_WAIT_MS) {
        rafId = requestAnimationFrame(checkRequiredTargets)
      }
    }

    rafId = requestAnimationFrame(checkRequiredTargets)

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
      }
    }
  }, [autoStart, startTour])

  const currentStep = TODAY_TOUR_STEPS[currentStepIndex] || null
  const totalSteps = TODAY_TOUR_STEPS.length
  const isLastStep = currentStepIndex === TODAY_TOUR_STEPS.length - 1

  return {
    isOpen,
    currentStepIndex,
    currentStep,
    totalSteps,
    isLastStep,
    startTour,
    closeTour,
    nextStep,
    prevStep,
    replayTour,
  }
}
