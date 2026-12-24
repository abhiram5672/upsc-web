import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { wrongQuestionNumbers } from '../src/lib/quiz/build-quiz'
import { translateError } from '../src/lib/errors/translate-error'
import type { AnswerLetter, QuizQuestion } from '../src/lib/quiz/types'

function makeQuestion(number: number, answer: AnswerLetter | null): QuizQuestion {
  return {
    number,
    text: `Question ${number}?`,
    options: [
      { key: 'a', text: 'Option A' },
      { key: 'b', text: 'Option B' },
      { key: 'c', text: 'Option C' },
      { key: 'd', text: 'Option D' },
    ],
    answer,
    explanation: null,
    warnings: [],
  }
}

describe('Try Again: Redo Wrong Only', () => {
  it('returns wrong question numbers for a sample attempt', () => {
    const questions = [
      makeQuestion(1, 'A'),
      makeQuestion(2, 'B'),
      makeQuestion(3, 'C'),
      makeQuestion(4, 'D'),
    ]
    const answers: Record<string, AnswerLetter> = {
      '1': 'A', // correct
      '2': 'D', // wrong
      '3': 'C', // correct
      '4': 'A', // wrong
    }

    assert.deepStrictEqual(wrongQuestionNumbers(questions, answers), [2, 4])
  })

  it('excludes unanswered questions from the wrong list', () => {
    const questions = [
      makeQuestion(1, 'A'),
      makeQuestion(2, 'B'),
      makeQuestion(3, 'C'),
    ]
    const answers: Record<string, AnswerLetter> = {
      '1': 'D', // wrong
      // 2 unanswered -> excluded
      // 3 unanswered -> excluded
    }

    assert.deepStrictEqual(wrongQuestionNumbers(questions, answers), [1])
  })

  it('excludes questions with no answer key from the wrong list', () => {
    const questions = [
      makeQuestion(1, 'A'),
      makeQuestion(2, null),
      makeQuestion(3, 'C'),
      makeQuestion(4, null),
    ]
    const answers: Record<string, AnswerLetter> = {
      '1': 'A', // correct
      '2': 'B', // no key -> excluded
      '3': 'D', // wrong
      '4': 'A', // no key -> excluded
    }

    assert.deepStrictEqual(wrongQuestionNumbers(questions, answers), [3])
  })

  it('preserves the original question order', () => {
    const questions = [
      makeQuestion(10, 'A'),
      makeQuestion(2, 'B'),
      makeQuestion(7, 'C'),
      makeQuestion(5, 'D'),
    ]
    const answers: Record<string, AnswerLetter> = {
      '10': 'B', // wrong
      '2': 'B', // correct
      '7': 'A', // wrong
      '5': 'C', // wrong
    }

    assert.deepStrictEqual(wrongQuestionNumbers(questions, answers), [10, 7, 5])
  })

  it('returns an empty list (hiding Redo wrong only) when there are no wrong answers', () => {
    const questions = [
      makeQuestion(1, 'A'),
      makeQuestion(2, 'B'),
      makeQuestion(3, null),
    ]

    const allCorrectOrSkipped: Record<string, AnswerLetter> = {
      '1': 'A',
      // 2 unanswered
      '3': 'C', // no key
    }

    const result = wrongQuestionNumbers(questions, allCorrectOrSkipped)
    assert.deepStrictEqual(result, [])
    assert.strictEqual(result.length > 0, false)
  })
})

describe('Try Again: translateError Database Error Messages', () => {
  it('maps PGRST205 and 42P01 table-missing errors to the migration 016 message', () => {
    const expectedMsg =
      'The Try Again tables are not set up yet. Ask the project owner to run migration 016.'

    const pgrst = translateError({
      code: 'PGRST205',
      message: "Could not find the table 'public.quizzes' in the schema cache",
    })
    assert.strictEqual(pgrst.message, expectedMsg)

    const pg = translateError({
      code: '42P01',
      message: 'relation "public.quiz_attempts" does not exist',
    })
    assert.strictEqual(pg.message, expectedMsg)
  })

  it('maps RLS / permission denied errors clearly', () => {
    const rls = translateError({
      code: '42501',
      message: 'new row violates row-level security policy for table "quizzes"',
    })
    assert.strictEqual(rls.title, 'Not allowed')
    assert.ok(rls.message.toLowerCase().includes('permission'))
  })
})
