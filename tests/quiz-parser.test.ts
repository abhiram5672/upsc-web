import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { extractPdf, removeRepeatedFurniture, type PdfJsLike } from '../src/lib/quiz/extract-pdf'
import { parseQuestions } from '../src/lib/quiz/parse-questions'
import { parseKeyText } from '../src/lib/quiz/parse-key'
import {
  buildQuiz,
  buildReviewItems,
  computeQuizScore,
  filterReviewItems,
} from '../src/lib/quiz/build-quiz'
import { mergeUploadedFiles, validateQuizFile } from '../src/lib/quiz/client-files'
import { QUIZ_PARSER_CONFIG } from '../src/lib/quiz/config'

describe('Quiz Parser: Unit Logic & Edge Cases', () => {
  it('parses a plain text question with inline "Answer: (b)"', () => {
    const text = [
      '1. Capital of France?',
      '(a) Berlin',
      '(b) Paris',
      '(c) Madrid',
      '(d) Rome',
      'Answer: (b)',
    ]

    const built = buildQuiz({
      questionFiles: [{ name: 'sample.txt', lines: text }],
      keyFiles: [],
    })

    assert.strictEqual(built.questions.length, 1)
    assert.strictEqual(built.questions[0].number, 1)
    assert.strictEqual(built.questions[0].text, 'Capital of France?')
    assert.strictEqual(built.questions[0].options.length, 4)
    assert.strictEqual(built.questions[0].options[1].text, 'Paris')
    assert.strictEqual(built.questions[0].answer, 'B')
    assert.strictEqual(built.warnings.length, 0)
  })

  it('parses plain text answer keys in "1. A", "2-B", "3) C" forms', () => {
    const parsed = parseKeyText([
      'Answer Key',
      '1. A',
      '2-B',
      '3) C',
      '4. (d)',
    ])
    assert.strictEqual(parsed.format, 'plain')
    assert.deepStrictEqual(parsed.answers, { 1: 'A', 2: 'B', 3: 'C', 4: 'D' })
  })

  it('does not treat an ordinary sentence starting with "answers" as a key header', () => {
    const headerRe = QUIZ_PARSER_CONFIG.sectionMarkers.keySectionHeader
    assert.strictEqual(headerRe.test('Answer Key'), true)
    assert.strictEqual(headerRe.test('Answers:'), true)
    assert.strictEqual(headerRe.test('Answers - Set A'), true)
    assert.strictEqual(
      headerRe.test('answers must be written in black ink only.'),
      false
    )
    assert.strictEqual(
      headerRe.test('Answers are expected to be concise and factual.'),
      false
    )
  })

  it('keeps numbered statements inside a question without splitting into new questions', () => {
    const lines = [
      '1. Consider the following statements:',
      '1. First statement text.',
      '2. Second statement text.',
      '(a) 1 only',
      '(b) 2 only',
      '(c) Both 1 and 2',
      '(d) Neither 1 nor 2',
      '2. Next question?',
      '(a) One',
      '(b) Two',
      '(c) Three',
      '(d) Four',
    ]

    const { questions, warnings } = parseQuestions(lines)
    assert.strictEqual(questions.length, 2)
    assert.strictEqual(warnings.length, 0)
    assert.ok(questions[0].text.includes('1. First statement text.'))
    assert.ok(questions[0].text.includes('2. Second statement text.'))
  })

  it('keeps questions with fewer than 4 options and emits a warning', () => {
    const lines = [
      '1. Only two options?',
      '(a) Yes',
      '(b) No',
      '(c) Wait',
      '(d) Skip',
      '2. Three options here?',
      '(a) Alpha',
      '(b) Beta',
      '(c) Gamma',
    ]
    const { questions, warnings } = parseQuestions(lines)
    assert.strictEqual(questions.length, 2)
    assert.strictEqual(questions[1].options.length, 3)
    assert.ok(warnings.some((w) => w.includes('Question 2') && w.includes('3')))
  })

  it('handles corrupt PDF bytes with a friendly error and no crash', async () => {
    const corruptBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x00, 0xff, 0x01])
    await assert.rejects(
      () =>
        extractPdf(corruptBytes, {
          fileName: 'broken.pdf',
          pdfjs: pdfjs as unknown as PdfJsLike,
        }),
      (err: unknown) => {
        assert.ok(err instanceof Error)
        assert.ok(
          err.message.toLowerCase().includes('corrupted') ||
            err.message.toLowerCase().includes('not a valid pdf'),
          `Expected friendly corrupt file error, got: ${err.message}`
        )
        return true
      }
    )
  })

  it('stores XSS/injection payloads as plain text without modifying or executing', () => {
    const payload = '<script>alert(1)</script>'
    const lines = [
      '1. Which option is safe?',
      `(a) ${payload}`,
      '(b) Plain text',
      '(c) Another option',
      '(d) Last option',
      'Answer: (a)',
    ]

    const built = buildQuiz({
      questionFiles: [{ name: 'xss.txt', lines }],
      keyFiles: [],
    })

    assert.strictEqual(built.questions.length, 1)
    assert.strictEqual(built.questions[0].options[0].text, payload)
    assert.strictEqual(built.questions[0].answer, 'A')
  })

  it('scoring: "wrong" filter strictly excludes unanswered questions and no-key questions', () => {
    const built = buildQuiz({
      questionFiles: [
        {
          name: 'q.txt',
          lines: [
            '1. Q1?',
            '(a) A',
            '(b) B',
            '(c) C',
            '(d) D',
            '2. Q2?',
            '(a) A',
            '(b) B',
            '(c) C',
            '(d) D',
            '3. Q3?',
            '(a) A',
            '(b) B',
            '(c) C',
            '(d) D',
            '4. Q4?',
            '(a) A',
            '(b) B',
            '(c) C',
            '(d) D',
          ],
        },
      ],
      keyFiles: [
        {
          name: 'k.txt',
          lines: ['Answer Key', '1. A', '2. B', '3. C'],
        },
      ],
    })

    const userAnswers = {
      '1': 'A' as const, // correct
      '2': 'D' as const, // wrong
      // '3' unanswered (NOT wrong!)
      '4': 'A' as const, // no key (NOT wrong!)
    }

    const score = computeQuizScore(built.questions, userAnswers)
    assert.strictEqual(score.correct, 1)
    assert.strictEqual(score.wrong, 1)
    assert.strictEqual(score.unanswered, 1)
    assert.strictEqual(score.noKey, 1)
    assert.strictEqual(score.withKey, 3)

    const items = buildReviewItems(built.questions, userAnswers)
    const wrongOnly = filterReviewItems(items, 'wrong')
    assert.deepStrictEqual(
      wrongOnly.map((i) => i.question.number),
      [2]
    )
  })

  it('detects wrong-box uploads (answer key dropped into Question paper box)', () => {
    const keyLines = [
      'Question No.: 1',
      'Answer: (a)',
      'Question No.: 2',
      'Answer: (b)',
    ]
    const built = buildQuiz({
      questionFiles: [{ name: 'my-key.pdf', lines: keyLines }],
      keyFiles: [],
    })
    assert.strictEqual(built.questions.length, 0)
    assert.ok(built.warnings.some((w) => w.code === 'WRONG_BOX_KEY_IN_QP'))
  })

  it('enforces 60 MB limit and skips duplicate uploads matching name and size', () => {
    const overLimit = {
      name: 'huge.pdf',
      size: 60 * 1024 * 1024 + 1,
    }
    const err = validateQuizFile(overLimit)
    assert.ok(err && err.code === 'FILE_TOO_LARGE')

    const f1 = { name: 'paper.pdf', size: 1000 }
    const f2 = { name: 'paper.pdf', size: 1000 }
    const f3 = { name: 'paper2.pdf', size: 1000 }
    const merged = mergeUploadedFiles([f1], [f2, f3, overLimit])
    assert.strictEqual(merged.files.length, 2)
    assert.strictEqual(merged.skipped.length, 1)
    assert.ok(merged.warnings.some((w) => w.code === 'FILE_TOO_LARGE'))
  })

  it('removes repeated short running headers appearing on >= 5 pages', () => {
    const pages = Array.from({ length: 6 }, (_, i) => [
      'Repeated Short Header',
      `Unique content on page ${i + 1}`,
    ])
    const cleaned = removeRepeatedFurniture(pages)
    assert.ok(!cleaned.includes('Repeated Short Header'))
    assert.strictEqual(cleaned.length, 6)
  })

  it('supports optional Q prefix in question start lines', () => {
    const lines = [
      'Q1. What is GDP?',
      '(a) Option A',
      '(b) Option B',
      '(c) Option C',
      '(d) Option D',
      'Q2. What is GNP?',
      '(a) Option A',
      '(b) Option B',
      '(c) Option C',
      '(d) Option D',
    ]
    const parsed = parseQuestions(lines)
    assert.strictEqual(parsed.questions.length, 2)
    assert.strictEqual(parsed.questions[0].number, 1)
    assert.strictEqual(parsed.questions[1].number, 2)
  })
})
