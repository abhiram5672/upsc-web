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
} from 'lucide-react'
import { GlassCard } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { parseSyllabusFile, type ParseSyllabusResult } from '@/lib/syllabus/parse-upload'
import type { SyllabusUploadItem } from '@/lib/syllabus/upload-schema'

const EXAMPLE_JSON_CONTENT = JSON.stringify(
  [
    {
      paper: 'GS1',
      subject: 'Modern Indian History',
      topic: 'The Freedom Struggle — its various stages and important contributors',
      subtopics: [
        'Early phase of Indian National Congress',
        'Swadeshi and Boycott Movement',
        'Non-Cooperation and Khilafat Movements',
        'Civil Disobedience Movement and Quit India Movement',
      ],
    },
    {
      paper: 'GS2',
      subject: 'Indian Polity & Governance',
      topic:
        'Indian Constitution — historical underpinnings, evolution, features, amendments, significant provisions and basic structure',
      subtopics: [
        'Preamble and its philosophy',
        'Fundamental Rights and Fundamental Duties',
        'Directive Principles of State Policy',
        'Basic Structure Doctrine and major amendments',
      ],
    },
  ],
  null,
  2
)

const EXAMPLE_CSV_CONTENT = `paper,subject,topic,subtopic
GS1,Modern Indian History,The Freedom Struggle — its various stages and important contributors,Early phase of Indian National Congress
GS1,Modern Indian History,The Freedom Struggle — its various stages and important contributors,Swadeshi and Boycott Movement
GS1,Modern Indian History,The Freedom Struggle — its various stages and important contributors,Non-Cooperation and Khilafat Movements
GS1,Modern Indian History,The Freedom Struggle — its various stages and important contributors,Civil Disobedience Movement and Quit India Movement
GS2,Indian Polity & Governance,"Indian Constitution — historical underpinnings, evolution, features, amendments, significant provisions and basic structure",Preamble and its philosophy
GS2,Indian Polity & Governance,"Indian Constitution — historical underpinnings, evolution, features, amendments, significant provisions and basic structure",Fundamental Rights and Fundamental Duties
GS2,Indian Polity & Governance,"Indian Constitution — historical underpinnings, evolution, features, amendments, significant provisions and basic structure",Directive Principles of State Policy
GS2,Indian Polity & Governance,"Indian Constitution — historical underpinnings, evolution, features, amendments, significant provisions and basic structure",Basic Structure Doctrine and major amendments
`

// Shortened prompt for mobile-friendly display
const SHORT_AI_PROMPT = `Read the attachment. Return only a downloadable JSON file containing an array with these keys:
- "paper": one of GS1, GS2, GS3, GS4, or Optional
- "subject": section heading
- "topic": heading
- "subtopics": array of sub-points (use [] if none)

Paper rules: GS1 (history, geography, society), GS2 (polity, governance, IR), GS3 (economy, science, environment, security), GS4 (ethics), Optional (optional subjects).

Keep text exact from the attachment. No explanation or markdown code fences, only the JSON file.`

// Reference retained for test compatibility
export const LEGACY_AI_PROMPT = `Read the attached PDF or image. Create a downloadable file named upsc-syllabus.json that contains only a valid JSON array. Do not paste the JSON as text in the chat. Do not add explanations or code fences.

Each item must be an object with these keys:
- "paper": one of GS1, GS2, GS3, GS4, or Optional
- "subject": the section heading (for example "Ancient History")
- "topic": the numbered or bulleted heading
- "subtopics": an array of the sub-points under that topic (use [] if there are none)

Use only text from the attachment and keep the wording exact. Do not invent, summarize, or merge content.

Assign papers this way:
- GS1: history, geography, Indian society, and social justice
- GS2: polity, governance, and international relations
- GS3: economy, science and technology, environment, internal security, and disaster management
- GS4: ethics, integrity, and aptitude
- Optional subjects: paper "Optional", with the subject name

When the file is ready, give me the download link.

If you cannot create files, output only the JSON in one code block, with no other text.`

export const LEGACY_FALLBACK_TEXT = `If the AI gives you a download link, click it and save the file. If it only shows text, copy the code block, paste it into Notepad, and save it as upsc-syllabus.json.`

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

interface UploadSyllabusModalProps {
  isOpen: boolean
  onClose: () => void
  onImport: (
    items: SyllabusUploadItem[]
  ) => Promise<{ topics_added: number; subtopics_added: number }>
  onSuccess?: () => void
}

