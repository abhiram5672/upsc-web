import { QUIZ_PARSER_CONFIG } from './config'
import { extractPdf } from './extract-pdf'
import type { ParseProgress, QuizWarning } from './types'
import type { QuizInputFile } from './build-quiz'

export const PASTED_QUESTIONS_FILE_NAME = 'Pasted questions'
export const PASTED_KEY_FILE_NAME = 'Pasted answer key'

export interface UploadedFileLike {
  name: string
  size: number
  type?: string
}

/**
 * Checks whether a file is a supported PDF or TXT file (by extension or text/plain MIME type).
 */
export function isSupportedQuizFile(fileName: string, fileType?: string): boolean {
  if (fileType && fileType.toLowerCase().startsWith('text/plain')) {
    return true
  }
  const lower = fileName.toLowerCase()
  return QUIZ_PARSER_CONFIG.allowedExtensions.some((ext) => lower.endsWith(ext))
}

/**
 * Checks file size against the 60 MB limit before reading.
 */
export function validateQuizFile(file: UploadedFileLike): QuizWarning | null {
  if (!isSupportedQuizFile(file.name, file.type)) {
    return {
      code: 'UNSUPPORTED_FILE',
      fileName: file.name,
      level: 'error',
      message: `"${file.name}" is not supported. Please choose a PDF or TXT file.`,
    }
  }

  if (file.size === 0) {
    return {
      code: 'EMPTY_FILE',
      fileName: file.name,
      level: 'error',
      message: `"${file.name}" is empty.`,
    }
  }

  if (file.size > QUIZ_PARSER_CONFIG.maxFileSizeBytes) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1)
    return {
      code: 'FILE_TOO_LARGE',
      fileName: file.name,
      level: 'error',
      message: `"${file.name}" is ${sizeMb} MB, which exceeds the ${QUIZ_PARSER_CONFIG.maxFileSizeLabel} limit.`,
    }
  }

  return null
}

/**
 * Converts pasted plain text into a TXT File object ("Pasted questions" or "Pasted answer key")
 * with exact byte length as size. Returns "Nothing to add" for empty/whitespace-only text and
 * enforces the same 60 MB limit as uploaded files.
 */
export function createPastedTextFile(
  text: string,
  kind: 'questions' | 'key'
): { file: File | null; warning: QuizWarning | null } {
  const name = kind === 'questions' ? PASTED_QUESTIONS_FILE_NAME : PASTED_KEY_FILE_NAME

  if (!text || text.trim().length === 0) {
    return {
      file: null,
      warning: {
        code: 'EMPTY_FILE',
        fileName: name,
        level: 'info',
        message: 'Nothing to add',
      },
    }
  }

  const size = new TextEncoder().encode(text).byteLength
  const sizeWarning = validateQuizFile({ name, size, type: 'text/plain' })
  if (sizeWarning) {
    return { file: null, warning: sizeWarning }
  }

  const file = new File([text], name, { type: 'text/plain' })
  return { file, warning: null }
}

/**
 * Adds newly selected files to an existing list without replacing it.
 * Skips duplicates when both name and size match.
 */
export function mergeUploadedFiles<T extends UploadedFileLike>(
  existing: T[],
  incoming: T[]
): {
  files: T[]
  skipped: T[]
  warnings: QuizWarning[]
} {
  const files = [...existing]
  const skipped: T[] = []
  const warnings: QuizWarning[] = []
  const seen = new Set(existing.map((f) => `${f.name}::${f.size}`))

  for (const file of incoming) {
    const key = `${file.name}::${file.size}`
    if (seen.has(key)) {
      skipped.push(file)
      warnings.push({
        code: 'DUPLICATE_FILE',
        fileName: file.name,
        level: 'info',
        message: `Skipped duplicate file "${file.name}".`,
      })
      continue
    }

    const validationError = validateQuizFile(file)
    if (validationError) {
      warnings.push(validationError)
      continue
    }

    seen.add(key)
    files.push(file)
  }

  return { files, skipped, warnings }
}

/**
 * Reads a single PDF or TXT File in the browser only (never uploads to server).
 */
export async function readQuizFile(
  file: File,
  onProgress?: (progress: ParseProgress) => void
): Promise<QuizInputFile> {
  const validationError = validateQuizFile(file)
  if (validationError) {
    throw new Error(validationError.message)
  }

  const isPlainText =
    file.name.toLowerCase().endsWith('.txt') ||
    (file.type && file.type.toLowerCase().startsWith('text/plain'))

  if (isPlainText) {
    onProgress?.({
      fileName: file.name,
      currentPage: 1,
      totalPages: 1,
      message: `Reading text file ${file.name}`,
    })
    const text = await file.text()
    const lines = text.split(/\r?\n/)
    return { name: file.name, lines }
  }

  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  const extracted = await extractPdf(bytes, {
    fileName: file.name,
    onProgress,
  })
  return { name: file.name, lines: extracted.lines }
}

/**
 * Formats byte count into a human-friendly string (e.g. "730 KB", "37.9 MB").
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
