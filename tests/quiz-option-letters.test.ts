import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { extractPdf, type PdfJsLike } from '../src/lib/quiz/extract-pdf'
import { parseQuestions } from '../src/lib/quiz/parse-questions'

const SAMPLE_UPPER_DOT = `Q1. Arrange in ascending order of distance.
1. Parsec
2. Astronomical Unit
3. Light year
4. Kilometre
A. 4–2–3–1
B. 4–3–2–1
C. 2–4–3–1
D. 4–2–1–3
Q2. Consider the following statements.
1. The value of one AU changes throughout the year.
2. Earth is closest to the Sun in January.
3. Earth's axial tilt is primarily responsible for seasons.
Which are correct?
A. 1 and 2 only
B. 2 and 3 only
C. 1 and 3 only
D. All three`

const SAMPLE_LOWER_PAREN = SAMPLE_UPPER_DOT
  .replace(/^A\. /gm, 'a) ')
  .replace(/^B\. /gm, 'b) ')
  .replace(/^C\. /gm, 'c) ')
  .replace(/^D\. /gm, 'd) ')

const SAMPLE_UPPER_PAREN = SAMPLE_UPPER_DOT
  .replace(/^A\. /gm, 'A) ')
  .replace(/^B\. /gm, 'B) ')
  .replace(/^C\. /gm, 'C) ')
  .replace(/^D\. /gm, 'D) ')

const FIXTURE_DIR = process.env.QUIZ_FIXTURE_DIR || ''

function fixturePath(fileName: string): string | null {
  if (!FIXTURE_DIR) return null
  const full = path.join(FIXTURE_DIR, fileName)
  return fs.existsSync(full) ? full : null
}

async function loadPdfFixture(fileName: string) {
  const full = fixturePath(fileName)
  assert.ok(full, `Missing fixture ${fileName}`)
  const data = new Uint8Array(fs.readFileSync(full))
  return extractPdf(data, { fileName, pdfjs: pdfjs as unknown as PdfJsLike })
}

describe('Quiz Parser: Option Letter Formats', () => {
  it('parses Q1/Q2 with capital A.–D. option markers and numbered statements without warnings', () => {
    const { questions, warnings } = parseQuestions(SAMPLE_UPPER_DOT.split('\n'))

    assert.strictEqual(questions.length, 2)
    assert.strictEqual(warnings.length, 0)

    for (const q of questions) {
      assert.strictEqual(q.options.length, 4)
      assert.deepStrictEqual(
        q.options.map((o) => o.key),
        ['a', 'b', 'c', 'd']
      )
    }

    assert.deepStrictEqual(
      questions[0].options.map((o) => o.text),
      ['4–2–3–1', '4–3–2–1', '2–4–3–1', '4–2–1–3']
    )

    assert.strictEqual(questions[1].number, 2)
    assert.ok(questions[1].text.includes('1. The value of one AU changes throughout the year.'))
    assert.ok(questions[1].text.includes('2. Earth is closest to the Sun in January.'))
    assert.ok(questions[1].text.includes("3. Earth's axial tilt is primarily responsible for seasons."))
    assert.deepStrictEqual(
      questions[1].options.map((o) => o.text),
      ['1 and 2 only', '2 and 3 only', '1 and 3 only', 'All three']
    )
  })

  it('gives the same result with "a)" style options', () => {
    const upperDot = parseQuestions(SAMPLE_UPPER_DOT.split('\n'))
    const lowerParen = parseQuestions(SAMPLE_LOWER_PAREN.split('\n'))

    assert.strictEqual(lowerParen.warnings.length, 0)
    assert.deepStrictEqual(lowerParen.questions, upperDot.questions)
  })

  it('gives the same result with "A)" style options', () => {
    const upperDot = parseQuestions(SAMPLE_UPPER_DOT.split('\n'))
    const upperParen = parseQuestions(SAMPLE_UPPER_PAREN.split('\n'))

    assert.strictEqual(upperParen.warnings.length, 0)
    assert.deepStrictEqual(upperParen.questions, upperDot.questions)
  })

  it('keeps first option style when markers are mixed and emits a warning', () => {
    const mixed = [
      'Q1. First question?',
      'A. Alpha',
      'B. Beta',
      'C. Gamma',
      'D. Delta',
      'Q2. Second question?',
      '(a) One',
      '(b) Two',
      '(c) Three',
      '(d) Four',
    ]

    const { questions, warnings } = parseQuestions(mixed)

    assert.strictEqual(questions.length, 1)
    assert.strictEqual(questions[0].number, 1)
    assert.deepStrictEqual(
      questions[0].options.map((o) => o.text),
      ['Alpha', 'Beta', 'Gamma', 'Delta']
    )
    assert.ok(
      warnings.some((w) => /mixed option markers/i.test(w) && w.includes('"A."') && w.includes('"(a)"')),
      `Expected mixed option marker warning, got: ${warnings.join('; ')}`
    )
  })

  it('still parses Test 06 and Day 05 PDF fixtures into 100 and 25 questions with 4 options each', async (t) => {
    const test06QpPath = fixturePath('PTS_-_TEST_06_-_QP.pdf')
    const dpQpPath = fixturePath('DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf')
    if (!test06QpPath || !dpQpPath) {
      t.skip(`Fixture missing in QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'}`)
      return
    }

    const [test06Qp, dpQp] = await Promise.all([
      loadPdfFixture('PTS_-_TEST_06_-_QP.pdf'),
      loadPdfFixture('DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf'),
    ])

    const t06 = parseQuestions(test06Qp.lines)
    assert.strictEqual(t06.questions.length, 100)
    for (const q of t06.questions) {
      assert.strictEqual(q.options.length, 4, `Test 06 Q${q.number} expected 4 options, got ${q.options.length}`)
    }
    assert.strictEqual(t06.warnings.length, 0, `Test 06 warnings: ${t06.warnings.join('; ')}`)

    const d05 = parseQuestions(dpQp.lines)
    assert.strictEqual(d05.questions.length, 25)
    for (const q of d05.questions) {
      assert.strictEqual(q.options.length, 4, `Day 05 Q${q.number} expected 4 options, got ${q.options.length}`)
    }
    assert.strictEqual(d05.warnings.length, 0, `Day 05 warnings: ${d05.warnings.join('; ')}`)
  })
})
