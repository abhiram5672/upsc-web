'use client'

import React from 'react'
import { X, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'

export interface ErrorMessageProps {
  title?: string
  message: string
  action?: string
  className?: string
  onRetry?: () => void
  retryLabel?: string
  onDismiss?: () => void
}

/**
 * Accessible Error Message Card (role="alert")
 * - Rounded card using existing glass card style
 * - Red left accent
 * - Bold title, regular message text, smaller muted action
 * - Works in both light and dark mode
 */
export function ErrorMessage({
  title,
  message,
  action,
  className,
  onRetry,
  retryLabel = 'Try again',
  onDismiss,
}: ErrorMessageProps) {
  if (!message) return null

  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl',
        'border-[1.2px] border-white/65 dark:border-white/14',
        'border-l-4 border-l-red-500 dark:border-l-red-500',
        'bg-gradient-to-br from-white/90 via-white/80 to-white/70 dark:from-slate-900/90 dark:via-slate-900/80 dark:to-slate-950/70',
        'backdrop-blur-xl',
        'shadow-[0_8px_32px_0_rgba(11,18,32,0.06)] dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.38)]',
        'p-4 transition-all duration-200',
        className
      )}
      style={{
        borderTopWidth: '1.2px',
        borderRightWidth: '1.2px',
        borderBottomWidth: '1.2px',
        borderLeftWidth: '4px',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="size-5 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 mt-0.5">
            <AlertCircle className="size-3.5" />
          </div>
          <div className="space-y-1 min-w-0 flex-1">
            {title && (
              <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                {title}
              </h4>
            )}
            <p className="text-sm font-normal text-slate-700 dark:text-slate-300 leading-relaxed">
              {message}
            </p>
            {action && (
              <p className="text-xs font-normal text-slate-500 dark:text-slate-400 pt-0.5">
                {action}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/20 transition-colors cursor-pointer"
            >
              {retryLabel}
            </button>
          )}

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss error"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Toast helper to display translated errors to users across the app.
 * If no toast library exists in the project, it mounts a friendly floating
 * toast card in the DOM matching the error-message style.
 */
export function showError(error: unknown, context?: string): TranslatedError {
  const translated = translateError(error, context)

  if (typeof window === 'undefined') {
    return translated
  }

  // Check if a custom toast element or root container exists; if not, create one
  let container = document.getElementById('upsc-toast-container')
  if (!container) {
    container = document.createElement('div')
    container.id = 'upsc-toast-container'
    container.className =
      'fixed bottom-5 right-5 z-[9999] flex flex-col gap-2.5 max-w-sm sm:max-w-md w-full px-4 pointer-events-none'
    document.body.appendChild(container)
  }

  const toastItem = document.createElement('div')
  toastItem.className =
    'pointer-events-auto rounded-2xl border-[1.2px] border-white/65 dark:border-white/14 border-l-4 border-l-red-500 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-xl p-4 transition-all duration-300 animate-in fade-in slide-in-from-bottom-2'
  toastItem.setAttribute('role', 'alert')

  toastItem.innerHTML = `
    <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;">
      <div style="display: flex; align-items: flex-start; gap: 12px; min-width: 0; flex: 1;">
        <div style="margin-top: 2px; width: 18px; height: 18px; border-radius: 9999px; background: rgba(239, 68, 68, 0.15); color: #ef4444; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
        </div>
        <div style="min-width: 0; flex: 1;">
          <div style="font-weight: 700; font-size: 14px; line-height: 1.3;" class="text-slate-900 dark:text-white">${escapeHtml(translated.title)}</div>
          <div style="font-weight: 400; font-size: 13px; line-height: 1.4; margin-top: 2px;" class="text-slate-700 dark:text-slate-300">${escapeHtml(translated.message)}</div>
          ${translated.action ? `<div style="font-size: 11px; margin-top: 4px;" class="text-slate-500 dark:text-slate-400">${escapeHtml(translated.action)}</div>` : ''}
        </div>
      </div>
      <button type="button" aria-label="Close" style="background: none; border: none; cursor: pointer; padding: 2px; color: #94a3b8;" class="hover:text-slate-700 dark:hover:text-slate-200">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </div>
  `

  const closeBtn = toastItem.querySelector('button')
  const removeToast = () => {
    toastItem.style.opacity = '0'
    toastItem.style.transform = 'translateY(8px)'
    setTimeout(() => {
      if (toastItem.parentNode) {
        toastItem.parentNode.removeChild(toastItem)
      }
    }, 200)
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', removeToast)
  }

  container.appendChild(toastItem)

  setTimeout(() => {
    removeToast()
  }, 4500)

  return translated
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}
