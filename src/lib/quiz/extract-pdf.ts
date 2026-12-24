import { QUIZ_PARSER_CONFIG } from './config'
import type { ParseProgress } from './types'

export interface PdfTextItem {
  str: string
  transform: number[]
  width?: number
  height?: number
}

interface PositionedRow {
  y: number
  items: Array<{ x: number; y: number; w: number; s: string }>
}

function joinRowItems(items: Array<{ x: number; y: number; w: number; s: string }>): string {
  const sorted = [...items].sort((a, b) => a.x - b.x)
  let out = ''
  let prevEnd: number | null = null

  for (const it of sorted) {
    const text = it.s
    if (!text) continue
    if (
      prevEnd !== null &&
      it.x - prevEnd > 1.5 &&
      out.length > 0 &&
      !out.endsWith(' ') &&
      !text.startsWith(' ')
    ) {
      out += ' '
    }
    out += text
    prevEnd = it.x + it.w
  }

  return out.replace(/\s+/g, ' ').trim()
}

function groupItemsIntoRows(items: PdfTextItem[], yTol: number): string[] {
  if (items.length === 0) return []

  const sorted = [...items].sort((a, b) => {
    const dy = b.transform[5] - a.transform[5]
    if (Math.abs(dy) > 0.01) return dy
    return a.transform[4] - b.transform[4]
  })

  const rows: PositionedRow[] = []

  for (const it of sorted) {
    const x = it.transform[4]
    const y = it.transform[5]
    const w = it.width ?? 0
    const s = it.str

    let matched: PositionedRow | undefined
    for (const row of rows) {
      if (Math.abs(row.y - y) <= yTol) {
        matched = row
        break
      }
    }

    if (!matched) {
      matched = { y, items: [] }
      rows.push(matched)
    }
    matched.items.push({ x, y, w, s })
  }

  rows.sort((a, b) => b.y - a.y)

  return rows
    .map((r) => joinRowItems(r.items))
    .filter((line) => line.length > 0)
}

/**
 * Finds whether a page has a clear empty vertical gutter band separating two
 * columns around the centre of the page (42%–58% of pageWidth).
 * Returns the gutter x position if found, otherwise null.
 */
function findColumnGutter(
  items: PdfTextItem[],
  pageWidth: number,
  yTol: number
): number | null {
  if (pageWidth <= 0 || items.length < 16) return null

  const bandHalf = 6
  const minGutter = pageWidth * 0.42
  const maxGutter = pageWidth * 0.58
  const step = 4

  // Ignore known running header/footer items when checking for an empty gutter band
  const bodyItems = items.filter((it) => !isFurnitureLine(it.str))
  if (bodyItems.length < 16) return null

  let bestGutter: number | null = null
  let bestCrossings = Number.POSITIVE_INFINITY
  let bestCenterDist = Number.POSITIVE_INFINITY
  const mid = pageWidth / 2

  for (let gx = minGutter; gx <= maxGutter; gx += step) {
    let leftCount = 0
    let rightCount = 0
    let crossCount = 0

    for (const it of bodyItems) {
      const x0 = it.transform[4]
      const x1 = x0 + Math.max(0, it.width ?? 0)
      if (x1 <= gx - bandHalf) {
        leftCount++
      } else if (x0 >= gx + bandHalf) {
        rightCount++
      } else {
        crossCount++
      }
    }

    if (leftCount < 8 || rightCount < 8) continue

    const clearRatio = (leftCount + rightCount) / bodyItems.length
    // Most body items must sit clearly on one side with an almost empty gutter band
    const maxAllowedCrossings = Math.max(2, Math.floor(bodyItems.length * 0.04))
    if (crossCount > maxAllowedCrossings || clearRatio < 0.85) continue

    const centerDist = Math.abs(gx - mid)
    if (
      crossCount < bestCrossings ||
      (crossCount === bestCrossings && centerDist < bestCenterDist)
    ) {
      bestGutter = gx
      bestCrossings = crossCount
      bestCenterDist = centerDist
    }
  }

  if (bestGutter === null) return null

  // Confirm both sides actually contain multiple distinct text rows
  const leftBody = bodyItems.filter((it) => it.transform[4] + Math.max(0, it.width ?? 0) <= bestGutter - bandHalf)
  const rightBody = bodyItems.filter((it) => it.transform[4] >= bestGutter + bandHalf)
  const leftRows = groupItemsIntoRows(leftBody, yTol)
  const rightRows = groupItemsIntoRows(rightBody, yTol)
  if (leftRows.length < 3 || rightRows.length < 3) return null

  return bestGutter
}

