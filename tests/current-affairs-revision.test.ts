import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  dailyTarget,
  dueQueue,
  hasBeenRatedToday,
  markRead,
  nextReviewAfterRating,
} from '../src/lib/current-affairs/revision'

describe('Current Affairs: Revision Scheduling Logic', () => {
  const TODAY = '2026-12-28'

  it('Forgot at level 3 gives level 0 and due tomorrow', () => {
    const result = nextReviewAfterRating(3, 0, TODAY)
    assert.deepStrictEqual(result, { level: 0, dueOn: '2026-12-29' })
  })

  it('Good from level 0 gives level 1 and due in 2 days', () => {
    const result = nextReviewAfterRating(0, 2, TODAY)
    assert.deepStrictEqual(result, { level: 1, dueOn: '2026-12-30' })
  })

  it('Easy from level 0 gives level 2 and due in 4 days', () => {
    const result = nextReviewAfterRating(0, 3, TODAY)
    assert.deepStrictEqual(result, { level: 2, dueOn: '2027-01-01' })
  })

  it('Hard from level 0 gives level 0 and due in 1 day', () => {
    const result = nextReviewAfterRating(0, 1, TODAY)
    assert.deepStrictEqual(result, { level: 0, dueOn: '2026-12-29' })
  })

  it('Hard from level 5 gives level 5 and due in 15 days', () => {
    const result = nextReviewAfterRating(5, 1, TODAY)
    assert.deepStrictEqual(result, { level: 5, dueOn: '2027-01-12' })
  })

  it('Good at level 7 gives level 7 and due in 90 days', () => {
    const result = nextReviewAfterRating(7, 2, TODAY)
    assert.deepStrictEqual(result, { level: 7, dueOn: '2027-03-28' })
  })

  it('Marking read gives level 0, due tomorrow, and empty events array', () => {
    const result = markRead(TODAY)
    assert.deepStrictEqual(result, {
      level: 0,
      dueOn: '2026-12-29',
      events: [],
    })
  })

  it('Due queue excludes future items and sorts by due_on then topic_id', () => {
    const reviews = [
      { topic_id: 10, level: 0, due_on: '2026-12-29', events: [] }, // future
      { topic_id: 5, level: 0, due_on: '2026-12-28', events: [] }, // today
      { topic_id: 8, level: 1, due_on: '2026-12-26', events: [] }, // overdue, higher id
      { topic_id: 2, level: 1, due_on: '2026-12-26', events: [] }, // overdue, lower id
      { topic_id: 1, level: 0, due_on: '2026-12-27', events: [] }, // yesterday
    ]

    const queue = dueQueue(reviews, TODAY)
    assert.deepStrictEqual(
      queue.map((r) => r.topic_id),
      [2, 8, 1, 5]
    )
  })

  it('computes fixed and deadline daily targets matching statusDay', () => {
    assert.strictEqual(
      dailyTarget(
        { plan_kind: 'fixed', plan_num: 15, plan_date: null },
        100,
        null,
        TODAY
      ),
      15
    )
    assert.strictEqual(
      dailyTarget(
        { plan_kind: 'fixed', plan_num: 15, plan_date: null },
        8,
        null,
        TODAY,
        2
      ),
      10
    )
    assert.strictEqual(
      dailyTarget(
        { plan_kind: 'deadline', plan_num: 15, plan_date: '2027-01-06' },
        95,
        10,
        TODAY,
        5
      ),
      10
    )
  })

  it('tracks one rating per item per day using [date, grade] event tuples', () => {
    assert.strictEqual(
      hasBeenRatedToday({ events: [['2026-12-27', 2]] }, TODAY),
      false
    )
    assert.strictEqual(
      hasBeenRatedToday({ events: [['2026-12-28', 1]] }, TODAY),
      true
    )
  })
})
