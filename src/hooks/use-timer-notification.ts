'use client'

import { useEffect, useRef } from 'react'
import type { RunningTimer } from '@/hooks/use-focus-timer'
import {
  showTimerNotification,
  closeTimerNotification,
} from '@/lib/focus/timer-notification'

interface UseTimerNotificationSyncOptions {
  running: RunningTimer | null | undefined
  activityLabel?: string
}

/**
 * Synchronizes the persistent OS notification on Android & supported browsers with the active timer.
 * - Shows / updates notification when timer is running or paused.
 * - Rate-limits background updates to at most once a minute to avoid noise.
 * - Automatically closes notification when timer is stopped (locally or remotely).
 */
export function useTimerNotificationSync({
  running,
  activityLabel,
}: UseTimerNotificationSyncOptions) {
  const lastUpdatedRef = useRef<number>(0)
  const lastStateKeyRef = useRef<string | null>(null)

  useEffect(() => {
    // When timer is not running, close any existing notification
    if (!running) {
      if (lastStateKeyRef.current !== null) {
        lastStateKeyRef.current = null
        closeTimerNotification()
      }
      return
    }

    const stateKey = `${running.activity}-${running.isPaused ? 'paused' : 'running'}-${running.start.getTime()}-${running.pausedAt?.getTime() || 0}`
    const isStateTransition = lastStateKeyRef.current !== stateKey

    const now = Date.now()
    const elapsedSinceLastUpdate = now - lastUpdatedRef.current

    // State transitions (start, pause, resume) update immediately.
    // Periodic running updates happen at most once every 60 seconds (once a minute).
    if (!isStateTransition && elapsedSinceLastUpdate < 60000) {
      return
    }

    lastUpdatedRef.current = now
    lastStateKeyRef.current = stateKey

    showTimerNotification({
      activity: activityLabel || running.subject || 'Focus',
      start: running.start,
      isPaused: running.isPaused,
      pausedAt: running.pausedAt,
    })
  }, [running, activityLabel])

  // Periodic interval (every 60s) to keep running notification updated at most once a minute
  useEffect(() => {
    if (!running || running.isPaused) return

    const interval = setInterval(() => {
      lastUpdatedRef.current = Date.now()
      showTimerNotification({
        activity: activityLabel || running.subject || 'Focus',
        start: running.start,
        isPaused: false,
        pausedAt: null,
      })
    }, 60000)

    return () => clearInterval(interval)
  }, [running, activityLabel])
}
