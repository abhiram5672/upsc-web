'use client'

import { useEffect } from 'react'

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      // Register firebase-messaging-sw.js at scope / on load without prompting for permissions
      navigator.serviceWorker
        .register('/firebase-messaging-sw.js', { scope: '/' })
        .catch(() => {
          // Ignore registration failures silently to not block rendering
        })
    }
  }, [])

  return null
}
