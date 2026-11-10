'use client'

import { useEffect, useRef } from 'react'
import { useOnborda } from 'onborda'

const REQUIRED_SELECTORS = [
  '#onborda-today-banner',
  '#onborda-today-progress',
  '#onborda-today-classes',
  '#onborda-todo-fab',
]

export function StartWelcomeTour() {
  const { startOnborda } = useOnborda()
  const startedRef = useRef(false)

  useEffect(() => {
    // Prevent starting twice under React Strict Mode double-invocation
    if (startedRef.current) return

    try {
      if (typeof window !== 'undefined' && localStorage.getItem('revizora_welcome_done')) {
        return
      }
    } catch {
      return
    }

    let timeoutId: NodeJS.Timeout | null = null
    let pollInterval: NodeJS.Timeout | null = null
    const startTime = Date.now()
    const MAX_WAIT_MS = 5000
    const CHECK_INTERVAL_MS = 100

    const checkAndStart = () => {
      if (startedRef.current) {
        if (pollInterval) clearInterval(pollInterval)
        return
      }

      const allFound = REQUIRED_SELECTORS.every((selector) => {
        const el = document.querySelector(selector)
        return el !== null
      })

      if (allFound) {
        if (pollInterval) {
          clearInterval(pollInterval)
          pollInterval = null
        }

        // Delay ~800ms after all elements exist in DOM
        timeoutId = setTimeout(() => {
          if (!startedRef.current) {
            startedRef.current = true
            startOnborda('welcome')
          }
        }, 800)
        return
      }

      if (Date.now() - startTime > MAX_WAIT_MS) {
        // Give up silently if elements did not appear within 5s
        if (pollInterval) {
          clearInterval(pollInterval)
          pollInterval = null
        }
      }
    }

    pollInterval = setInterval(checkAndStart, CHECK_INTERVAL_MS)
    checkAndStart()

    return () => {
      if (pollInterval) clearInterval(pollInterval)
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [startOnborda])

  return null
}
