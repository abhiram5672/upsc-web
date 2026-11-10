'use client'

import React, { useState, useRef, useEffect } from 'react'
import {
  Upload,
  Download,
  Copy,
  Check,
  FileText,
  AlertCircle,
  Loader2,
  X,
  Sparkles,
  Calendar,
  Clock,
  User,
  MapPin,
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { parseTimetableFile } from '@/lib/classes/parse-upload'
import type { ClassUploadItem, ParseTimetableResult } from '@/lib/classes/upload-schema'

const EXAMPLE_JSON_CONTENT = JSON.stringify(
  [
    {
      Date: '09-11-2026',
      Time: '9:00 AM - 1:00 PM',
      Subject: 'Indian Polity',
      Faculty: 'Dr. Sharma',
      Venue: 'Annex',
    },
    {
      Date: '10-11-2026',
      Time: '2:00 PM - 5:00 PM',
      Subject: 'Modern Indian History',
      Faculty: 'Prof. Rao',
      Venue: 'Nalanda',
    },
    {
      Date: '11-11-2026',
      Time: '10:00 AM - 1:00 PM',
      Subject: 'Geography & Environment',
      Faculty: 'Dr. Patel',
      Venue: 'Room 4',
    },
  ],
  null,
  2
)

const EXAMPLE_CSV_CONTENT = `Date,Time,Subject,Faculty,Venue
09-11-2026,9:00 AM - 1:00 PM,Indian Polity,Dr. Sharma,Annex
10-11-2026,2:00 PM - 5:00 PM,Modern Indian History,Prof. Rao,Nalanda
11-11-2026,10:00 AM - 1:00 PM,Geography & Environment,Dr. Patel,Room 4
`

// Shortened prompt for mobile-friendly display
const SHORT_TIMETABLE_AI_PROMPT = `Convert the attached timetable into a downloadable CSV with columns: Date,Time,Subject,Faculty,Venue

Rules:
- Date: DD-MM-YYYY (e.g. 09-11-2026)
- Time: "9:00 AM - 1:00 PM" (start - end)
- Subject: class name (required)
- Faculty & Venue: empty if not given
- One row per class; quote values with commas

Return only the CSV as a downloadable file with no explanation.`

// Exported for test compatibility
export const TIMETABLE_AI_PROMPT = `I have a class timetable. Convert it into a CSV file with exactly these columns, in this order:

Date,Time,Subject,Faculty,Venue

Rules:
- Date must be in DD-MM-YYYY format (for example 09-11-2026).
- Time must be in the form "9:00 AM - 1:00 PM" (start time, a dash, end time).
- Subject is the class name.
- Faculty is the teacher's name. Leave it empty if not given.
- Venue is the place of the class (for example Annex or Nalanda). Leave it empty if not given.
- Do not add an Online/Offline column.
- Use one row per class.
- Put a value in every row for Date, Time, and Subject.
- If a value contains a comma, wrap it in double quotes.

Here is my timetable.

Return only the CSV, with no explanation as a downloadable file named timetable.csv, and also show the full CSV text so I can copy it.`

export const TIMETABLE_AI_FALLBACK_TEXT = `Attach your timetable screenshot or document, or paste the text with the prompt above. If the AI gives you a downloadable file, save it. If it gives you CSV text, copy and save it as timetable.csv.`

function simplifyErrorForDisplay(err: string): string {
  return err
    .replace(/Invalid JSON format/i, 'File format problem')
    .replace(/JSON file must contain an array/i, 'The file must contain a list')
    .replace(/JSON file/i, 'File')
    .replace(/CSV header must be/i, 'Table columns must be')
    .replace(/Unclosed quoted field/i, 'Unclosed quotation mark in text')
    .replace(/\bJSON\b/g, 'file')
    .replace(/\bCSV\b/g, 'file')
    .replace(/\bschema\b/gi, 'structure')
}

interface UploadTimetableModalProps {
  isOpen: boolean
  onClose: () => void
  onImport: (
    items: ClassUploadItem[]
  ) => Promise<{ classes_added: number; venueDropped?: boolean }>
  onSuccess?: () => void
}

export function UploadTimetableModal({
  isOpen,
  onClose,
  onImport,
  onSuccess,
}: UploadTimetableModalProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()

  const [copied, setCopied] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [isParsing, setIsParsing] = useState(false)
  const [parseResult, setParseResult] = useState<ParseTimetableResult | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importResult, setImportResult] = useState<{
    classes_added: number
    venueDropped?: boolean
  } | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleClose = () => {
    setFile(null)
    setParseResult(null)
    setIsParsing(false)
    setIsImporting(false)
    setImportResult(null)
    setImportError(null)
    setCopied(false)
    onClose()
  }

  // Escape key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImporting) {
        handleClose()
      }
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown)
    }
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  if (!isOpen) return null

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(SHORT_TIMETABLE_AI_PROMPT)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleDownloadTemplate = (
    e: React.MouseEvent,
    filename: string,
    content: string,
    mime: string
  ) => {
    e.preventDefault()
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const processFile = async (selectedFile: File) => {
    setFile(selectedFile)
    setIsParsing(true)
    setImportResult(null)
    setImportError(null)

    try {
      const result = await parseTimetableFile(selectedFile)
      setParseResult(result)
    } catch (err: unknown) {
      setParseResult({
        items: [],
        errors: [(err as Error).message || 'Failed to process file.'],
        counts: { classes: 0 },
      })
    } finally {
      setIsParsing(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      processFile(files[0])
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      processFile(files[0])
    }
  }

  const handleAddTimetable = async () => {
    if (!parseResult || parseResult.items.length === 0) return

    setIsImporting(true)
    setImportError(null)

    try {
      const res = await onImport(parseResult.items)
      setImportResult(res)
      if (onSuccess) {
        onSuccess()
      }
    } catch (err: unknown) {
      setImportError((err as Error).message || 'Failed to import timetable.')
    } finally {
      setIsImporting(false)
    }
  }

  const hasErrors = (parseResult?.errors?.length ?? 0) > 0
  const canImport =
    Boolean(parseResult) &&
    !hasErrors &&
    (parseResult?.items?.length ?? 0) > 0 &&
    !isImporting

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-timetable-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isImporting) handleClose()
      }}
    >
      <GlassCard className="w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden bg-white/95 dark:bg-slate-900/95 shadow-2xl border-white/60 dark:border-white/10 rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200/70 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className="size-10 rounded-2xl flex items-center justify-center shrink-0 shadow-xs"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
            >
              <Upload className="size-5" />
            </div>
            <div>
              <h2
                id="upload-timetable-title"
                className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight"
              >
                Upload timetable
              </h2>
              <p className="text-[14px] text-slate-500 dark:text-slate-400 mt-0.5">
                Download a file, or let an AI make one for you.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isImporting}
            aria-label="Close"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Modal Body - Scrollable */}
        <div className="overflow-y-auto p-4 sm:p-6 space-y-6 flex-1">
          {/* ---------------- STEP 1 ---------------- */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span
                className="size-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                1
              </span>
              <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
                Download a template
              </h3>
            </div>

            <p className="text-[16px] text-slate-600 dark:text-slate-300 pl-0 sm:pl-8 leading-normal">
              Tap a file to download it. You don&apos;t need to change anything.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-0 sm:pl-8">
              <a
                href="/templates/timetable-example.csv"
                download="timetable-example.csv"
                onClick={(e) =>
                  handleDownloadTemplate(
                    e,
                    'timetable-example.csv',
                    EXAMPLE_CSV_CONTENT,
                    'text/csv'
                  )
                }
                className="h-11 px-4 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all cursor-pointer shadow-xs active:scale-[0.98]"
              >
                <FileText className="size-4 text-slate-400 shrink-0" />
                <span>Example (CSV)</span>
                <Download className="size-3.5 text-slate-400 shrink-0 ml-auto sm:ml-0" />
              </a>

              <a
                href="/templates/timetable-example.json"
                download="timetable-example.json"
                onClick={(e) =>
                  handleDownloadTemplate(
                    e,
                    'timetable-example.json',
                    EXAMPLE_JSON_CONTENT,
                    'application/json'
                  )
                }
                className="h-11 px-4 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-2 border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 transition-all cursor-pointer shadow-xs active:scale-[0.98]"
              >
                <FileText className="size-4 text-slate-400 shrink-0" />
                <span>Example (JSON)</span>
                <Download className="size-3.5 text-slate-400 shrink-0 ml-auto sm:ml-0" />
              </a>
            </div>
          </div>

          {/* ---------------- STEP 2 ---------------- */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <span
                  className="size-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  2
                </span>
                <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
                  Let an AI make the file
                </h3>
              </div>

              <button
                type="button"
                onClick={handleCopyPrompt}
                className="h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-black/10 dark:border-white/10 bg-white dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/15 transition-all cursor-pointer shadow-xs active:scale-95"
              >
                {copied ? (
                  <>
                    <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      Copied prompt!
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5 text-slate-500" />
                    <span>Copy AI prompt</span>
                  </>
                )}
              </button>
            </div>

            <div className="pl-0 sm:pl-8 space-y-2.5">
              <p className="text-[16px] text-slate-600 dark:text-slate-300 leading-normal">
                Attach your timetable PDF or photo, and the template you downloaded in Step 1, to ChatGPT, Claude, or Gemini. Then paste this prompt. It will give you a file to download.
              </p>

              <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 text-xs sm:text-[13px] font-mono text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap select-all">
                {SHORT_TIMETABLE_AI_PROMPT}
              </div>
            </div>
          </div>

          {/* ---------------- STEP 3 ---------------- */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span
                className="size-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                3
              </span>
              <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
                Upload the file
              </h3>
            </div>

            <div className="pl-0 sm:pl-8 space-y-3.5">
              <p className="text-[16px] text-slate-600 dark:text-slate-300 leading-normal">
                Tap here and choose the file you downloaded from the AI.
              </p>

              {/* Drag and drop input */}
              <input
                type="file"
                ref={fileInputRef}
                accept=".csv,.json,text/csv,application/json"
                onChange={handleFileChange}
                className="hidden"
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`p-5 sm:p-6 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : file && !hasErrors
                    ? 'border-emerald-500/40 bg-emerald-500/5'
                    : 'border-black/15 dark:border-white/15 hover:border-black/30 dark:hover:border-white/30 bg-white/40 dark:bg-white/[0.02]'
                }`}
              >
                {file && !hasErrors ? (
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="size-10 rounded-full bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                      <Check className="size-5" />
                    </div>
                    <div className="flex items-center gap-2 max-w-full px-2">
                      <Check className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-[16px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {file.name}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      File loaded. Tap to choose a different file.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="size-10 rounded-xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-500 dark:text-slate-400 mx-auto mb-2">
                      <Upload className="size-5" />
                    </div>

                    <p className="text-[16px] font-semibold text-slate-800 dark:text-slate-200">
                      {file ? file.name : 'Tap here and choose the file you downloaded from the AI'}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                      Accepts downloaded files (.csv or .json)
                    </p>
                  </>
                )}
              </div>

              {/* Parsing Loader */}
              {isParsing && (
                <div className="flex items-center justify-center gap-2 p-3 text-xs text-slate-500">
                  <Loader2 className="size-4 animate-spin" />
                  <span>Validating file structure…</span>
                </div>
              )}

              {/* Validation Errors List */}
              {hasErrors && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-300 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-xs sm:text-sm">
                    <AlertCircle className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                    <span>Please fix the following problems in your file:</span>
                  </div>
                  <ul className="list-disc list-inside text-xs space-y-1 pl-1 max-h-36 overflow-y-auto">
                    {parseResult!.errors.map((err, idx) => (
                      <li key={idx} className="font-mono">
                        {simplifyErrorForDisplay(err)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Valid Classes Preview */}
              {!hasErrors && parseResult && parseResult.items.length > 0 && (
                <div className="space-y-3 p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/5 dark:border-white/10">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/5 dark:border-white/10">
                    <div className="text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Total classes to add: </span>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {parseResult.counts.classes}
                      </span>
                    </div>
                  </div>

                  {/* First 5 Classes Preview */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      First {Math.min(5, parseResult.items.length)} classes:
                    </div>

                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {parseResult.items.slice(0, 5).map((item, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-white/70 dark:bg-white/5 border border-black/5 dark:border-white/5 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {item.subject}
                            </p>
                            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex-wrap">
                              <span className="tabular-nums">{item.class_date}</span>
                              <span>&middot;</span>
                              <span className="tabular-nums">
                                {item.start_time} - {item.end_time}
                              </span>
                              {item.teacher && (
                                <>
                                  <span>&middot;</span>
                                  <span className="truncate">{item.teacher}</span>
                                </>
                              )}
                              {item.venue && (
                                <>
                                  <span>&middot;</span>
                                  <span className="inline-flex items-center gap-0.5 text-indigo-600 dark:text-indigo-400">
                                    <MapPin className="size-3" />
                                    <span>{item.venue}</span>
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {parseResult.items.length > 5 && (
                      <p className="text-[11px] text-slate-400 text-center pt-1 italic">
                        + {parseResult.items.length - 5} more classes in this file
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Import Success Note */}
              {importResult && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <Check className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-xs sm:text-sm font-semibold">
                      Added {importResult.classes_added} classes to your schedule!
                    </span>
                  </div>
                  {importResult.venueDropped && (
                    <p className="text-xs text-amber-700 dark:text-amber-300 pl-7">
                      Venue could not be saved yet. The class was added without it.
                    </p>
                  )}
                </div>
              )}

              {/* Import Error Banner */}
              {importError && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-300 flex items-center gap-2 text-xs">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Uploading adds these classes to your coaching schedule.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions - Fixed at Bottom */}
        <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-slate-200/70 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            disabled={isImporting}
            className="px-4 py-2.5 rounded-xl text-[14px] font-semibold border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
          >
            {importResult ? 'Close' : 'Cancel'}
          </button>

          {!importResult && (
            <button
              type="button"
              onClick={handleAddTimetable}
              disabled={!canImport}
              className="px-5 py-2.5 rounded-xl text-[14px] font-semibold shadow-md inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: canImport ? currentAccentColor : undefined,
                color: canImport ? currentAccentForeground : undefined,
              }}
            >
              {isImporting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Adding…</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  <span>Add to my timetable</span>
                </>
              )}
            </button>
          )}
        </div>
      </GlassCard>
    </div>
  )
}
