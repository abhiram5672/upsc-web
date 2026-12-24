import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { extractPdf, type PdfJsLike } from '../src/lib/quiz/extract-pdf'
import { parseAtAGlanceTable, parseKeyText } from '../src/lib/quiz/parse-key'
import { buildQuiz } from '../src/lib/quiz/build-quiz'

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

describe('Quiz Parser: PDF Fixtures', () => {
  const test06QpPath = fixturePath('PTS_-_TEST_06_-_QP.pdf')
  const test06KeyPath = fixturePath('PTS_-_TEST_06__-_KEY.pdf')
  const dpKeyPath = fixturePath('DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_KEY.pdf')
  const dpQpPath = fixturePath('DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf')

  it('parses Test 06 question paper into 100 questions with 4 options each and no warnings', async (t) => {
    if (!test06QpPath) {
      t.skip(`Fixture missing: PTS_-_TEST_06_-_QP.pdf (QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'})`)
      return
    }
    const qp = await loadPdfFixture('PTS_-_TEST_06_-_QP.pdf')
    const built = buildQuiz({
      questionFiles: [{ name: 'PTS_-_TEST_06_-_QP.pdf', lines: qp.lines }],
      keyFiles: test06KeyPath
        ? [
            {
              name: 'PTS_-_TEST_06__-_KEY.pdf',
              lines: (await loadPdfFixture('PTS_-_TEST_06__-_KEY.pdf')).lines,
            },
          ]
        : [],
    })

    if (!test06KeyPath) {
      assert.strictEqual(built.questions.length, 100)
      return
    }

    assert.strictEqual(built.questions.length, 100, `Expected 100 questions, got ${built.questions.length}`)
    for (const q of built.questions) {
      assert.strictEqual(
        q.options.length,
        4,
        `Question ${q.number} expected 4 options, got ${q.options.length}`
      )
    }
    assert.strictEqual(
      built.warnings.length,
      0,
      `Expected no warnings, got: ${built.warnings.map((w) => w.message).join('; ')}`
    )
  })

  it('parses Test 06 key: 100 answers match page 1 table, all 100 have strategy & background, Q4 matches', async (t) => {
    if (!test06QpPath || !test06KeyPath) {
      t.skip(`Fixture missing: Test 06 QP or KEY (QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'})`)
      return
    }
    const [qp, key] = await Promise.all([
      loadPdfFixture('PTS_-_TEST_06_-_QP.pdf'),
      loadPdfFixture('PTS_-_TEST_06__-_KEY.pdf'),
    ])

    const built = buildQuiz({
      questionFiles: [{ name: 'PTS_-_TEST_06_-_QP.pdf', lines: qp.lines }],
      keyFiles: [{ name: 'PTS_-_TEST_06__-_KEY.pdf', lines: key.lines }],
    })

    const table = parseAtAGlanceTable(key.pages[0])
    assert.strictEqual(Object.keys(table).length, 100, 'Expected 100 answers in page 1 table')
    assert.strictEqual(built.summary.answersMatched, 100, 'Expected 100 matched answers')

    for (let i = 1; i <= 100; i++) {
      const q = built.questions.find((item) => item.number === i)
      assert.ok(q, `Missing question ${i}`)
      assert.strictEqual(q.answer, table[i], `Q${i} answer ${q.answer} != page 1 table ${table[i]}`)
      assert.ok(
        q.explanation?.strategy && q.explanation.strategy.trim().length > 0,
        `Q${i} missing non-empty strategy`
      )
      assert.ok(
        q.explanation?.background && q.explanation.background.trim().length > 0,
        `Q${i} missing non-empty background`
      )
    }

    const q4 = built.questions.find((q) => q.number === 4)
    assert.ok(q4, 'Question 4 not found')
    assert.strictEqual(q4.answer, 'A')
    assert.deepStrictEqual(
      q4.options.map((o) => o.text),
      ['1 and 3 only', '2 only', '2 and 3 only', '1, 2 and 3']
    )
  })

  it('parses Test 06 with no key: 100 questions and a "no answer key" warning for each', async (t) => {
    if (!test06QpPath) {
      t.skip(`Fixture missing: PTS_-_TEST_06_-_QP.pdf (QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'})`)
      return
    }
    const qp = await loadPdfFixture('PTS_-_TEST_06_-_QP.pdf')
    const built = buildQuiz({
      questionFiles: [{ name: 'PTS_-_TEST_06_-_QP.pdf', lines: qp.lines }],
      keyFiles: [],
    })

    assert.strictEqual(built.questions.length, 100)
    const noKeyWarnings = built.warnings.filter(
      (w) => w.code === 'NO_ANSWER_KEY' && w.message.toLowerCase().includes('no answer key')
    )
    assert.strictEqual(noKeyWarnings.length, 100)
    for (let i = 1; i <= 100; i++) {
      assert.ok(
        noKeyWarnings.some((w) => w.questionNumber === i),
        `Missing "no answer key" warning for question ${i}`
      )
    }
  })

  it('parses Daily Planner Day 05 key (Format B): 25 exact answers and Q7 statement 2 incorrect', async (t) => {
    if (!dpKeyPath) {
      t.skip(
        `Fixture missing: DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_KEY.pdf (QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'})`
      )
      return
    }
    const dpKey = await loadPdfFixture('DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_KEY.pdf')
    const parsed = parseKeyText(dpKey.lines)

    assert.strictEqual(parsed.format, 'format_b')
    assert.strictEqual(Object.keys(parsed.answers).length, 25)

    const expected = 'a b d b c c a b c c c b d b c a a a d c a a d a c'.split(' ')
    for (let i = 0; i < expected.length; i++) {
      const qNum = i + 1
      assert.strictEqual(
        parsed.answers[qNum]?.toLowerCase(),
        expected[i],
        `Daily Planner Q${qNum}: expected ${expected[i]}, got ${parsed.answers[qNum]}`
      )
    }

    const q7Exp = parsed.explanations[7]
    assert.ok(q7Exp, 'Missing explanation for Daily Planner Q7')
    assert.strictEqual(parsed.answers[7], 'A')
    const stmt2 = q7Exp.verdicts.find((v) => /^statement\s*2$/i.test(v.label))
    assert.ok(stmt2, 'Expected Statement 2 verdict in Q7 explanation')
    assert.strictEqual(stmt2.correct, false, 'Expected Statement 2 in Q7 to be marked incorrect')
  })

  it('parses Daily Planner Day 05 question paper into 25 questions with 4 options each', async () => {
    assert.ok(
      dpQpPath,
      `Missing required fixture DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf in QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'}`
    )
    const qp = await loadPdfFixture('DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf')
    const built = buildQuiz({
      questionFiles: [{ name: 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf', lines: qp.lines }],
      keyFiles: dpKeyPath
        ? [
            {
              name: 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_KEY.pdf',
              lines: (await loadPdfFixture('DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_KEY.pdf')).lines,
            },
          ]
        : [],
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
  })
})