/**
 * Converts pdf.js text items from a single page into ordered text lines.
 * - Groups items into lines by y position (tolerance ~3 units).
 * - Splits into two columns ONLY when most body text sits clearly on one side
 *   of an empty vertical gutter band; otherwise reads top to bottom as one column.
 */
export function linesOfItems(
  items: PdfTextItem[],
  pageWidth: number,
  yTol: number = QUIZ_PARSER_CONFIG.yTolerance
): string[] {
  const usable = items.filter(
    (it) =>
      it &&
      typeof it.str === 'string' &&
      it.str.trim().length > 0 &&
      Array.isArray(it.transform) &&
      it.transform.length >= 6
  )

  if (usable.length === 0) return []

  const gutter = findColumnGutter(usable, pageWidth, yTol)

  if (gutter !== null) {
    const bandHalf = 6
    const spanning: PdfTextItem[] = []
    const left: PdfTextItem[] = []
    const right: PdfTextItem[] = []

    for (const it of usable) {
      const x0 = it.transform[4]
      const x1 = x0 + Math.max(0, it.width ?? 0)

      if (x0 < gutter - bandHalf && x1 > gutter + bandHalf) {
        spanning.push(it)
      } else if ((x0 + x1) / 2 < gutter) {
        left.push(it)
      } else {
        right.push(it)
      }
    }

    return [
      ...groupItemsIntoRows(spanning, yTol),
      ...groupItemsIntoRows(left, yTol),
      ...groupItemsIntoRows(right, yTol),
    ]
  }

  return groupItemsIntoRows(usable, yTol)
}

/**
 * Lines that represent real question/option/answer/explanation structure and
 * MUST NEVER be removed by repeated-line furniture stripping.
 */
const PROTECTED_CONTENT_PATTERNS: readonly RegExp[] = [
  /^\s*\([a-e]\)/i,
  /^\s*(?:Q\s*)?\d{1,3}\s*[.)]\s+/i,
  /^\s*Answer\s*:/i,
  /^\s*Question\s+No\.?\s*:/i,
  /^\s*Detailed\s+answer\s+key\s*:/i,
  /^\s*Solving\s+Route\s*:/i,
  /^\s*Source[s]?\s*:/i,
  /^\s*S\s?O\s?U\s?R\s?C\s?E\s?S\b/i,
  /^\s*(?:PYQ\s+LINK|STRATEGY|BACKGROUND)\b/i,
  /^[•\-*✓✕✗×✔✘]?\s*(?:Option|Statement|Item|Pair|Row|Measure)\b/i,
  /^\s*(?:Which\s+of\s+the\s+statements|How\s+many\s+of\s+the|Select\s+the\s+correct|Consider\s+the\s+following)/i,
  /^\s*(?:correct|incorrect)\?\s*$/i,
  /^\s*is\/are\s+correct\?\s*$/i,
  /^\s*are\s+correct\?\s*$/i,
  /^\s*(?:Both\s+\d+\s+and\s+\d+|Neither\s+\d+\s+nor\s+\d+|Only\s+one|Only\s+two|Only\s+three|All\s+three|All\s+four|None)\b/i,
]

function isProtectedContentLine(line: string): boolean {
  return PROTECTED_CONTENT_PATTERNS.some((re) => re.test(line))
}

/**
 * Checks whether a single line matches publisher-specific furniture patterns.
 */
export function isFurnitureLine(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed) return true
  if (isProtectedContentLine(trimmed)) return false
  return QUIZ_PARSER_CONFIG.furniturePatterns.some((re) => re.test(trimmed))
}

/**
 * Removes repeated running headers/footers (lines appearing on at least 5 pages
 * and under 80 characters) as well as publisher-specific furniture patterns.
 * Never strips protected quiz content lines (options, questions, answers, stems).
 */