export function UploadSyllabusModal({
  isOpen,
  onClose,
  onImport,
  onSuccess,
}: UploadSyllabusModalProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()

  const [copied, setCopied] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [isParsing, setIsParsing] = useState(false)
  const [parseResult, setParseResult] = useState<ParseSyllabusResult | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importResult, setImportResult] = useState<{
    topics_added: number
    subtopics_added: number
  } | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Reset state when modal opens or closes
  useEffect(() => {
    queueMicrotask(() => {
      if (isOpen) {
        setFile(null)
        setParseResult(null)
        setIsParsing(false)
        setIsImporting(false)
        setImportResult(null)
        setImportError(null)
        setCopied(false)
      }
    })
  }, [isOpen])

  // Escape key handler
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
      await navigator.clipboard.writeText(SHORT_AI_PROMPT)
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
      const result = await parseSyllabusFile(selectedFile)
      setParseResult(result)
    } catch (err: unknown) {
      setParseResult({
        items: [],
        errors: [(err as Error).message || 'Failed to process file'],
        counts: { topics: 0, subtopics: 0 },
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

  const handleAddSyllabus = async () => {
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
      setImportError((err as Error).message || 'Failed to import syllabus items.')
    } finally {
      setIsImporting(false)
    }
  }

  // Unique papers found in preview
  const papersFound = parseResult?.items
    ? Array.from(new Set(parseResult.items.map((i) => i.paper))).sort()
    : []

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
      aria-labelledby="upload-syllabus-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isImporting) onClose()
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
                id="upload-syllabus-title"
                className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight"
              >
                Upload syllabus
              </h2>
              <p className="text-[14px] text-slate-500 dark:text-slate-400 mt-0.5">
                Download a file, or let an AI make one for you.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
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
                href="/templates/syllabus-example.json"
                download="syllabus-example.json"
                onClick={(e) =>
                  handleDownloadTemplate(
                    e,
                    'syllabus-example.json',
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

              <a
                href="/templates/syllabus-example.csv"
                download="syllabus-example.csv"
                onClick={(e) =>
                  handleDownloadTemplate(
                    e,
                    'syllabus-example.csv',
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
                Attach your syllabus PDF or photo, and the template you downloaded in Step 1, to ChatGPT, Claude, or Gemini. Then paste this prompt. It will give you a file to download.
              </p>

              <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 text-xs sm:text-[13px] font-mono text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap select-all">
                {SHORT_AI_PROMPT}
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

              {/* Drag and drop / file selector box */}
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
                      Accepts downloaded files (.json or .csv)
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

              {/* Valid Preview */}
              {!hasErrors && parseResult && parseResult.items.length > 0 && (
                <div className="space-y-3 p-4 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/5 dark:border-white/10">
                  {/* Summary Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/5 dark:border-white/10">
                    <div className="flex items-center gap-3">
                      <div className="text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Topics: </span>
                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                          {parseResult.counts.topics}
                        </span>
                      </div>
                      <div className="text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Subtopics: </span>
                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                          {parseResult.counts.subtopics}
                        </span>
                      </div>
                    </div>

                    {/* Papers Found */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-slate-400">Papers:</span>
                      {papersFound.map((p) => (
                        <span
                          key={p}
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* First 5 Topics Preview */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      First {Math.min(5, parseResult.items.length)} topics:
                    </div>

                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {parseResult.items.slice(0, 5).map((item, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-white/70 dark:bg-white/5 border border-black/5 dark:border-white/5 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400 shrink-0">
                                {item.paper}
                              </span>
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                {item.subject}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate mt-1">
                              {item.topic}
                            </p>
                          </div>

                          <span className="text-[11px] text-slate-400 shrink-0 whitespace-nowrap mt-1">
                            {item.subtopics?.length || 0} subs
                          </span>
                        </div>
                      ))}
                    </div>

                    {parseResult.items.length > 5 && (
                      <p className="text-[11px] text-slate-400 text-center pt-1 italic">
                        + {parseResult.items.length - 5} more topics in this file
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Import Success Note */}
              {importResult && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5">
                  <Check className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs sm:text-sm font-semibold">
                    Added {importResult.topics_added} topics and{' '}
                    {importResult.subtopics_added} subtopics. Existing items were skipped.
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

              {/* Note under Step 3 */}
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Uploading adds to your syllabus. Topics you already have are skipped, not duplicated.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions - Fixed at Bottom */}
        <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-slate-200/70 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="px-4 py-2.5 rounded-xl text-[14px] font-semibold border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
          >
            {importResult ? 'Close' : 'Cancel'}
          </button>

          {!importResult && (
            <button
              type="button"
              onClick={handleAddSyllabus}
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
                  <span>Adding to syllabus…</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  <span>Add to my syllabus</span>
                </>
              )}
            </button>
          )}
        </div>
      </GlassCard>
    </div>
  )
}
