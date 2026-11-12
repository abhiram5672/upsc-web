import { useState, useEffect } from 'react'

export interface TourStep {
  id: string
  route: string
  targetId: string
  side: 'top' | 'bottom' | 'left' | 'right'
  title: string
  text: string
}

export const TOUR_STORAGE_KEY = 'revizora_tour_run'

export interface TourRunState {
  status: 'running' | 'done' | 'dismissed'
  step: number
}

export const CONTINUOUS_TOUR_STEPS: TourStep[] = [
  // Today (/today)
  {
    id: 'today-targets',
    route: '/today',
    targetId: 'tour-targets',
    side: 'bottom',
    title: 'Your study time',
    text: "These rings show the hours you've logged today against your plan. Your plan changes with the class hours you attend.",
  },
  {
    id: 'today-summary',
    route: '/today',
    targetId: 'tour-summary',
    side: 'bottom',
    title: 'Revisions due',
    text: 'Tap this card to see what needs revising today, overdue and in the next 7 days.',
  },
  {
    id: 'today-todos',
    route: '/today',
    targetId: 'tour-todos',
    side: 'top',
    title: "Today's to-dos",
    text: "Your list has your own tasks and the syllabus items due today. Tick each one when it's done.",
  },

  // Revise (/revise)
  {
    id: 'revise-queues',
    route: '/revise',
    targetId: 'tour-revise-queues',
    side: 'bottom',
    title: 'Three queues',
    text: 'Overdue is red and needs attention first. Due Today is what to study now. Next 7 Days is your upcoming horizon.',
  },
  {
    id: 'revise-log',
    route: '/revise',
    targetId: 'tour-revise-log',
    side: 'top',
    title: 'Log a revision',
    text: "Tap Log Revision after you've reviewed a topic. It moves to the next stage automatically. Made a mistake? Use Undo.",
  },
  {
    id: 'revise-gaps',
    route: '/revise',
    targetId: 'tour-revise-gaps',
    side: 'top',
    title: 'Set your gaps',
    text: 'The default gaps are 1, 7 and 30 days. Change them in Settings if your method works better with other intervals.',
  },

  // Focus (/focus)
  {
    id: 'focus-activity',
    route: '/focus',
    targetId: 'tour-focus-activity',
    side: 'bottom',
    title: 'Pick an activity',
    text: 'Choose Current Affairs, Answer Writing or Revision. Custom names from Settings show here too.',
  },
  {
    id: 'focus-timer',
    route: '/focus',
    targetId: 'tour-focus-timer',
    side: 'top',
    title: 'Start and stop',
    text: 'Start the timer when you begin. It keeps running if you leave the page or refresh. Stop it to save the session.',
  },
  {
    id: 'focus-sessions',
    route: '/focus',
    targetId: 'tour-focus-sessions',
    side: 'top',
    title: 'Your sessions',
    text: 'Every saved session appears here. Delete any that were recorded by mistake.',
  },

  // Syllabus (/syllabus)
  {
    id: 'syllabus-papers',
    route: '/syllabus',
    targetId: 'tour-syllabus-papers',
    side: 'bottom',
    title: 'Your papers',
    text: 'Switch between GS 1, GS 2, GS 3, GS 4 and your Optional subject.',
  },
  {
    id: 'syllabus-actions',
    route: '/syllabus',
    targetId: 'tour-syllabus-actions',
    side: 'bottom',
    title: 'Add or upload your syllabus',
    text: 'Use Add topic to type in a topic yourself. Use Upload syllabus to load a CSV or JSON file with many topics at once. Use the first-visit card to load the official UPSC syllabus in one click.',
  },
  {
    id: 'syllabus-subject',
    route: '/syllabus',
    targetId: 'tour-syllabus-subject',
    side: 'bottom',
    title: 'Subjects and topics',
    text: 'Tap a subject to open its topics. Use Expand all or Collapse all to move quickly.',
  },

  // Classes (/classes)
  {
    id: 'classes-add',
    route: '/classes',
    targetId: 'tour-classes-add',
    side: 'bottom',
    title: 'Add or upload classes',
    text: 'Use Add class to enter one class at a time. Use Upload timetable to load your whole timetable as a CSV or JSON file.',
  },
  {
    id: 'classes-upcoming',
    route: '/classes',
    targetId: 'tour-classes-upcoming',
    side: 'top',
    title: 'Upcoming classes',
    text: 'Your next classes, earliest first. Past classes are listed below, newest first.',
  },
  {
    id: 'classes-status',
    route: '/classes',
    targetId: 'tour-classes-status',
    side: 'top',
    title: 'Mark attendance',
    text: 'Set a class to Attended, Missed, Watch again or Cancelled. Attended classes update your study targets on the Today page.',
  },

  // Exams (/pts)
  {
    id: 'exams-list',
    route: '/pts',
    targetId: 'tour-exams-list',
    side: 'bottom',
    title: 'Your exams',
    text: "This is your Exams schedule. Each test shows its date, number, and whether you've completed it.",
  },
  {
    id: 'exams-topics',
    route: '/pts',
    targetId: 'tour-exams-topics',
    side: 'top',
    title: 'Revise after each exam',
    text: "Once an exam topic is completed, it's scheduled for revision on the gaps set in Settings (default 1, 2, 4 and 7 days). Mark it complete from the revision or to-do section to schedule its next revision.",
  },
  {
    id: 'exams-score',
    route: '/pts',
    targetId: 'tour-exams-score',
    side: 'top',
    title: 'Record your score',
    text: "After a test is marked, enter your score and total marks here to track your progress.",
  },

  // Groups (/groups)
  {
    id: 'groups-join',
    route: '/groups',
    targetId: 'tour-groups-join',
    side: 'bottom',
    title: 'Join or create a group',
    text: 'Create a study group, or share your group code so friends can join.',
  },
  {
    id: 'groups-studying',
    route: '/groups',
    targetId: 'tour-groups-studying',
    side: 'top',
    title: "Who's studying now",
    text: 'See which members are studying right now.',
  },
  {
    id: 'groups-leaderboard',
    route: '/groups',
    targetId: 'tour-groups-leaderboard',
    side: 'top',
    title: 'Leaderboard',
    text: 'Compare study hours with your group for today, this week or this month.',
  },

  // Settings (/settings)
  {
    id: 'settings-rules',
    route: '/settings',
    targetId: 'tour-settings-rules',
    side: 'bottom',
    title: 'Time allocation',
    text: 'Set how many hours you plan to study on your own for each class-hour tier. These feed your Today targets.',
  },
  {
    id: 'settings-gaps',
    route: '/settings',
    targetId: 'tour-settings-gaps',
    side: 'bottom',
    title: 'Revision gaps',
    text: 'Enter the days between reviews, for example 1, 7, 30 for syllabus topics and 1, 2, 4, 7 for mock tests.',
  },
  {
    id: 'settings-labels',
    route: '/settings',
    targetId: 'tour-settings-labels',
    side: 'bottom',
    title: 'Your labels',
    text: 'Rename CA, AW and Rev to match your own study routine. Your labels appear across the app.',
  },
]

