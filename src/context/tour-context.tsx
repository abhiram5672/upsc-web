'use client'

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react'
import { createClient } from '@/lib/supabase/client'

export const TOUR_STORAGE_KEY = 'upsc_tour_completed'

export interface TourStep {
  id: string
  stepNumber: number
  totalSteps: number
  priorityBadge: string
  title: string
  subtitle: string
  description: string
  highlights: {
    iconName: 'timer' | 'rotate-ccw' | 'barchart' | 'book-open'
    title: string
    detail: string
  }[]
  connectionText: string
  actionLabel?: string
  actionHref?: string
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'dashboard-focus',
    stepNumber: 1,
    totalSteps: 4,
    priorityBadge: 'Operational Priority 1 · Primary Daily Starting Point',
    title: 'Core Dashboard & Daily Focus',
    subtitle: 'Dynamic Study Allocation & Precision Time Tracking',
    description:
      'Your daily command center dynamically calculates your daily target hours across Current Affairs, Answer Writing, and Revision based on classes attended today.',
    highlights: [
      {
        iconName: 'timer',
        title: "Dynamic Today's Allocation",
        detail:
          'Formula-driven hours (CA, AW, Rev) auto-adjust according to attended lectures.',
      },
      {
        iconName: 'timer',
        title: 'Focus Stopwatch & Timer',
        detail:
          'Track live study sessions with distraction-free focus modes and session tags.',
      },
      {
        iconName: 'timer',
        title: 'Class Schedule Synchronization',
        detail:
          'Logs attended vs missed lectures directly syncing with daily study quotas.',
      },
    ],
    connectionText:
      'Every minute logged in Focus feeds directly into your Analytics performance graphs and updates group study leaderboards in real time.',
    actionLabel: 'Explore Focus Mode',
    actionHref: '/focus',
  },
  {
    id: 'revisions-spaced',
    stepNumber: 2,
    totalSteps: 4,
    priorityBadge: 'Operational Priority 2 · Critical for Long-Term Retention',
    title: 'Active Revisions & Spaced Repetition',
    subtitle: 'Ebbinghaus Forgetting Curve Automated Queues',
    description:
      'Never lose what you learn. The automated spaced repetition engine organizes topics into Overdue, Due Today, and Upcoming 7-day buckets.',
    highlights: [
      {
        iconName: 'rotate-ccw',
        title: 'Automated Spaced Intervals',
        detail:
          'Stages follow standard Ebbinghaus intervals (1-day, 7-day, 30-day reviews).',
      },
      {
        iconName: 'rotate-ccw',
        title: 'Prelims Test Series (PTS) Revisions',
        detail:
          'Dedicated review pipelines for mock exams, sectional tests, and ART coverage.',
      },
      {
        iconName: 'rotate-ccw',
        title: 'Firebase Push Notifications',
        detail:
          'Instant web alerts delivered whenever a spaced revision is due or scheduled.',
      },
    ],
    connectionText:
      'Completing a syllabus topic or mock test instantly triggers your first spaced revision reminder, keeping revision queues active.',
    actionLabel: 'View Revision Queues',
    actionHref: '/revise',
  },
  {
    id: 'tests-analytics',
    stepNumber: 3,
    totalSteps: 4,
    priorityBadge: 'Operational Priority 3 · Performance Monitoring & Velocity',
    title: 'Test Management & Analytics',
    subtitle: 'Exam Readiness Velocity & Granular Time Analytics',
    description:
      'Monitor syllabus coverage velocity, sectional test scores, and hourly distribution across all GS papers and your optional subject.',
    highlights: [
      {
        iconName: 'barchart',
        title: 'Prelims Test Tracker',
        detail:
          'Manage sectional tests, mock scores, ART exams, and key weak topics.',
      },
      {
        iconName: 'barchart',
        title: 'Study Distribution Radar',
        detail:
          'Visual breakdown of study hours across GS papers, classes, and revision.',
      },
      {
        iconName: 'barchart',
        title: 'Consistency & Streaks',
        detail:
          'Track your daily study streaks, average focus hours, and milestone progress.',
      },
    ],
    connectionText:
      'Daily time logs and completed exam topics converge into efficiency charts, helping you calibrate your pace before exam day.',
    actionLabel: 'Open Analytics Hub',
    actionHref: '/analytics',
  },
  {
    id: 'syllabus-ncert',
    stepNumber: 4,
    totalSteps: 4,
    priorityBadge: 'Operational Priority 4 · Deep Resource Navigation',
    title: 'Syllabus & NCERT Module Explorer',
    subtitle: 'Exhaustive UPSC Civil Services Micro-Topic Repository',
    description:
      'Explore over 1,000+ preloaded UPSC micro-topics across GS 1 to 4, optional subjects, and foundational NCERT Class 6–12 textbooks.',
    highlights: [
      {
        iconName: 'book-open',
        title: 'Micro-Topic Checklist',
        detail:
          'Pre-mapped GS 1-4 syllabus with subtopic tracking and custom topic additions.',
      },
      {
        iconName: 'book-open',
        title: 'NCERT Textbook Tracker',
        detail:
          'Chapter-level tracking for History, Geography, Polity, Science, and Economics.',
      },
      {
        iconName: 'book-open',
        title: 'One-Click To-Do Topics',
        detail:
          'Pinned syllabus items immediately populate your Dashboard To-Do checklist.',
      },
    ],
    connectionText:
      'Checking off a subtopic here marks the topic as completed, automatically schedules its Day-1 revision, and feeds study progress into Analytics.',
    actionLabel: 'Browse Syllabus',
    actionHref: '/syllabus',
  },
]

