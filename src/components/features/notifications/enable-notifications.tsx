'use client'

import React, { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  disableNotifications,
  type NotificationPermissionStatus,
} from '@/lib/firebase/notifications'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { useAppTheme } from '@/context/theme-context'
import { cn } from '@/lib/utils'

export function EnableNotifications() {
  const { currentAccentColor } = useAppTheme()
  const [status, setStatus] = useState<NotificationPermissionStatus>('idle')
  const [optimisticEnabled, setOptimisticEnabled] = useState<boolean | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)

  useEffect(() => {
    setStatus(getNotificationPermissionStatus())
  }, [])

  const handleEnable = async () => {
    setOptimisticEnabled(true)
    setIsLoading(true)
    setError(null)

    try {
      const res = await requestNotificationPermission()
      setStatus(res.status)
      if (res.status !== 'enabled') {
        if (res.status === 'denied') {
          setError({
            title: 'Notifications Blocked',
            message: 'Notifications are blocked in your browser settings. Please allow them in site settings.',
            action: undefined,
          })
        } else if (res.status === 'unsupported') {
          setError({
            title: 'Unsupported Browser',
            message: 'Push notifications are not supported by this browser.',
            action: undefined,
          })
        }
      }
    } catch (err: unknown) {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        setStatus('enabled')
      } else {
        setError(translateError(err, 'Enable notifications'))
      }
    } finally {
      setIsLoading(false)
      setOptimisticEnabled(null)
    }
  }

  const handleDisable = async () => {
    setOptimisticEnabled(false)
    setIsLoading(true)
    setError(null)

    try {
      await disableNotifications()
      setStatus(getNotificationPermissionStatus())
    } catch (err: unknown) {
      setError(translateError(err, 'Disable notifications'))
    } finally {
      setIsLoading(false)
      setOptimisticEnabled(null)
    }
  }

  const isEnabled = optimisticEnabled !== null ? optimisticEnabled : status === 'enabled'

  const handleToggle = () => {
    if (isLoading) return
    if (isEnabled) {
      handleDisable()
    } else {
      handleEnable()
    }
  }

  return (
    <div className="flex flex-col items-end">
      <div className="flex items-center gap-2.5">
        {isLoading && (
          <Loader2 className="size-4 text-slate-400 animate-spin shrink-0" />
        )}
        <button
          type="button"
          role="switch"
          aria-checked={isEnabled}
          aria-label="Toggle notifications"
          onClick={handleToggle}
          disabled={isLoading}
          className={cn(
            'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-80',
            isEnabled ? 'bg-[var(--app-accent)]' : 'bg-slate-300 dark:bg-slate-700'
          )}
          style={{
            backgroundColor: isEnabled ? currentAccentColor : undefined,
          }}
        >
          <span
            className={cn(
              'pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out',
              isEnabled ? 'translate-x-5' : 'translate-x-0'
            )}
          />
        </button>
      </div>

      {error && (
        <div className="mt-1.5 text-right max-w-xs">
          <p className="text-xs text-red-600 dark:text-red-400 font-medium leading-tight">
            {error.message}
          </p>
        </div>
      )}
    </div>
  )
}
