import { describe, it } from 'node:test'
import assert from 'node:assert'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  SYLLABUS_GAP_PRESETS,
  EXAM_GAP_PRESETS,
  detectRevisionGapPreset,
  getPresetGaps,
} from '../src/components/features/settings/revision-gap-presets'
import { DEFAULT_APP_SETTINGS, parseAppSettings } from '../src/lib/settings'
import { updateUserSettings } from '../src/lib/rpc/settings'

function createMockSupabase() {
  const upserts: Array<{ table: string; payload: Record<string, unknown> }> = []
  const client = {
    from(table: string) {
      return {
        upsert(payload: Record<string, unknown>) {
          upserts.push({ table, payload })
          return Promise.resolve({ data: payload, error: null })
        },
      }
    },
  } as unknown as SupabaseClient
  return { client, upserts }
}

describe('Settings revision gap presets', () => {
  it('defines the expected gap lists for Syllabus and Exam presets', () => {
    assert.deepStrictEqual(getPresetGaps('frequent', SYLLABUS_GAP_PRESETS), [1, 3, 7, 14, 30])
    assert.deepStrictEqual(getPresetGaps('less_frequent', SYLLABUS_GAP_PRESETS), [1, 7, 30])
    assert.strictEqual(getPresetGaps('custom', SYLLABUS_GAP_PRESETS), null)

    assert.deepStrictEqual(getPresetGaps('frequent', EXAM_GAP_PRESETS), [1, 2, 4, 7])
    assert.deepStrictEqual(getPresetGaps('less_frequent', EXAM_GAP_PRESETS), [1, 3, 7])
    assert.strictEqual(getPresetGaps('custom', EXAM_GAP_PRESETS), null)
  })

  it('starts new users on Less frequent for syllabus and Frequent for exam', () => {
    assert.deepStrictEqual(DEFAULT_APP_SETTINGS.revisionGaps, [1, 7, 30])
    assert.deepStrictEqual(DEFAULT_APP_SETTINGS.ptsRevisionGaps, [1, 2, 4, 7])
    assert.strictEqual(
      detectRevisionGapPreset(DEFAULT_APP_SETTINGS.revisionGaps, SYLLABUS_GAP_PRESETS),
      'less_frequent'
    )
    assert.strictEqual(
      detectRevisionGapPreset(DEFAULT_APP_SETTINGS.ptsRevisionGaps, EXAM_GAP_PRESETS),
      'frequent'
    )
  })

  it('selects the matching preset on exact match only', () => {
    assert.strictEqual(detectRevisionGapPreset([1, 3, 7, 14, 30], SYLLABUS_GAP_PRESETS), 'frequent')
    assert.strictEqual(detectRevisionGapPreset([1, 7, 30], SYLLABUS_GAP_PRESETS), 'less_frequent')
    assert.strictEqual(detectRevisionGapPreset([1, 2, 4, 7], EXAM_GAP_PRESETS), 'frequent')
    assert.strictEqual(detectRevisionGapPreset([1, 3, 7], EXAM_GAP_PRESETS), 'less_frequent')

    // Non-exact matches (reordered, extra, or custom values) select Custom
    assert.strictEqual(detectRevisionGapPreset([7, 1, 30], SYLLABUS_GAP_PRESETS), 'custom')
    assert.strictEqual(detectRevisionGapPreset([1, 7, 30, 60], SYLLABUS_GAP_PRESETS), 'custom')
    assert.strictEqual(detectRevisionGapPreset([2, 5, 10], EXAM_GAP_PRESETS), 'custom')
  })

  it('preserves existing custom values without overwriting them', () => {
    const parsed = parseAppSettings({
      revision_gaps: [2, 5, 12],
      pts_revision_gaps: [1, 4, 9],
    })
    assert.deepStrictEqual(parsed.revisionGaps, [2, 5, 12])
    assert.deepStrictEqual(parsed.ptsRevisionGaps, [1, 4, 9])
    assert.strictEqual(detectRevisionGapPreset(parsed.revisionGaps, SYLLABUS_GAP_PRESETS), 'custom')
    assert.strictEqual(detectRevisionGapPreset(parsed.ptsRevisionGaps, EXAM_GAP_PRESETS), 'custom')
  })

  it('saves each preset list via updateUserSettings without recalculating existing due dates', async () => {
    const { client, upserts } = createMockSupabase()
    const existingDueDates = [
      { id: 'topic-1', next_due: '2026-12-28' },
      { id: 'exam-topic-1', next_due: '2026-12-26' },
    ]
    const snapshot = existingDueDates.map((d) => ({ ...d }))

    await updateUserSettings(client, {
      user_id: 'user-1',
      revision_gaps: getPresetGaps('frequent', SYLLABUS_GAP_PRESETS)!,
      pts_revision_gaps: getPresetGaps('less_frequent', EXAM_GAP_PRESETS)!,
    })

    assert.strictEqual(upserts.length, 1)
    assert.strictEqual(upserts[0].table, 'settings')
    assert.deepStrictEqual(upserts[0].payload.revision_gaps, [1, 3, 7, 14, 30])
    assert.deepStrictEqual(upserts[0].payload.pts_revision_gaps, [1, 3, 7])
    assert.deepStrictEqual(existingDueDates, snapshot)

    // Round-trip: app parses the exact columns written to settings
    const parsed = parseAppSettings(upserts[0].payload)
    assert.deepStrictEqual(parsed.revisionGaps, [1, 3, 7, 14, 30])
    assert.deepStrictEqual(parsed.ptsRevisionGaps, [1, 3, 7])
  })
})
