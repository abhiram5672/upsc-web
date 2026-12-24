import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { extractPdf, linesOfItems, type PdfJsLike, type PdfTextItem } from '../src/lib/quiz/extract-pdf'
import { buildQuiz } from '../src/lib/quiz/build-quiz'

const FIXTURE_DIR = process.env.QUIZ_FIXTURE_DIR || ''

function item(str: string, x: number, y: number, width: number): PdfTextItem {
  return { str, transform: [1, 0, 0, 1, x, y], width }
}

describe('Quiz Layout Detection (Single-Column vs Two-Column)', () => {
  it('reads a single-column page top-to-bottom when lines cross the middle', () => {
    // Even with >= 8 short items on both left and right sides, spanning body lines
    // must prevent a false two-column split.
    const items: PdfTextItem[] = [
      item('Line 1 spans across the centre gutter', 50, 700, 480),
      item('Line 2 left', 50, 680, 100),
      item('Line 2 right', 360, 680, 120),
      item('Line 3 spans across the centre gutter', 50, 660, 480),
      item('Line 4 left', 50, 640, 100),
      item('Line 4 right', 360, 640, 120),
      item('Line 5 spans across the centre gutter', 50, 620, 480),
      item('Line 6 left', 50, 600, 100),
      item('Line 6 right', 360, 600, 120),
      item('Line 7 left', 50, 580, 100),
      item('Line 7 right', 360, 580, 120),
      item('Line 8 left', 50, 560, 100),
      item('Line 8 right', 360, 560, 120),
      item('Line 9 left', 50, 540, 100),
      item('Line 9 right', 360, 540, 120),
      item('Line 10 left', 50, 520, 100),
      item('Line 10 right', 360, 520, 120),
      item('Line 11 left', 50, 500, 100),
      item('Line 11 right', 360, 500, 120),
      item('Line 12 left', 50, 480, 100),
      item('Line 12 right', 360, 480, 120),
    ]

    const lines = linesOfItems(items, 612, 3)
    assert.strictEqual(lines[0], 'Line 1 spans across the centre gutter')
    assert.strictEqual(lines[1], 'Line 2 left Line 2 right')
    assert.strictEqual(lines[2], 'Line 3 spans across the centre gutter')
  })

  it('reads left column before right column when there is a clear empty vertical gutter band', () => {
    const items: PdfTextItem[] = []
    for (let i = 0; i < 10; i++) {
      const y = 700 - i * 20
      items.push(item(`L${i + 1}`, 50, y, 180))
      items.push(item(`R${i + 1}`, 340, y, 180))
    }

    const lines = linesOfItems(items, 612, 3)
    assert.deepStrictEqual(lines.slice(0, 10), [
      'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10',
    ])
    assert.deepStrictEqual(lines.slice(10, 20), [
      'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10',
    ])
  })

  it('parses Daily Planner Day 05 QP (single-column): 25 questions, 4 options each, no warnings, Q1 (d) and Q7 order', async () => {
    const qpPath = FIXTURE_DIR
      ? path.join(FIXTURE_DIR, 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf')
      : ''
    const keyPath = FIXTURE_DIR
      ? path.join(FIXTURE_DIR, 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_KEY.pdf')
      : ''

    assert.ok(
      qpPath && fs.existsSync(qpPath),
      `Missing required fixture DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf in QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'}`
    )
    assert.ok(
      keyPath && fs.existsSync(keyPath),
      `Missing required fixture DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_KEY.pdf in QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'}`
    )

    const [qp, key] = await Promise.all([
      extractPdf(new Uint8Array(fs.readFileSync(qpPath)), {
        fileName: 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf',
        pdfjs: pdfjs as unknown as PdfJsLike,
      }),
      extractPdf(new Uint8Array(fs.readFileSync(keyPath)), {
        fileName: 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_KEY.pdf',
        pdfjs: pdfjs as unknown as PdfJsLike,
      }),
    ])

    const built = buildQuiz({
      questionFiles: [{ name: 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf', lines: qp.lines }],
      keyFiles: [{ name: 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_KEY.pdf', lines: key.lines }],
    })

    assert.strictEqual(built.questions.length, 25, `Expected 25 questions, got ${built.questions.length}`)
    for (const q of built.questions) {
      assert.strictEqual(q.options.length, 4, `Q${q.number} expected 4 options, got ${q.options.length}`)
    }
    assert.strictEqual(
      built.warnings.length,
      0,
      `Expected no warnings, got: ${built.warnings.map((w) => w.message).join('; ')}`
    )

    const q1 = built.questions.find((q) => q.number === 1)
    assert.ok(q1, 'Question 1 missing')
    assert.ok(
      q1.options[3].text.startsWith('They automatically transition'),
      `Expected Q1(d) to start with "They automatically transition", got: ${q1.options[3].text}`
    )

    const q7 = built.questions.find((q) => q.number === 7)
    assert.ok(q7, 'Question 7 missing')
    assert.deepStrictEqual(
      q7.options.map((o) => o.key),
      ['a', 'b', 'c', 'd']
    )
    assert.deepStrictEqual(
      q7.options.map((o) => o.text),
      ['2 and 3 only', '1 and 3 only', '1, 2 and 3', '1 and 2 only']
    )
  })
})
