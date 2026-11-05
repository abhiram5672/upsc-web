'use client'

import { useEffect } from 'react'

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      // Register firebase-messaging-sw.js so the app is recognized as an installable PWA immediately
      navigator.serviceWorker
        .register('/firebase-messaging-sw.js')
        .catch((err) => {
          console.debug('Service Worker auto-registration skipped or failed:', err)
        })
    }
  }, [])

  return null
}
