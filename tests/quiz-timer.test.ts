import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { formatElapsed } from '../src/lib/quiz/build-quiz'

describe('Try Again: formatElapsed', () => {
  it('formats seconds under 60 minutes as mm:ss and 60 minutes or over as h:mm:ss', () => {
    assert.strictEqual(formatElapsed(0), '00:00')
    assert.strictEqual(formatElapsed(59), '00:59')
    assert.strictEqual(formatElapsed(60), '01:00')
    assert.strictEqual(formatElapsed(3599), '59:59')
    assert.strictEqual(formatElapsed(3600), '1:00:00')
  })

  it('handles negative, fractional, and non-finite inputs safely', () => {
    assert.strictEqual(formatElapsed(-5), '00:00')
    assert.strictEqual(formatElapsed(Number.NaN), '00:00')
    assert.strictEqual(formatElapsed(65.9), '01:05')
    assert.strictEqual(formatElapsed(3661), '1:01:01')
  })
})