interface TourContextValue {
  isOpen: boolean
  currentStep: number
  totalSteps: number
  currentStepData: TourStep
  hasCompletedTour: boolean
  startTour: () => void
  skipTour: () => void
  completeTour: () => void
  replayTour: () => void
  nextStep: () => void
  prevStep: () => void
  goToStep: (step: number) => void
}

const TourContext = createContext<TourContextValue | undefined>(undefined)

export function TourProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [hasCompletedTour, setHasCompletedTour] = useState(true)

  // 1. Initial check for first-time user tour trigger
  const checkTourState = useCallback(async () => {
    if (typeof window === 'undefined') return

    const pathname = window.location.pathname
    // Do not pop up tour while user is on authentication pages
    const isAuthPage =
      pathname.startsWith('/login') ||
      pathname.startsWith('/signup') ||
      pathname.startsWith('/forgot-password') ||
      pathname.startsWith('/reset-password')

    if (isAuthPage) return

    try {
      const triggerFlag = localStorage.getItem('upsc_trigger_tour_on_login') === 'true'
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      // If user is not logged in and no tour flag set, skip
      if (!user && !triggerFlag) return

      let completed = false

      if (triggerFlag) {
        // Brand-new account signup: force show tour
        completed = false
        localStorage.removeItem('upsc_trigger_tour_on_login')
      } else if (user) {
        // Check profiles table in database (has_completed_tour defaults to false for new users)
        const { data: profile } = await supabase
          .from('profiles')
          .select('has_completed_tour')
          .eq('id', user.id)
          .maybeSingle()

        if (profile && profile.has_completed_tour !== null && profile.has_completed_tour !== undefined) {
          completed = Boolean(profile.has_completed_tour)
        } else {
          completed = user.user_metadata?.has_completed_tour === true
        }

        const userSpecificKey = `upsc_tour_completed_${user.id}`
        if (completed) {
          localStorage.setItem(userSpecificKey, 'true')
          localStorage.setItem(TOUR_STORAGE_KEY, 'true')
        } else {
          localStorage.removeItem(userSpecificKey)
          localStorage.removeItem(TOUR_STORAGE_KEY)
        }
      }

      setHasCompletedTour(completed)

      // If not completed, auto-trigger tour with a gentle delay
      if (!completed) {
        setTimeout(() => {
          setCurrentStep(0)
          setIsOpen(true)
        }, 700)
      }
    } catch {
      // Fallback gracefully
    }
  }, [])

  // Run on mount or pathname change
  useEffect(() => {
    checkTourState()
  }, [checkTourState])

  // Also listen for auth state changes (e.g. login/signup)
  useEffect(() => {
    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        checkTourState()
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [checkTourState])

  // 2. Persist completion to localStorage and Supabase
  const persistTourCompletion = useCallback(async (completed: boolean) => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (typeof window !== 'undefined') {
        if (completed) {
          localStorage.setItem(TOUR_STORAGE_KEY, 'true')
          if (user) {
            localStorage.setItem(`upsc_tour_completed_${user.id}`, 'true')
          }
        } else {
          localStorage.removeItem(TOUR_STORAGE_KEY)
          if (user) {
            localStorage.removeItem(`upsc_tour_completed_${user.id}`)
          }
        }
      }

      if (user) {
        // 1. Update user metadata in Supabase Auth
        await supabase.auth.updateUser({
          data: { has_completed_tour: completed },
        })

        // 2. Attempt to update profiles table
        try {
          await supabase
            .from('profiles')
            .update({ has_completed_tour: completed })
            .eq('id', user.id)
        } catch {
          // Gracefully ignore if column does not exist yet in profiles table
        }
      }
    } catch {
      // Ignore network errors on tour persistence
    }
  }, [])

  const startTour = useCallback(() => {
    setCurrentStep(0)
    setIsOpen(true)
  }, [])

  const skipTour = useCallback(() => {
    setIsOpen(false)
    setHasCompletedTour(true)
    persistTourCompletion(true)
  }, [persistTourCompletion])

  const completeTour = useCallback(() => {
    setIsOpen(false)
    setHasCompletedTour(true)
    persistTourCompletion(true)
  }, [persistTourCompletion])

  const replayTour = useCallback(() => {
    setCurrentStep(0)
    setIsOpen(true)
    setHasCompletedTour(false)
    persistTourCompletion(false)
  }, [persistTourCompletion])

  const nextStep = useCallback(() => {
    setCurrentStep((prev) => {
      if (prev >= TOUR_STEPS.length - 1) {
        completeTour()
        return prev
      }
      return prev + 1
    })
  }, [completeTour])

  const prevStep = useCallback(() => {
    setCurrentStep((prev) => Math.max(0, prev - 1))
  }, [])

  const goToStep = useCallback((step: number) => {
    if (step >= 0 && step < TOUR_STEPS.length) {
      setCurrentStep(step)
    }
  }, [])

  // 3. Accessible keyboard navigation (Escape, ArrowRight, ArrowLeft)
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        skipTour()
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
  }, [isOpen, nextStep, prevStep, skipTour])

  const currentStepData = useMemo(() => {
    return TOUR_STEPS[currentStep] || TOUR_STEPS[0]
  }, [currentStep])

  const value = useMemo<TourContextValue>(() => {
    return {
      isOpen,
      currentStep,
      totalSteps: TOUR_STEPS.length,
      currentStepData,
      hasCompletedTour,
      startTour,
      skipTour,
      completeTour,
      replayTour,
      nextStep,
      prevStep,
      goToStep,
    }
  }, [
    isOpen,
    currentStep,
    currentStepData,
    hasCompletedTour,
    startTour,
    skipTour,
    completeTour,
    replayTour,
    nextStep,
    prevStep,
    goToStep,
  ])

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>
}

export function useTour() {
  const context = useContext(TourContext)
  if (!context) {
    throw new Error('useTour must be used within a TourProvider')
  }
  return context
}
