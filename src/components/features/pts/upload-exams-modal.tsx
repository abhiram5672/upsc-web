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
  Layers,
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { parsePtsFile, type ParsePtsResult } from '@/lib/pts/parse-upload'
import type { PtsUploadItem } from '@/lib/pts/upload-schema'

const EXAMPLE_JSON_CONTENT = JSON.stringify(
  [
    {
      test_no: 'PTS 01',
      title: 'Indian Polity & Constitution (Basics & Fundamental Rights)',
      type: 'PTS test',
      test_date: '2026-11-15',
      notes: 'Covers NCERT Class 11 and Laxmikanth Chapters 1-12',
      covers: [],
      topics: [
        'Historical Background and Constituent Assembly',
        'Preamble and Salient Features of the Constitution',
        'Fundamental Rights, Directive Principles and Fundamental Duties',
        'Amendment of Constitution & Basic Structure Doctrine',
      ],
    },
    {
      test_no: 'PTS 02',
      title: 'Modern Indian History & Freedom Struggle',
      type: 'PTS test',
      test_date: '2026-11-22',
      notes: 'Covers Spectrum Modern History 1857-1947',
      covers: [],
      topics: [
        'Revolt of 1857 and Tribal/Peasant Uprisings',
        'Socio-Religious Reform Movements',
        'Early Phase of Congress and Swadeshi Movement',
        'Gandhian Movements & Freedom Struggle up to 1947',
      ],
    },
    {
      test_no: 'ART 01',
      title: 'Revision Test 01 (Polity + Modern History)',
      type: 'Revision (ART)',
      test_date: '2026-11-29',
      notes: 'Comprehensive revision test for PTS 01 and PTS 02',
      covers: ['PTS 01', 'PTS 02'],
      topics: [
        'Comprehensive Polity Revision',
        'Modern Indian History Revision',
      ],
    },
  ],
  null,
  2
)

const EXAMPLE_CSV_CONTENT = `test_no,title,type,test_date,covers,notes,topic
PTS 01,Indian Polity & Constitution,PTS test,2026-11-15,,Laxmikanth Ch 1-12,Historical Background and Constituent Assembly
PTS 01,Indian Polity & Constitution,PTS test,2026-11-15,,Laxmikanth Ch 1-12,Preamble and Salient Features
PTS 01,Indian Polity & Constitution,PTS test,2026-11-15,,Laxmikanth Ch 1-12,Fundamental Rights and Duties
PTS 01,Indian Polity & Constitution,PTS test,2026-11-15,,Laxmikanth Ch 1-12,Amendment of Constitution & Basic Structure
PTS 02,Modern Indian History,PTS test,2026-11-22,,Spectrum 1857-1947,Revolt of 1857 and Tribal Movements
PTS 02,Modern Indian History,PTS test,2026-11-22,,Spectrum 1857-1947,Socio-Religious Reform Movements
PTS 02,Modern Indian History,PTS test,2026-11-22,,Spectrum 1857-1947,Gandhian Phase & Independence 1947
ART 01,Revision Test 01,Revision (ART),2026-11-29,"PTS 01; PTS 02",Cumulative Revision,Comprehensive Polity Revision
ART 01,Revision Test 01,Revision (ART),2026-11-29,"PTS 01; PTS 02",Cumulative Revision,Modern Indian History Revision
`

const AI_PROMPT = `Read the attached Prelims Test Series / Exam Schedule PDF or image. Create a downloadable file named upsc-exams.json that contains only a valid JSON array. Do not paste the JSON as text in the chat. Do not add explanations or code fences.

Each item in the array must be an exam object with these keys:
- "test_no": test number (e.g. "PTS 01", "Test 01", "CSAT 01", "FLT 01")
- "title": test title or main subject (e.g. "Polity & Constitution: Preamble, FR, DPSP")
- "type": one of "PTS test", "CSAT test", "Comprehensive test", "Mock test", "Revision (ART)", or "Own test"
- "test_date": scheduled test date in YYYY-MM-DD format (or null if not scheduled yet)
- "notes": any syllabus remarks, sources, or reference books (or "" if none)
- "covers": array of test numbers this test covers (for Revision tests, e.g. ["PTS 01", "PTS 02"]; use [] otherwise)
- "topics": array of individual syllabus topics or chapters covered by this test

Use only text from the attachment and keep the wording exact. Do not invent or summarize topics.

Assign test types:
- "PTS test": Sectional GS prelims tests
- "CSAT test": CSAT / Aptitude tests
- "Revision (ART)": Revision tests covering previous tests
- "Comprehensive test" or "Mock test": Full syllabus / Full Length Tests (FLTs)

When the file is ready, give me the download link.

If you cannot create files, output only the JSON in one code block, with no other text.`

