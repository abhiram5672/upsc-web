import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  buildQuizQuestionFromTopic,
  caQuizDurationSeconds,
  formatCaExplanation,
  formatCaScore,
  generateCaQuiz,
  scoreCaQuiz,
} from '../src/lib/current-affairs/quiz'
import type { CaContentFile, CaTopic } from '../src/lib/current-affairs/types'

const CONTENT_PATH = path.resolve(
  process.cwd(),
  'data/current-affairs/current-affairs-content.json'
)

function loadFixture(): {
  raw: CaContentFile
  topics: CaTopic[]
} {
  const raw = JSON.parse(fs.readFileSync(CONTENT_PATH, 'utf8')) as CaContentFile
  const subjectIds = new Map<string, number>()
  for (const t of raw.topics) {
    if (!subjectIds.has(t.subject)) {
      subjectIds.set(t.subject, subjectIds.size + 1)
    }
  }
  const topics: CaTopic[] = raw.topics.map((t) => ({
    ...t,
    subject_id: subjectIds.get(t.subject)!,
  }))
  return { raw, topics }
}

describe('Current Affairs: Mini Test Rules & Scoring', () => {
  it('scores 6 questions with 4 correct, 1 incorrect, 1 unanswered as 7.33 out of 12', () => {
    const questions = Array.from({ length: 6 }, () => ({ correct_index: 1 }))
    const chosen = [1, 1, 1, 1, 0, null]

    const result = scoreCaQuiz(questions, chosen)
    assert.strictEqual(result.correct, 4)
    assert.strictEqual(result.incorrect, 1)
    assert.strictEqual(result.unanswered, 1)
    assert.strictEqual(formatCaScore(result.score), '7.33')
    assert.strictEqual(result.maxScore, 12)
  })

  it('scores all unanswered as 0.00', () => {
    const questions = Array.from({ length: 6 }, () => ({ correct_index: 0 }))
    const chosen = [null, null, null, null, null, null]

    const result = scoreCaQuiz(questions, chosen)
    assert.strictEqual(formatCaScore(result.score), '0.00')
    assert.strictEqual(result.unanswered, 6)
  })

  it('computes time limit as 432s for 6 questions and 792s for 11 questions', () => {
    assert.strictEqual(caQuizDurationSeconds(6), 432)
    assert.strictEqual(caQuizDurationSeconds(11), 792)
  })

  it('uses exactly the 6 stored January quiz questions', () => {
    const { raw, topics } = loadFixture()
    const generated = generateCaQuiz({
      mode: 'january',
      month: 1,
      topics,
      januaryQuiz: raw.january_quiz,
    })

    assert.strictEqual(generated.length, 6)
    for (let i = 0; i < 6; i++) {
      assert.strictEqual(generated[i].item_id, raw.january_quiz[i].item_id)
      assert.strictEqual(
        generated[i].correct_index,
        raw.january_quiz[i].correct_index
      )
      assert.strictEqual(generated[i].options.length, 4)
    }
  })

  it('draws monthly questions only from the chosen month', () => {
    const { raw, topics } = loadFixture()
    const topicById = new Map(topics.map((t) => [t.id, t]))

    const generated = generateCaQuiz({
      mode: 'monthly',
      month: 4,
      topics,
      januaryQuiz: raw.january_quiz,
    })

    assert.strictEqual(generated.length, 6)
    for (const q of generated) {
      assert.ok(q.item_id !== null)
      assert.strictEqual(topicById.get(q.item_id!)?.month, 4)
    }
  })

  it('draws mixed questions with 11 items, one per month Jan to Nov', () => {
    const { raw, topics } = loadFixture()
    const topicById = new Map(topics.map((t) => [t.id, t]))

    const generated = generateCaQuiz({
      mode: 'mixed',
      month: null,
      topics,
      januaryQuiz: raw.january_quiz,
    })

    assert.strictEqual(generated.length, 11)
    const months = generated.map((q) => topicById.get(q.item_id!)?.month)
    assert.deepStrictEqual(
      months,
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    )
  })

  it('keeps the correct answer text attached to correct_index after shuffling', () => {
    const { topics } = loadFixture()
    const sample = topics[0]

    for (const fixedRngValue of [0.0, 0.3, 0.6, 0.99]) {
      const q = buildQuizQuestionFromTopic(sample, () => fixedRngValue)
      assert.strictEqual(q.options.length, 4)
      assert.strictEqual(q.options[q.correct_index], sample.cue.answer)
    }
  })

  it('computes accuracy percent as 80 for 4/5 answered and "—" when none answered', () => {
    const questions = Array.from({ length: 6 }, () => ({ correct_index: 2 }))
    const fourOfFive = scoreCaQuiz(questions, [2, 2, 2, 2, 0, null])
    assert.strictEqual(fourOfFive.accuracyPercent, 80)
    assert.strictEqual(fourOfFive.accuracyLabel, '80%')

    const noneAnswered = scoreCaQuiz(questions, [
      null,
      null,
      null,
      null,
      null,
      null,
    ])
    assert.strictEqual(noneAnswered.accuracyPercent, null)
    assert.strictEqual(noneAnswered.accuracyLabel, '—')
  })

  it('ensures generated explanation text ends with a full stop', () => {
    assert.strictEqual(
      formatCaExplanation('The capital of France is', 'Paris'),
      'The capital of France is Paris.'
    )
    assert.strictEqual(
      formatCaExplanation('The capital of France is', 'Paris.'),
      'The capital of France is Paris.'
    )
  })
})