export function removeRepeatedFurniture(
  pages: string[][],
  minPages: number = QUIZ_PARSER_CONFIG.minRepeatedLinePages,
  maxLength: number = QUIZ_PARSER_CONFIG.maxRepeatedLineLength
): string[] {
  const pagePresenceCount = new Map<string, number>()

  for (const pageLines of pages) {
    const uniqueOnPage = new Set<string>()
    for (const rawLine of pageLines) {
      const normalized = rawLine.trim().replace(/\s+/g, ' ')
      if (
        normalized.length > 0 &&
        normalized.length < maxLength &&
        !isProtectedContentLine(normalized)
      ) {
        uniqueOnPage.add(normalized)
      }
    }
    for (const line of uniqueOnPage) {
      pagePresenceCount.set(line, (pagePresenceCount.get(line) ?? 0) + 1)
    }
  }

  const repeated = new Set<string>()
  for (const [line, count] of pagePresenceCount.entries()) {
    if (count >= minPages) {
      repeated.add(line)
    }
  }

  const output: string[] = []
  for (const pageLines of pages) {
    for (const rawLine of pageLines) {
      const line = rawLine.trim()
      if (!line) continue
      const normalized = line.replace(/\s+/g, ' ')
      if (!isProtectedContentLine(normalized) && repeated.has(normalized)) continue
      if (isFurnitureLine(line)) continue
      output.push(line)
    }
  }

  return output
}

export interface PdfJsLike {
  GlobalWorkerOptions?: { workerSrc: string }
  getDocument: (params: Record<string, unknown>) => {
    promise: Promise<{
      numPages: number
      getPage: (pageNumber: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number }
        getTextContent: () => Promise<{ items: unknown[] }>
      }>
      destroy?: () => Promise<void> | void
    }>
  }
}

let browserPdfjsPromise: Promise<PdfJsLike> | null = null

async function loadBrowserPdfjs(): Promise<PdfJsLike> {
  if (!browserPdfjsPromise) {
    browserPdfjsPromise = (async () => {
      const pdfjs = (await import('pdfjs-dist')) as unknown as PdfJsLike
      if (typeof window !== 'undefined' && pdfjs.GlobalWorkerOptions) {
        // Bundled locally by Next.js — never loaded from a CDN.
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString()
      }
      return pdfjs
    })()
  }
  return browserPdfjsPromise
}

export interface ExtractPdfResult {
  pages: string[][]
  lines: string[]
  pageCount: number
}

/**
 * Extracts clean, column-ordered text lines from a PDF byte buffer.
 * - Uses pdfjs-dist in the browser with its Next.js-bundled worker.
 * - Node.js tests can inject `pdfjs-dist/legacy/build/pdf.mjs`.
 * - Never throws raw library internals; throws user-friendly Error messages.
 */
export async function extractPdf(
  bytes: Uint8Array,
  options?: {
    fileName?: string
    onProgress?: (progress: ParseProgress) => void
    pdfjs?: PdfJsLike
    yTolerance?: number
  }
): Promise<ExtractPdfResult> {
  if (!bytes || bytes.byteLength === 0) {
    throw new Error('This PDF file is empty. Please choose a valid PDF.')
  }

  const fileName = options?.fileName ?? 'document.pdf'
  const pdfjs = options?.pdfjs ?? (await loadBrowserPdfjs())

  let doc: Awaited<ReturnType<PdfJsLike['getDocument']>['promise']> | null = null
  try {
    const task = pdfjs.getDocument({
      data: bytes.slice(), // copy so worker transfer doesn't detach caller's buffer
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    })
    doc = await task.promise
  } catch {
    throw new Error(
      `Could not open "${fileName}". The file appears to be corrupted or is not a valid PDF.`
    )
  }

  try {
    const pageCount = doc.numPages
    const pages: string[][] = []

    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      if (options?.onProgress) {
        options.onProgress({
          fileName,
          currentPage: pageNum,
          totalPages: pageCount,
          message: `Reading page ${pageNum} of ${pageCount}`,
        })
      }

      const page = await doc.getPage(pageNum)
      const viewport = page.getViewport({ scale: 1 })
      const content = await page.getTextContent()
      const items = (content.items ?? []).filter(
        (it): it is PdfTextItem =>
          it !== null &&
          typeof it === 'object' &&
          'str' in it &&
          'transform' in it &&
          typeof (it as PdfTextItem).str === 'string' &&
          Array.isArray((it as PdfTextItem).transform)
      )

      pages.push(linesOfItems(items, viewport.width, options?.yTolerance))

      // Yield to browser event loop periodically so progress UI stays responsive on large PDFs
      if (typeof window !== 'undefined' && pageNum % 5 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0))
      }
    }

    const lines = removeRepeatedFurniture(pages)
    return { pages, lines, pageCount }
  } catch {
    throw new Error(
      `Could not read pages from "${fileName}". The PDF may be damaged or password-protected.`
    )
  } finally {
    try {
      await doc?.destroy?.()
    } catch {
      // ignore cleanup error
    }
  }
}