const AI_FALLBACK_TEXT = `If the AI gives you a download link, click it and save the file. If it only displays code in chat, copy the code block, paste it into Notepad, and save it as upsc-exams.json.`

interface UploadExamsModalProps {
  isOpen: boolean
  onClose: () => void
  onImport: (
    items: PtsUploadItem[]
  ) => Promise<{ tests_added: number; topics_added: number }>
  onSuccess?: () => void
}

export function UploadExamsModal({
  isOpen,
  onClose,
  onImport,
  onSuccess,
}: UploadExamsModalProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()

  const [copied, setCopied] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [isParsing, setIsParsing] = useState(false)
  const [parseResult, setParseResult] = useState<ParsePtsResult | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importResult, setImportResult] = useState<{
    tests_added: number
    topics_added: number
  } | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Reset state on open/close
  useEffect(() => {
    if (isOpen) {
      setFile(null)
      setParseResult(null)
      setIsParsing(false)
      setIsImporting(false)
      setImportResult(null)
      setImportError(null)
      setCopied(false)
    }
  }, [isOpen])

  // Escape key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImporting) {
        onClose()
      }
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown)
    }
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isImporting, onClose])

  if (!isOpen) return null

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_PROMPT)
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
      const result = await parsePtsFile(selectedFile)
      setParseResult(result)
    } catch (err: unknown) {
      setParseResult({
        items: [],
        errors: [(err as Error).message || 'Failed to process file'],
        counts: { tests: 0, topics: 0 },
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

  const handleAddSchedule = async () => {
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
      setImportError((err as Error).message || 'Failed to import exam schedule.')
    } finally {
      setIsImporting(false)
    }
  }

  // Unique types found in preview
  const typesFound = parseResult?.items
    ? Array.from(new Set(parseResult.items.map((i) => i.type))).sort()
    : []

  const hasErrors = (parseResult?.errors?.length ?? 0) > 0
  const canImport =
    Boolean(parseResult) &&
    !hasErrors &&
    (parseResult?.items?.length ?? 0) > 0 &&
    !isImporting

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div
        className="fixed inset-0"
        onClick={isImporting ? undefined : onClose}
      />

      <div className="relative w-full max-w-2xl my-auto z-10 animate-in zoom-in-95 duration-200">
        <GlassCard className="p-5 sm:p-7 shadow-2xl border-white/20 dark:border-white/10 max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-black/5 dark:border-white/10 shrink-0">
            <div className="flex items-center gap-3">
              <div
                className="p-2.5 rounded-xl shadow-xs shrink-0"
                style={{
                  backgroundColor: `${currentAccentColor}15`,
                  color: currentAccentColor,
                }}
              >
                <Upload className="size-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">
                  Upload Exam Schedule
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Import test series schedule and syllabus topics from a file or generate one with AI
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isImporting}
              aria-label="Close"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Modal Body - Scrollable */}
          <div className="overflow-y-auto py-5 space-y-6 flex-1 pr-1 -mr-1">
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
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Download a template
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-0 sm:pl-8">
                <a
                  href="/templates/exams-example.json"
                  download="exams-example.json"
                  onClick={(e) =>
                    handleDownloadTemplate(
                      e,
                      'exams-example.json',
                      EXAMPLE_JSON_CONTENT,
                      'application/json'
                    )
                  }
                  className="h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-800 dark:text-slate-200 hover:bg-white/95 dark:hover:bg-white/10 transition-all cursor-pointer shadow-xs"
                >
                  <FileText className="size-3.5 text-slate-400 shrink-0" />
                  <span>Example (JSON)</span>
                  <Download className="size-3 text-slate-400 shrink-0 ml-auto sm:ml-0" />
                </a>

                <a
                  href="/templates/exams-example.csv"
                  download="exams-example.csv"
                  onClick={(e) =>
                    handleDownloadTemplate(
                      e,
                      'exams-example.csv',
                      EXAMPLE_CSV_CONTENT,
                      'text/csv'
                    )
                  }
                  className="h-10 px-3 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-800 dark:text-slate-200 hover:bg-white/95 dark:hover:bg-white/10 transition-all cursor-pointer shadow-xs"
                >
                  <FileText className="size-3.5 text-slate-400 shrink-0" />
                  <span>Example (CSV)</span>
                  <Download className="size-3 text-slate-400 shrink-0 ml-auto sm:ml-0" />
                </a>
              </div>
            </div>

            {/* ---------------- STEP 2 ---------------- */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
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
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Use any AI with your schedule PDF / image
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border border-black/10 dark:border-white/10 bg-white/80 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/15 transition-all cursor-pointer shadow-xs"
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

              <div className="pl-0 sm:pl-8 space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Attach your test series schedule PDF (e.g. VisionIAS, ForumIAS, Vajiram) to ChatGPT, Claude, or Gemini with this prompt:
                </p>

                <div className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 text-xs font-mono text-slate-700 dark:text-slate-300 leading-relaxed max-h-32 overflow-y-auto whitespace-pre-wrap select-all">
                  {AI_PROMPT}
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {AI_FALLBACK_TEXT}
                </p>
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
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Upload your file
                </h3>
              </div>

              <div className="pl-0 sm:pl-8 space-y-4">
                {/* Drag & Drop Zone */}
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".json,.csv,application/json,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`p-6 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
                    isDragging
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-black/15 dark:border-white/15 hover:border-black/30 dark:hover:border-white/30 bg-white/40 dark:bg-white/[0.02]'
                  }`}
                >
                  <div className="size-10 rounded-xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-500 dark:text-slate-400 mx-auto mb-2.5">
                    <Upload className="size-5" />
                  </div>

                  <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {file
                      ? file.name
                      : 'Drop your .json or .csv file here, or click to browse'}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                    Accepts .json and .csv &middot; Max 3 MB &middot; Up to 500 tests
                  </p>
                </div>

                {/* Parsing Loader */}
                {isParsing && (
                  <div className="flex items-center justify-center gap-2 p-3 text-xs text-slate-500">
                    <Loader2 className="size-4 animate-spin" />
                    <span>Validating schedule structure…</span>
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
                          {err}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Valid Preview */}
                {!hasErrors && parseResult && parseResult.items.length > 0 && (
                  <div className="space-y-3 p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/5 dark:border-white/10">
                    {/* Summary Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/5 dark:border-white/10">
                      <div className="flex items-center gap-3">
                        <div className="text-xs">
                          <span className="text-slate-500 dark:text-slate-400">Tests: </span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {parseResult.counts.tests}
                          </span>
                        </div>
                        <div className="text-xs">
                          <span className="text-slate-500 dark:text-slate-400">Total Topics: </span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {parseResult.counts.topics}
                          </span>
                        </div>
                      </div>

                      {/* Test Types Found */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-slate-400">Types:</span>
                        {typesFound.map((t) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Tests Preview */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        First {Math.min(5, parseResult.items.length)} tests preview:
                      </div>

                      <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                        {parseResult.items.slice(0, 5).map((item, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-white/70 dark:bg-white/5 border border-black/5 dark:border-white/5 flex flex-col gap-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2">
                                {item.test_no && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300">
                                    {item.test_no}
                                  </span>
                                )}
                                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {item.title}
                                </span>
                              </div>
                              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/5 shrink-0">
                                {item.type}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                              {item.test_date && (
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="size-3 text-slate-400" />
                                  <span>{item.test_date}</span>
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <Layers className="size-3 text-slate-400" />
                                <span>{item.topics.length} topics</span>
                              </span>
                            </div>

                            {item.topics.length > 0 && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                                <span className="text-slate-400">Includes: </span>
                                {item.topics.slice(0, 3).join(', ')}
                                {item.topics.length > 3 && ` +${item.topics.length - 3} more`}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>

                      {parseResult.items.length > 5 && (
                        <p className="text-[11px] text-slate-400 text-center pt-1 italic">
                          + {parseResult.items.length - 5} more tests in this schedule
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Import Success Banner */}
                {importResult && (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5">
                    <Check className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-xs sm:text-sm font-semibold">
                      Successfully imported {importResult.tests_added} tests and {importResult.topics_added} topics into your exam schedule!
                    </span>
                  </div>
                )}

                {/* Import Error Banner */}
                {importError && (
                  <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-300 flex items-center gap-2 text-xs">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{importError}</span>
                  </div>
                )}

                {/* Helpful Note */}
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Uploading automatically merges into your exam series. Tests and topics you already have are skipped or updated, not duplicated.
                </p>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-black/5 dark:border-white/10 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isImporting}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {importResult ? 'Close' : 'Cancel'}
            </button>

            {!importResult && (
              <button
                type="button"
                onClick={handleAddSchedule}
                disabled={!canImport}
                className="px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-md inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: canImport ? currentAccentColor : undefined,
                  color: canImport ? currentAccentForeground : undefined,
                }}
              >
                {isImporting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Importing schedule…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    <span>Import Exam Schedule</span>
                  </>
                )}
              </button>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
