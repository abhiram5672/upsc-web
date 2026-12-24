import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  INITIAL_DELETE_CONFIRM_STATE,
  cancelDeleteConfirm,
  executeDeleteConfirm,
  openDeleteConfirm,
  startDeleteConfirm,
} from '../src/lib/quiz/delete-confirm'

describe('Try Again: Delete Confirmation Dialog State', () => {
  const sampleTarget = {
    id: 'quiz-123',
    title: 'PTS Prime Test 06 – Economy',
    questionCount: 100,
  }

  it('clicking Delete opens the confirmation dialog without calling the delete function', () => {
    const next = openDeleteConfirm(INITIAL_DELETE_CONFIRM_STATE, sampleTarget)

    assert.deepStrictEqual(next.target, sampleTarget)
    assert.strictEqual(next.isDeleting, false)
    assert.strictEqual(next.error, null)
  })

  it('Cancel (or Escape / backdrop click) closes the dialog without deleting', () => {
    const opened = openDeleteConfirm(INITIAL_DELETE_CONFIRM_STATE, sampleTarget)
    const cancelled = cancelDeleteConfirm(opened)

    assert.strictEqual(cancelled.target, null)
    assert.strictEqual(cancelled.isDeleting, false)
    assert.strictEqual(cancelled.error, null)
  })

  it('confirming calls the delete function once and closes the dialog on success', async () => {
    const calls: Array<{ id: string; title: string }> = []
    const opened = openDeleteConfirm(INITIAL_DELETE_CONFIRM_STATE, sampleTarget)
    const deleting = startDeleteConfirm(opened)

    assert.strictEqual(deleting.isDeleting, true)
    // Closing is ignored while deletion is in flight
    assert.strictEqual(cancelDeleteConfirm(deleting).target?.id, sampleTarget.id)

    const completed = await executeDeleteConfirm(opened, async (id, title) => {
      calls.push({ id, title })
    })

    assert.strictEqual(calls.length, 1)
    assert.deepStrictEqual(calls[0], { id: sampleTarget.id, title: sampleTarget.title })
    assert.strictEqual(completed.target, null)
    assert.strictEqual(completed.isDeleting, false)
    assert.strictEqual(completed.error, null)
  })

  it('ignores duplicate delete attempts while already deleting', async () => {
    let calls = 0
    const deleting = startDeleteConfirm(
      openDeleteConfirm(INITIAL_DELETE_CONFIRM_STATE, sampleTarget)
    )

    const result = await executeDeleteConfirm(deleting, async () => {
      calls++
    })

    assert.strictEqual(calls, 0)
    assert.strictEqual(result.isDeleting, true)
    assert.strictEqual(result.target?.id, sampleTarget.id)
  })

  it('keeps the dialog open with a translated error when delete fails so the user can retry or cancel', async () => {
    const opened = openDeleteConfirm(INITIAL_DELETE_CONFIRM_STATE, sampleTarget)

    const failed = await executeDeleteConfirm(opened, async () => {
      throw { code: '42501', message: 'permission denied for table quizzes' }
    })

    assert.strictEqual(failed.target?.id, sampleTarget.id)
    assert.strictEqual(failed.isDeleting, false)
    assert.ok(failed.error !== null)
    assert.strictEqual(failed.error?.title, 'Not allowed')
    assert.ok(failed.error?.message.toLowerCase().includes('permission'))

    // Retrying succeeds and closes the dialog
    let retryCalls = 0
    const retried = await executeDeleteConfirm(failed, async () => {
      retryCalls++
    })
    assert.strictEqual(retryCalls, 1)
    assert.strictEqual(retried.target, null)
  })
})
