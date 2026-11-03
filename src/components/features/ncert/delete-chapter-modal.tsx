'use client'

import React, { useEffect } from 'react'
import { AlertTriangle, Trash2, Loader2, X } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import type { NcertChapter } from '@/hooks/use-ncert-data'

interface DeleteChapterModalProps {
  isOpen: boolean
  chapter: NcertChapter | null
  onClose: () => void
  onConfirm: () => Promise<void>
  isDeleting?: boolean
}

export function DeleteChapterModal({
  isOpen,
  chapter,
  onClose,
  onConfirm,
  isDeleting,
}: DeleteChapterModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onClose()
      }
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown)
    }
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isDeleting, onClose])

  if (!isOpen || !chapter) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={isDeleting ? undefined : onClose} />
      <div className="relative w-full max-w-md z-10 animate-in zoom-in-95 duration-200">
        <GlassCard className="p-6 sm:p-7 shadow-2xl border-white/20 dark:border-white/10">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 shrink-0">
                <AlertTriangle className="size-6" />
              </div>
              <div className="space-y-1 flex-1 min-w-0">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                  Delete Chapter {chapter.chapterNo}?
                </h3>
                <p className="text-xs text-red-600 dark:text-red-400 font-semibold uppercase tracking-wider">
                  Irreversible Action
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              aria-label="Close"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Are you sure you want to remove <strong className="text-slate-900 dark:text-white font-semibold">Chapter {chapter.chapterNo}{chapter.topic ? `: ${chapter.topic}` : ''}</strong> from <span className="font-medium text-slate-900 dark:text-white">{chapter.subject}</span> ({chapter.classLevel})?
          </p>

          <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-black/5 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Deleting chapter…</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  <span>Delete chapter</span>
                </>
              )}
            </button>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
