import { describe, it } from 'node:test'
import assert from 'node:assert'
import {
  getAvailableOptionalSubjects,
  normalizeSubject,
  buildSyllabusList,
} from '../rpc/syllabus'

describe('Optional Syllabus Loading Logic', () => {
  it('1. builds dropdown from unique subject names sorted with "Not decided yet" first', () => {
    const subjects = getAvailableOptionalSubjects()
    assert.strictEqual(subjects[0], 'Not decided yet', 'First item must be Not decided yet')
    assert(subjects.includes('Sociology'), 'Should include Sociology')
    assert(subjects.includes('Geography'), 'Should include Geography')
    assert(subjects.includes('Anthropology'), 'Should include Anthropology')
    assert(subjects.includes('Malayalam Literature'), 'Should include Malayalam Literature')
    assert(subjects.includes('Political Science and International Relations'), 'Should include PSIR')
    assert(subjects.includes('Public Administration'), 'Should include Pub Ad')

    // Remaining subjects must be sorted alphabetically
    const remaining = subjects.slice(1)
    const sorted = [...remaining].sort((a, b) => a.localeCompare(b))
    assert.deepStrictEqual(remaining, sorted, 'Subjects must be sorted alphabetically')
  })

  it('2. filters optional file matching choice ignoring case, extra spaces, and punctuation', () => {
    assert.strictEqual(normalizeSubject('  Sociology  '), 'sociology')
    assert.strictEqual(
      normalizeSubject('Political Science and International Relations!'),
      'politicalscienceandinternationalrelations'
    )
    assert.strictEqual(normalizeSubject('SOCIOLOGY'), 'sociology')

    // Test with variation in casing, spacing and punctuation
    const res = buildSyllabusList('  sociology.  ')
    assert.strictEqual(res.gsCount, 70)
    assert.strictEqual(res.optionalCount, 14)
    assert.strictEqual(res.items.length, 84)
    assert.strictEqual(res.optionalAvailable, true)
  })

  it('3. builds one list: all GS entries followed by matching optional entries with paper "Optional"', () => {
    const res = buildSyllabusList('Sociology')
    assert.strictEqual(res.gsCount, 70)
    assert.strictEqual(res.optionalCount, 14)
    assert.strictEqual(res.items.length, 84)

    // First 70 are GS
    const first70 = res.items.slice(0, 70)
    assert(first70.every((item) => item.paper !== 'Optional'))

    // Remaining 14 are Optional
    const last14 = res.items.slice(70)
    assert.strictEqual(last14.length, 14)
    for (const item of last14) {
      assert.strictEqual(item.paper, 'Optional')
      assert.strictEqual(item.subject, 'Sociology')
    }
  })

  it('4. loads GS only and shows exact message when no optional matches', () => {
    const res = buildSyllabusList('History')
    assert.strictEqual(res.gsCount, 70)
    assert.strictEqual(res.optionalCount, 0)
    assert.strictEqual(res.items.length, 70)
    assert.strictEqual(res.optionalAvailable, false)
    assert.strictEqual(
      res.note,
      'No optional syllabus found for History. Only the GS syllabus was loaded.'
    )
  })

  it('5. handles "Not decided yet" cleanly', () => {
    const res = buildSyllabusList('Not decided yet')
    assert.strictEqual(res.gsCount, 70)
    assert.strictEqual(res.optionalCount, 0)
    assert.strictEqual(res.items.length, 70)
    assert.strictEqual(res.optionalAvailable, true)
    assert.strictEqual(res.optionalSubject, null)
  })
})