export function getTourRunState(userId?: string): TourRunState | null {
  try {
    if (typeof localStorage === 'undefined') return null

    // Check account-specific status first
    if (userId) {
      const accountStatus = localStorage.getItem(`revizora_tour_status_${userId}`)
      if (accountStatus === 'completed') {
        return { status: 'done', step: CONTINUOUS_TOUR_STEPS.length - 1 }
      }
      if (accountStatus === 'skipped') {
        return { status: 'dismissed', step: 0 }
      }
    }

    const raw = localStorage.getItem(TOUR_STORAGE_KEY)
    if (!raw) return null
    if (raw === 'completed') return { status: 'done', step: CONTINUOUS_TOUR_STEPS.length - 1 }
    if (raw === 'skipped') return { status: 'dismissed', step: 0 }

    const parsed = JSON.parse(raw) as TourRunState
    if (
      parsed &&
      (parsed.status === 'running' ||
        parsed.status === 'done' ||
        parsed.status === 'dismissed') &&
      typeof parsed.step === 'number'
    ) {
      return parsed
    }
  } catch {
    // Restricted or invalid storage
  }
  return null
}

export function isTourCompletedOrSkipped(userId?: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false
    if (userId) {
      const accountStatus = localStorage.getItem(`revizora_tour_status_${userId}`)
      if (accountStatus === 'completed' || accountStatus === 'skipped') {
        return true
      }
    }
    const raw = localStorage.getItem(TOUR_STORAGE_KEY)
    if (raw === 'completed' || raw === 'skipped') return true
    if (raw) {
      const parsed = JSON.parse(raw) as TourRunState
      if (parsed?.status === 'done' || parsed?.status === 'dismissed') return true
    }
  } catch {
    // Restricted environment
  }
  return false
}

export function isTourRunning(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('tour') === '1' || params.get('tour') === 'true') return true

    const raw = localStorage.getItem(TOUR_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as TourRunState
      if (parsed?.status === 'running') return true
    }
  } catch {
    // Restricted environment
  }
  return false
}

export function useIsTourRunning(): boolean {
  const [running, setRunning] = useState(false)
  useEffect(() => {
    const check = () => setRunning(isTourRunning())
    check()
    window.addEventListener('storage', check)
    window.addEventListener('revizora_tour_change', check)
    return () => {
      window.removeEventListener('storage', check)
      window.removeEventListener('revizora_tour_change', check)
    }
  }, [])
  return running
}

export function setTourRunState(state: TourRunState, userId?: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(state))
      if (userId) {
        if (state.status === 'running') {
          localStorage.removeItem(`revizora_tour_status_${userId}`)
        } else if (state.status === 'done') {
          localStorage.setItem(`revizora_tour_status_${userId}`, 'completed')
        } else if (state.status === 'dismissed') {
          localStorage.setItem(`revizora_tour_status_${userId}`, 'skipped')
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('revizora_tour_change'))
      }
    }
  } catch {
    // Restricted environment
  }
}

export function clearTourRunState(userId?: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOUR_STORAGE_KEY)
      if (userId) {
        localStorage.removeItem(`revizora_tour_status_${userId}`)
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('revizora_tour_change'))
      }
    }
  } catch {
    // Restricted environment
  }
}

export function isReturningPopupShown(userId?: string): boolean {
  try {
    if (typeof localStorage === 'undefined' || !userId) return false
    return localStorage.getItem(`revizora_returning_popup_shown_${userId}`) === 'true'
  } catch {
    return false
  }
}

export function setReturningPopupShown(userId?: string): void {
  try {
    if (typeof localStorage !== 'undefined' && userId) {
      localStorage.setItem(`revizora_returning_popup_shown_${userId}`, 'true')
    }
  } catch {
    // Restricted environment
  }
}

