'use client'

import React from 'react'
import { Trash2, AlertTriangle, X, Loader2 } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'

interface DeleteGroupModalProps {
  isOpen: boolean
  onClose: () => void
  groupName: string
  onConfirm: () => Promise<void>
  isDeleting: boolean
}

export function DeleteGroupModal({
  isOpen,
  onClose,
  groupName,
  onConfirm,
  isDeleting,
}: DeleteGroupModalProps) {
  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-group-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="absolute inset-0" onClick={isDeleting ? undefined : onClose} />

      <div className="relative w-full max-w-md z-10">
        <GlassCard className="p-6 sm:p-8 shadow-2xl border-red-500/20 dark:border-red-500/20">
          <div className="flex items-start justify-between gap-3 pb-4 mb-4 border-b border-black/5 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="size-5" />
              </div>
              <div>
                <h3
                  id="delete-group-title"
                  className="text-lg font-bold text-slate-900 dark:text-white leading-tight"
                >
                  Delete Study Group?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Permanent action
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="space-y-3 mb-6">
            <p className="text-sm font-normal text-slate-700 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <strong className="font-semibold text-slate-900 dark:text-white">
                &ldquo;{groupName}&rdquo;
              </strong>
              ?
            </p>
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 text-xs text-red-700 dark:text-red-400 leading-relaxed">
              All member associations, live presence channels, and group leaderboard history for this group will be deleted forever.
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={isDeleting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 active:scale-95 transition-all shadow-sm shadow-red-600/30 disabled:opacity-50 cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-3.5" />
                  <span>Delete Group</span>
                </>
              )}
            </button>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
