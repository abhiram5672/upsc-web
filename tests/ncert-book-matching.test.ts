import { describe, it } from 'node:test'
import assert from 'node:assert'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  escapeLikePattern,
  updateNcertBook,
  deleteNcertBook,
  batchToggleNcertBook,
} from '../src/lib/rpc/ncert'

interface Row {
  id: string
  user_id: string
  class_level: string
  subject: string
  done: boolean
  done_on: string | null
}

/**
 * Converts a Postgres ILIKE pattern (default backslash escape) into a case-insensitive RegExp.
 */
function ilikeToRegex(pattern: string): RegExp {
  let regex = '^'
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i]
    if (ch === '\\' && i + 1 < pattern.length) {
      i++
      regex += pattern[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    } else if (ch === '%') {
      regex += '.*'
    } else if (ch === '_') {
      regex += '.'
    } else {
      regex += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }
  }
  regex += '$'
  return new RegExp(regex, 'i')
}

function createMockSupabase(initialRows: Row[]) {
  let rows = initialRows.map((r) => ({ ...r }))

  const buildQuery = (action: 'update' | 'delete', patch?: Partial<Row>) => {
    const filters: Array<(row: Row) => boolean> = []
    const run = () => {
      const matches = (row: Row) => filters.every((fn) => fn(row))
      if (action === 'update' && patch) {
        rows = rows.map((row) => (matches(row) ? { ...row, ...patch } : row))
      } else if (action === 'delete') {
        rows = rows.filter((row) => !matches(row))
      }
      return Promise.resolve({ data: null, error: null })
    }

    const builder = {
      eq(col: keyof Row, val: unknown) {
        filters.push((row) => row[col] === val)
        return builder
      },
      ilike(col: keyof Row, pattern: string) {
        const re = ilikeToRegex(pattern)
        filters.push((row) => re.test(String(row[col])))
        return builder
      },
      then<TResult1 = { data: null; error: null }, TResult2 = never>(
        onfulfilled?: ((value: { data: null; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
      ) {
        return run().then(onfulfilled, onrejected)
      },
    }
    return builder
  }

  const client = {
    from() {
      return {
        update: (patch: Partial<Row>) => buildQuery('update', patch),
        delete: () => buildQuery('delete'),
      }
    },
  } as unknown as SupabaseClient

  return {
    client,
    getRows: () => rows,
  }
}

describe('NCERT book name matching escapes LIKE wildcards', () => {
  it('escapes backslash, percent, and underscore characters', () => {
    assert.strictEqual(escapeLikePattern('History 100%'), 'History 100\\%')
    assert.strictEqual(escapeLikePattern('History_1'), 'History\\_1')
    assert.strictEqual(escapeLikePattern('a\\b%c_d'), 'a\\\\b\\%c\\_d')
  })

  it('renaming "History 100%" does not affect "History 1000"', async () => {
    const { client, getRows } = createMockSupabase([
      { id: '1', user_id: 'u1', class_level: 'Class 6', subject: 'History 100%', done: false, done_on: null },
      { id: '2', user_id: 'u1', class_level: 'Class 6', subject: 'History 1000', done: false, done_on: null },
    ])

    await updateNcertBook(client, 'u1', 'Class 6', 'History 100%', 'Class 6', 'History Complete')

    const byId = Object.fromEntries(getRows().map((r) => [r.id, r]))
    assert.strictEqual(byId['1'].subject, 'History Complete')
    assert.strictEqual(byId['2'].subject, 'History 1000')
  })

  it('batch-toggling "History 100%" does not affect "History 1000"', async () => {
    const { client, getRows } = createMockSupabase([
      { id: '1', user_id: 'u1', class_level: 'Class 6', subject: 'History 100%', done: false, done_on: null },
      { id: '2', user_id: 'u1', class_level: 'Class 6', subject: 'History 1000', done: false, done_on: null },
    ])

    await batchToggleNcertBook(client, 'u1', 'Class 6', 'History 100%', true, '2026-12-25')

    const byId = Object.fromEntries(getRows().map((r) => [r.id, r]))
    assert.strictEqual(byId['1'].done, true)
    assert.strictEqual(byId['1'].done_on, '2026-12-25')
    assert.strictEqual(byId['2'].done, false)
    assert.strictEqual(byId['2'].done_on, null)
  })

  it('deleting "History 100%" does not affect "History 1000"', async () => {
    const { client, getRows } = createMockSupabase([
      { id: '1', user_id: 'u1', class_level: 'Class 6', subject: 'History 100%', done: false, done_on: null },
      { id: '2', user_id: 'u1', class_level: 'Class 6', subject: 'History 1000', done: false, done_on: null },
    ])

    await deleteNcertBook(client, 'u1', 'Class 6', 'History 100%')

    assert.deepStrictEqual(
      getRows().map((r) => r.id),
      ['2']
    )
  })
})
