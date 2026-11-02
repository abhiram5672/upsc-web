'use client'

import React from 'react'
import { AlertTriangle, Trash2, X } from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import type { TopicItem } from '@/hooks/use-syllabus'

interface DeleteTopicModalProps {
  isOpen: boolean
  topic: TopicItem | null
  onClose: () => void
  onConfirm: () => Promise<void>
  isDeleting?: boolean
}

export function DeleteTopicModal({
  isOpen,
  topic,
  onClose,
  onConfirm,
  isDeleting,
}: DeleteTopicModalProps) {
  if (!isOpen || !topic) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-md z-10 animate-in zoom-in-95 duration-200">
        <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 shrink-0">
              <AlertTriangle className="size-6" />
            </div>
            <div className="space-y-1.5 flex-1 min-w-0">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                Delete this topic and all its subtopics?
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                &ldquo;{topic.topic}&rdquo; ({topic.paper} &middot; {topic.subject})
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-black/5 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-red-600 hover:bg-red-700 text-white shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="size-4" />
              <span>{isDeleting ? 'Deleting…' : 'Delete'}</span>
            </button>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
