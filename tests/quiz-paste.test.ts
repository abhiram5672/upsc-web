import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  PASTED_KEY_FILE_NAME,
  PASTED_QUESTIONS_FILE_NAME,
  createPastedTextFile,
  mergeUploadedFiles,
  readQuizFile,
  validateQuizFile,
} from '../src/lib/quiz/client-files'
import { buildQuiz } from '../src/lib/quiz/build-quiz'

describe('Try Again: Paste Boxes', () => {
  it('parses pasted question text "1. Capital of France?" with (a)-(d) and "Answer: (b)" into 1 question with answer B', async () => {
    const pasted = [
      '1. Capital of France?',
      '(a) Berlin',
      '(b) Paris',
      '(c) Madrid',
      '(d) Rome',
      'Answer: (b)',
    ].join('\n')

    const { file, warning } = createPastedTextFile(pasted, 'questions')
    assert.strictEqual(warning, null)
    assert.ok(file)
    assert.strictEqual(file.name, PASTED_QUESTIONS_FILE_NAME)
    assert.strictEqual(file.type, 'text/plain')
    assert.strictEqual(file.size, new TextEncoder().encode(pasted).byteLength)

    const input = await readQuizFile(file)
    const built = buildQuiz({ questionFiles: [input], keyFiles: [] })

    assert.strictEqual(built.questions.length, 1)
    assert.strictEqual(built.questions[0].number, 1)
    assert.strictEqual(built.questions[0].text, 'Capital of France?')
    assert.strictEqual(built.questions[0].options.length, 4)
    assert.strictEqual(built.questions[0].options[1].text, 'Paris')
    assert.strictEqual(built.questions[0].answer, 'B')
    assert.strictEqual(built.warnings.length, 0)
  })

  it('parses a pasted answer list "1. A", "2-B", "3) C" into answers A, B, C', async () => {
    const qp = [
      '1. Q1?',
      '(a) 1a',
      '(b) 1b',
      '(c) 1c',
      '(d) 1d',
      '2. Q2?',
      '(a) 2a',
      '(b) 2b',
      '(c) 2c',
      '(d) 2d',
      '3. Q3?',
      '(a) 3a',
      '(b) 3b',
      '(c) 3c',
      '(d) 3d',
    ].join('\n')
    const key = ['1. A', '2-B', '3) C'].join('\n')

    const qRes = createPastedTextFile(qp, 'questions')
    const kRes = createPastedTextFile(key, 'key')
    assert.ok(qRes.file && kRes.file)
    assert.strictEqual(kRes.file.name, PASTED_KEY_FILE_NAME)
    assert.strictEqual(kRes.file.type, 'text/plain')

    const [qInput, kInput] = await Promise.all([
      readQuizFile(qRes.file),
      readQuizFile(kRes.file),
    ])
    const built = buildQuiz({ questionFiles: [qInput], keyFiles: [kInput] })

    assert.strictEqual(built.questions.length, 3)
    assert.deepStrictEqual(
      built.questions.map((q) => q.answer),
      ['A', 'B', 'C']
    )
    assert.strictEqual(built.warnings.length, 0)
  })

  it('stores pasted "<script>alert(1)</script>" in an option as plain text', async () => {
    const payload = '<script>alert(1)</script>'
    const pasted = [
      '1. Which option is safe?',
      `(a) ${payload}`,
      '(b) Safe option',
      '(c) Another option',
      '(d) Final option',
      'Answer: (a)',
    ].join('\n')

    const { file } = createPastedTextFile(pasted, 'questions')
    assert.ok(file)
    const input = await readQuizFile(file)
    const built = buildQuiz({ questionFiles: [input], keyFiles: [] })

    assert.strictEqual(built.questions.length, 1)
    assert.strictEqual(built.questions[0].options[0].text, payload)
    assert.strictEqual(built.questions[0].answer, 'A')
  })

  it('adds the same pasted text only once when merged twice', () => {
    const text = '1. A\n2-B\n3) C'
    const first = createPastedTextFile(text, 'key')
    const second = createPastedTextFile(text, 'key')
    assert.ok(first.file && second.file)

    const step1 = mergeUploadedFiles([], [first.file])
    const step2 = mergeUploadedFiles(step1.files, [second.file])

    assert.strictEqual(step1.files.length, 1)
    assert.strictEqual(step2.files.length, 1)
    assert.strictEqual(step2.skipped.length, 1)
    assert.ok(step2.warnings.some((w) => w.code === 'DUPLICATE_FILE'))
  })

  it('returns "Nothing to add" and no file for blank or whitespace-only paste', () => {
    for (const blank of ['', '   ', '\n\t\r\n']) {
      const { file, warning } = createPastedTextFile(blank, 'questions')
      assert.strictEqual(file, null)
      assert.ok(warning)
      assert.strictEqual(warning.message, 'Nothing to add')
    }
  })

  it('detects pasted answer list dropped in the questions box', async () => {
    const answerOnly = '1. A\n2-B\n3) C'
    const { file } = createPastedTextFile(answerOnly, 'questions')
    assert.ok(file)
    const input = await readQuizFile(file)
    const built = buildQuiz({ questionFiles: [input], keyFiles: [] })

    assert.strictEqual(built.questions.length, 0)
    assert.ok(built.warnings.some((w) => w.code === 'WRONG_BOX_KEY_IN_QP'))
  })

  it('uses the same 60 MB limit rejection message for pasted TXT files', () => {
    const err = validateQuizFile({
      name: PASTED_QUESTIONS_FILE_NAME,
      size: 60 * 1024 * 1024 + 1,
      type: 'text/plain',
    })
    assert.ok(err && err.code === 'FILE_TOO_LARGE')
    assert.ok(err.message.includes('60 MB'))
  })
})
