import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  cleanCaText,
  getAdjacentTopicsInSubject,
  searchCaTopics,
  validateCaContent,
} from '../src/lib/current-affairs/helpers'
import type { CaContentFile, CaTopic } from '../src/lib/current-affairs/types'
import { NAV_ITEMS } from '../src/components/layout/app-layout'
import {
  MOBILE_PRIMARY_NAV_IDS,
  splitMobileNavItems,
} from '../src/components/layout/mobile-bottom-nav'

const CONTENT_PATH = path.resolve(
  process.cwd(),
  'data/current-affairs/current-affairs-content.json'
)

function loadRawContent(): CaContentFile {
  return JSON.parse(fs.readFileSync(CONTENT_PATH, 'utf8')) as CaContentFile
}

function hydrateTopics(raw: CaContentFile): CaTopic[] {
  const subjectIdByName = new Map<string, number>()
  for (const topic of raw.topics) {
    if (!subjectIdByName.has(topic.subject)) {
      subjectIdByName.set(topic.subject, subjectIdByName.size + 1)
    }
  }
  return raw.topics.map((topic) => ({
    ...topic,
    subject_id: subjectIdByName.get(topic.subject)!,
  }))
}

describe('Current Affairs: Phase 1 Data, Helpers & Navigation', () => {
  it('loads 1,070 topics, 13 subjects, 11 months, and 6 January quiz questions', () => {
    const raw = loadRawContent()
    const validation = validateCaContent(raw)
    assert.strictEqual(
      validation.valid,
      true,
      `Validation failed: ${validation.errors.join('; ')}`
    )

    const subjects = new Set(raw.topics.map((t) => t.subject))
    const months = new Set(raw.topics.map((t) => t.month))

    assert.strictEqual(raw.topics.length, 1070)
    assert.strictEqual(subjects.size, 13)
    assert.strictEqual(months.size, 11)
    assert.strictEqual(raw.january_quiz.length, 6)
  })

  it('matches the expected topic count for every month Jan to Nov', () => {
    const raw = loadRawContent()
    const counts = new Map<number, number>()
    for (const topic of raw.topics) {
      counts.set(topic.month, (counts.get(topic.month) ?? 0) + 1)
    }

    const expected: Record<number, number> = {
      1: 95,
      2: 94,
      3: 100,
      4: 98,
      5: 95,
      6: 98,
      7: 98,
      8: 93,
      9: 101,
      10: 99,
      11: 99,
    }

    for (let month = 1; month <= 11; month++) {
      assert.strictEqual(
        counts.get(month),
        expected[month],
        `Month ${month}: expected ${expected[month]}, got ${counts.get(month)}`
      )
    }
  })

  it('keeps all 16 repeated titles as separate items with distinct ids', () => {
    const raw = loadRawContent()
    const byTitle = new Map<string, number[]>()
    for (const topic of raw.topics) {
      const ids = byTitle.get(topic.title) ?? []
      ids.push(topic.id)
      byTitle.set(topic.title, ids)
    }

    const repeated = [...byTitle.entries()].filter(([, ids]) => ids.length > 1)
    assert.strictEqual(repeated.length, 16)

    for (const [title, ids] of repeated) {
      assert.strictEqual(
        new Set(ids).size,
        ids.length,
        `Repeated title "${title}" must have unique ids`
      )
    }
  })

  it('searches by title and subject case-insensitively and returns nothing for empty queries', () => {
    const topics = hydrateTopics(loadRawContent())

    assert.deepStrictEqual(searchCaTopics(topics, ''), [])
    assert.deepStrictEqual(searchCaTopics(topics, '   \t\n '), [])

    const byTitle = searchCaTopics(topics, 'cgwb')
    assert.ok(byTitle.some((t) => t.title.includes('CGWB')))

    const bySubject = searchCaTopics(topics, 'military exercises')
    assert.strictEqual(bySubject.length, 50)
    assert.ok(bySubject.every((t) => t.subject === 'Military Exercises'))
  })

  it('keeps reader previous and next navigation strictly within the same subject', () => {
    const topics = hydrateTopics(loadRawContent())
    const polityTopics = topics
      .filter((t) => t.subject === 'Polity & Governance')
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)

    assert.ok(polityTopics.length >= 3)

    const first = getAdjacentTopicsInSubject(topics, polityTopics[0].id)
    assert.strictEqual(first.prev, null)
    assert.strictEqual(first.next?.id, polityTopics[1].id)
    assert.strictEqual(first.next?.subject_id, polityTopics[0].subject_id)

    const middle = getAdjacentTopicsInSubject(topics, polityTopics[1].id)
    assert.strictEqual(middle.prev?.id, polityTopics[0].id)
    assert.strictEqual(middle.next?.id, polityTopics[2].id)
    assert.strictEqual(middle.prev?.subject_id, polityTopics[1].subject_id)
    assert.strictEqual(middle.next?.subject_id, polityTopics[1].subject_id)

    const last = getAdjacentTopicsInSubject(
      topics,
      polityTopics[polityTopics.length - 1].id
    )
    assert.strictEqual(
      last.prev?.id,
      polityTopics[polityTopics.length - 2].id
    )
    assert.strictEqual(last.next, null)
  })

  it('cleans text by turning <br> into newlines, stripping tags, and decoding entities', () => {
    const dirty =
      '<b>Line 1</b> &amp; &quot;quoted&quot;<br>Line 2<br/>Line 3 &lt;ok&gt; &#39;hi&#39; &#x2013; end&nbsp;!'
    assert.strictEqual(
      cleanCaText(dirty),
      'Line 1 & "quoted"\nLine 2\nLine 3 <ok> \'hi\' – end !'
    )
  })

  it('rejects a topic with an empty cue prompt during import validation', () => {
    const raw = loadRawContent()
    const mutated: CaContentFile = {
      ...raw,
      topics: raw.topics.map((t, idx) =>
        idx === 0 ? { ...t, cue: { ...t.cue, prompt: '   ' } } : t
      ),
    }

    const result = validateCaContent(mutated)
    assert.strictEqual(result.valid, false)
    assert.ok(
      result.errors.some((e) => e.toLowerCase().includes('empty cue prompt')),
      `Expected empty cue prompt error, got: ${result.errors.join('; ')}`
    )
  })

  it('configures the mobile bottom bar as Today, Focus, CA, Revise (with More as fifth)', () => {
    const { primary, overflow } = splitMobileNavItems(NAV_ITEMS)

    assert.strictEqual(primary.length, 4)
    assert.deepStrictEqual([...MOBILE_PRIMARY_NAV_IDS], [
      'today',
      'focus',
      'ca',
      'revise',
    ])
    assert.deepStrictEqual(
      primary.map((i) => i.label),
      ['Today', 'Focus', 'CA', 'Revise']
    )
    assert.ok(
      overflow.some((i) => i.id === 'quiz' && i.label === 'Try Again'),
      'Expected Try Again to move into the More panel'
    )

    const mobileNavSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/layout/mobile-bottom-nav.tsx'),
      'utf8'
    )
    assert.ok(mobileNavSrc.includes('grid-cols-5'))
    assert.ok(mobileNavSrc.includes('More'))

    // Desktop sidebar keeps both CA (right after Focus) and Try Again
    const navOrder = NAV_ITEMS.map((i) => i.id)
    assert.ok(navOrder.indexOf('ca') === navOrder.indexOf('focus') + 1)
    assert.ok(navOrder.includes('quiz'))
  })
})
