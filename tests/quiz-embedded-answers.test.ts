import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { extractPdf, type PdfJsLike } from '../src/lib/quiz/extract-pdf'
import { buildQuiz, splitQuestionAndAnswerSection } from '../src/lib/quiz/build-quiz'

const FIXTURE_DIR = process.env.QUIZ_FIXTURE_DIR || ''

describe('Try Again: Embedded Answers Inside Question File', () => {
  it('parses a 3-question file with a trailing "N ANSWER X" block cleanly without leaking answer text into stems/options', () => {
    const lines = [
      '1. Which institution publishes the World Economic Outlook?',
      '(a) World Bank',
      '(b) International Monetary Fund',
      '(c) World Trade Organization',
      '(d) Bank for International Settlements',
      '2. Which Article deals with Equality before Law?',
      '(a) Article 12',
      '(b) Article 13',
      '(c) Article 14',
      '(d) Article 15',
      '3. Which river originates near Amarkantak?',
      '(a) Godavari',
      '(b) Krishna',
      '(c) Narmada',
      '(d) Kaveri',
      '1 ANSWER B IMF World Economic Outlook EASY',
      'STRATEGY',
      'WEO is published twice a year by the IMF.',
      'BACKGROUND',
      'World Economic Outlook tracks global growth projections.',
      '2 ANSWER C Fundamental Rights MEDIUM',
      'STRATEGY',
      'Article 14 guarantees equality before law.',
      'BACKGROUND',
      'Part III of the Constitution covers Articles 12 to 35.',
      '3 ANSWER C Indian Drainage Systems EASY',
      'STRATEGY',
      'Narmada rises from Amarkantak plateau.',
      'BACKGROUND',
      'It flows westward into the Arabian Sea.',
    ]

    const split = splitQuestionAndAnswerSection(lines)
    assert.strictEqual(split.format, 'format_a')
    assert.ok(split.answerSection.startsWith('1 ANSWER B'))
    assert.ok(!split.questionText.includes('ANSWER'))

    const built = buildQuiz({
      questionFiles: [{ name: 'test-with-format-a.pdf', lines }],
      keyFiles: [],
    })

    assert.strictEqual(built.questions.length, 3)
    assert.strictEqual(built.summary.answersMatched, 3)
    assert.strictEqual(built.summary.keyFormat, 'format_a')
    assert.deepStrictEqual(
      built.questions.map((q) => q.answer),
      ['B', 'C', 'C']
    )

    for (const q of built.questions) {
      assert.strictEqual(q.options.length, 4)
      assert.ok(!q.text.includes('ANSWER'))
      assert.ok(!q.text.includes('STRATEGY'))
      assert.ok(!q.text.includes('BACKGROUND'))
      for (const opt of q.options) {
        assert.ok(!opt.text.includes('ANSWER'))
        assert.ok(!opt.text.includes('STRATEGY'))
        assert.ok(!opt.text.includes('BACKGROUND'))
      }
      assert.ok(q.explanation?.strategy && q.explanation.strategy.length > 0)
      assert.ok(q.explanation?.background && q.explanation.background.length > 0)
    }

    assert.ok(
      built.warnings.some((w) => w.message === 'Answers found inside this file and used.')
    )
  })

  it('parses a question file with a trailing "Question No.: N ... Answer: (x)" block cleanly', () => {
    const lines = [
      'Q1. Consider fiscal deficit indicators:',
      '(a) Revenue deficit minus grants',
      '(b) Total expenditure minus total receipts excluding borrowings',
      '(c) Primary deficit plus subsidies',
      '(d) Capital receipts minus interest payments',
      'Q2. What is the statutory reserve kept as cash with the RBI?',
      '(a) SLR',
      '(b) CRR',
      '(c) Repo Rate',
      '(d) Bank Rate',
      'Question No.: 1',
      'Microtopic: Fiscal Policy',
      'Answer: (b)',
      'Solving Route: Recall the standard Budget definition of fiscal deficit.',
      'Detailed answer key:',
      'Option (b) is CORRECT. Fiscal deficit measures borrowing requirement.',
      'Option (a) is INCORRECT. That refers to effective revenue deficit.',
      'Source: NCERT Macroeconomics',
      'Question No.: 2',
      'Microtopic: Monetary Policy',
      'Answer: (b)',
      'Detailed answer key:',
      'Option (b) is CORRECT. Cash Reserve Ratio is held in cash with RBI.',
      'Source: RBI Handbook',
    ]

    const split = splitQuestionAndAnswerSection(lines)
    assert.strictEqual(split.format, 'format_b')
    assert.ok(split.answerSection.startsWith('Question No.: 1'))
    assert.ok(!split.questionText.includes('Question No.:'))
    assert.ok(!split.questionText.includes('Detailed answer key'))

    const built = buildQuiz({
      questionFiles: [{ name: 'dp-combined.pdf', lines }],
      keyFiles: [],
    })

    assert.strictEqual(built.questions.length, 2)
    assert.strictEqual(built.summary.answersMatched, 2)
    assert.strictEqual(built.summary.keyFormat, 'format_b')
    assert.deepStrictEqual(
      built.questions.map((q) => q.answer),
      ['B', 'B']
    )

    for (const q of built.questions) {
      assert.strictEqual(q.options.length, 4)
      assert.ok(!q.text.includes('Question No.:'))
      assert.ok(!q.text.includes('Answer: (b)'))
      assert.ok(!q.text.includes('Detailed answer key'))
      for (const opt of q.options) {
        assert.ok(!opt.text.includes('Question No.:'))
        assert.ok(!opt.text.includes('Answer:'))
        assert.ok(!opt.text.includes('Detailed answer key'))
        assert.ok(!opt.text.includes('Source:'))
      }
    }

    assert.ok(
      built.warnings.some((w) => w.message === 'Answers found inside this file and used.')
    )
  })

  it('keeps inline "Answer: (b)" files working without splitting or extra warnings', () => {
    const lines = [
      '1. Capital of France?',
      '(a) Berlin',
      '(b) Paris',
      '(c) Madrid',
      '(d) Rome',
      'Answer: (b)',
    ]

    const split = splitQuestionAndAnswerSection(lines)
    assert.strictEqual(split.format, 'none')
    assert.strictEqual(split.answerSection, '')

    const built = buildQuiz({
      questionFiles: [{ name: 'inline.txt', lines }],
      keyFiles: [],
    })

    assert.strictEqual(built.questions.length, 1)
    assert.strictEqual(built.questions[0].answer, 'B')
    assert.strictEqual(built.warnings.length, 0)
  })

  it('lets an uploaded answer key win and ignores embedded answers inside the question file', () => {
    const questionLines = [
      '1. First question?',
      '(a) Opt A',
      '(b) Opt B',
      '(c) Opt C',
      '(d) Opt D',
      '2. Second question?',
      '(a) Opt A',
      '(b) Opt B',
      '(c) Opt C',
      '(d) Opt D',
      '3. Third question?',
      '(a) Opt A',
      '(b) Opt B',
      '(c) Opt C',
      '(d) Opt D',
      '1 ANSWER A Topic 1',
      '2 ANSWER A Topic 2',
      '3 ANSWER A Topic 3',
    ]

    const uploadedKeyLines = ['Answer Key', '1. B', '2. C', '3. D']

    const built = buildQuiz({
      questionFiles: [{ name: 'qp-with-key.pdf', lines: questionLines }],
      keyFiles: [{ name: 'uploaded-key.txt', lines: uploadedKeyLines }],
    })

    assert.strictEqual(built.questions.length, 3)
    assert.deepStrictEqual(
      built.questions.map((q) => q.answer),
      ['B', 'C', 'D']
    )
    assert.ok(
      built.warnings.some(
        (w) =>
          w.message ===
          'Answers inside the question file were ignored because an answer key was uploaded.'
      )
    )
    assert.ok(
      !built.warnings.some((w) => w.message === 'Answers found inside this file and used.')
    )
  })

  it('keeps question-only files with no embedded answers and no key in the no-answer-key state without "no answer found" warnings', () => {
    const lines = [
      '1. Question one?',
      '(a) One',
      '(b) Two',
      '(c) Three',
      '(d) Four',
      '2. Question two?',
      '(a) One',
      '(b) Two',
      '(c) Three',
      '(d) Four',
    ]

    const built = buildQuiz({
      questionFiles: [{ name: 'questions-only.txt', lines }],
      keyFiles: [],
    })

    assert.strictEqual(built.questions.length, 2)
    assert.strictEqual(built.summary.answersMatched, 0)
    assert.strictEqual(built.summary.keyFormat, 'none')
    assert.ok(built.questions.every((q) => q.answer === null))
    assert.ok(
      !built.warnings.some((w) => w.message.toLowerCase().includes('no answer found'))
    )
  })

  it('reports answers-only files dropped into the question box as wrong-box errors', () => {
    const formatAOnly = ['1 ANSWER A', '2 ANSWER B', '3 ANSWER C']
    const builtA = buildQuiz({
      questionFiles: [{ name: 'only-format-a.pdf', lines: formatAOnly }],
      keyFiles: [],
    })
    assert.strictEqual(builtA.questions.length, 0)
    assert.ok(builtA.warnings.some((w) => w.code === 'WRONG_BOX_KEY_IN_QP'))

    const formatBOnly = [
      'Question No.: 1',
      'Answer: (a)',
      'Question No.: 2',
      'Answer: (c)',
    ]
    const builtB = buildQuiz({
      questionFiles: [{ name: 'only-format-b.pdf', lines: formatBOnly }],
      keyFiles: [],
    })
    assert.strictEqual(builtB.questions.length, 0)
    assert.ok(builtB.warnings.some((w) => w.code === 'WRONG_BOX_KEY_IN_QP'))
  })

  it('extracts Test 06 QP as 100 questions with 0 embedded answers', async (t) => {
    const qpPath = FIXTURE_DIR ? path.join(FIXTURE_DIR, 'PTS_-_TEST_06_-_QP.pdf') : ''
    if (!qpPath || !fs.existsSync(qpPath)) {
      t.skip(`Fixture missing: PTS_-_TEST_06_-_QP.pdf (QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'})`)
      return
    }

    const qp = await extractPdf(new Uint8Array(fs.readFileSync(qpPath)), {
      fileName: 'PTS_-_TEST_06_-_QP.pdf',
      pdfjs: pdfjs as unknown as PdfJsLike,
    })

    const split = splitQuestionAndAnswerSection(qp.lines)
    assert.strictEqual(split.format, 'none')
    assert.strictEqual(split.answerSection, '')

    const built = buildQuiz({
      questionFiles: [{ name: 'PTS_-_TEST_06_-_QP.pdf', lines: qp.lines }],
      keyFiles: [],
    })

    assert.strictEqual(built.questions.length, 100)
    assert.strictEqual(built.summary.answersMatched, 0)
  })

  it('extracts Daily Planner Day 05 QP as 25 questions with 0 embedded answers', async (t) => {
    const qpPath = FIXTURE_DIR
      ? path.join(FIXTURE_DIR, 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf')
      : ''
    if (!qpPath || !fs.existsSync(qpPath)) {
      t.skip(
        `Fixture missing: DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf (QUIZ_FIXTURE_DIR=${FIXTURE_DIR || 'unset'})`
      )
      return
    }

    const qp = await extractPdf(new Uint8Array(fs.readFileSync(qpPath)), {
      fileName: 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf',
      pdfjs: pdfjs as unknown as PdfJsLike,
    })

    const split = splitQuestionAndAnswerSection(qp.lines)
    assert.strictEqual(split.format, 'none')
    assert.strictEqual(split.answerSection, '')

    const built = buildQuiz({
      questionFiles: [{ name: 'DAILY_PLANNER_-_ECONOMY_-_DAY_05_-_QP.pdf', lines: qp.lines }],
      keyFiles: [],
    })

    assert.strictEqual(built.questions.length, 25)
    assert.strictEqual(built.summary.answersMatched, 0)
  })
})
