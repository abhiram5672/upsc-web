'use client'

import React, { useRef, useState } from 'react'
import { FileText, Upload, X } from 'lucide-react'
import { GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { cn } from '@/lib/utils'
import { formatFileSize } from '@/lib/quiz/client-files'

export interface QuizFileChipsProps {
  files: File[]
  disabled?: boolean
  onRemoveFile: (index: number) => void
}

/**
 * Renders the list of uploaded or pasted files as removable chips.
 */
export function QuizFileChips({
  files,
  disabled = false,
  onRemoveFile,
}: QuizFileChipsProps) {
  if (files.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2">
      {files.map((file, idx) => (
        <GlassCardInner
          key={`${file.name}::${file.size}`}
          className="px-3 py-1.5 rounded-xl flex items-center gap-2 max-w-full min-w-0"
        >
          <FileText className="size-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span
            className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 truncate"
            title={file.name}
          >
            {file.name}
          </span>
          <span className="text-[12px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
            ({formatFileSize(file.size)})
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onRemoveFile(idx)}
            aria-label={`Remove ${file.name}`}
            className="p-1 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="size-3.5" />
          </button>
        </GlassCardInner>
      ))}
    </div>
  )
}

export interface QuizDropZoneProps {
  id: string
  label: string
  hint: string
  required?: boolean
  recommended?: boolean
  showHeader?: boolean
  showFiles?: boolean
  className?: string
  files: File[]
  disabled?: boolean
  onAddFiles: (files: File[]) => void
  onRemoveFile: (index: number) => void
}

export function QuizDropZone({
  id,
  label,
  hint,
  required = false,
  recommended = false,
  showHeader = true,
  showFiles = true,
  className,
  files,
  disabled = false,
  onAddFiles,
  onRemoveFile,
}: QuizDropZoneProps) {
  const { currentAccentColor } = useAppTheme()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    onAddFiles(Array.from(fileList))
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (!disabled) setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (disabled) return
    handleFiles(e.dataTransfer.files)
  }

  const hasFiles = files.length > 0

  return (
    <div className={cn('space-y-2.5 min-w-0', !showHeader && !showFiles && 'h-full')}>
      {showHeader && (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={id}
            className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300 flex items-center gap-2 flex-wrap"
          >
            <span>{label}</span>
            {required && (
              <span className="text-[11px] font-semibold tracking-normal normal-case px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                Required
              </span>
            )}
            {recommended && (
              <span className="text-[11px] font-semibold tracking-normal normal-case px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                Recommended
              </span>
            )}
          </label>
          {hasFiles && (
            <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
              {files.length} file{files.length === 1 ? '' : 's'}
            </span>
          )}
        </div>
      )}

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => {
          if (!disabled) inputRef.current?.click()
        }}
        onKeyDown={(e) => {
          if (disabled) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        className={cn(
          'px-4 py-4 h-full flex flex-col items-center justify-center border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]',
          isDragging
            ? 'border-[var(--app-accent)]'
            : hasFiles
            ? 'border-emerald-500/40 bg-emerald-500/5'
            : 'border-black/15 dark:border-white/15 hover:border-black/30 dark:hover:border-white/30 bg-white/40 dark:bg-white/[0.02]',
          disabled && 'opacity-60 pointer-events-none cursor-not-allowed',
          className
        )}
        style={
          isDragging
            ? { backgroundColor: `${currentAccentColor}1A`, borderColor: currentAccentColor }
            : undefined
        }
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          multiple
          disabled={disabled}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <div
          className={cn(
            'size-9 rounded-xl flex items-center justify-center mb-1.5 shrink-0',
            hasFiles
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              : 'bg-black/5 dark:bg-white/5 text-slate-500 dark:text-slate-400'
          )}
        >
          <Upload className="size-4" />
        </div>
        <p className="text-[14px] font-semibold text-slate-800 dark:text-slate-200 leading-snug">
          Drop PDF or TXT files, or tap to browse
        </p>
        <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-full">
          {hint}
        </p>
      </div>

      {showFiles && (
        <QuizFileChips files={files} disabled={disabled} onRemoveFile={onRemoveFile} />
      )}
    </div>
  )
}
