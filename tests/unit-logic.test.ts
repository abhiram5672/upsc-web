import { describe, it } from 'node:test'
import assert from 'node:assert'
import { allocationFor, Allocation } from '../src/lib/allocation'
import {
  calculateRevisionNextDue,
  bucketRevisions,
  daysOverdue,
  type TopicItem,
} from '../src/lib/revisions'
import {
  getKolkataTodayString,
  getKolkataDateParts,
  isSameKolkataDay,
  getKolkataLeaderboardRanges,
} from '../src/lib/kolkata-date'
import { parseAppSettings, DEFAULT_APP_SETTINGS, DEFAULT_MANDATORY_RULE_LABELS, getActivityLabels } from '../src/lib/settings'
import { addDaysToDateString, formatDueShort } from '../src/lib/pts'

describe('UNIT-001 & UNIT-002: Study Hour Allocation Logic', () => {
  it('calculates standard tier for 0 hours of class (CA: 2.5, AW: 1.5, Rev: 0.5, Total: 4.5)', () => {
    const alloc = allocationFor(0)
    assert.strictEqual(alloc.ca, 2.5)
    assert.strictEqual(alloc.aw, 1.5)
    assert.strictEqual(alloc.rev, 0.5)
    assert.strictEqual(alloc.total, 4.5)
  })

  it('calculates standard tier for 4 hours of class (CA: 1.5, AW: 1.0, Rev: 0.5, Total: 3.0)', () => {
    const alloc = allocationFor(4)
    assert.strictEqual(alloc.ca, 1.5)
    assert.strictEqual(alloc.aw, 1.0)
    assert.strictEqual(alloc.rev, 0.5)
    assert.strictEqual(alloc.total, 3.0)
  })

  it('calculates standard tier for 6 hours of class (CA: 1.5, AW: 1.0, Rev: 0.5, Total: 3.0)', () => {
    const alloc = allocationFor(6)
    assert.strictEqual(alloc.ca, 1.5)
    assert.strictEqual(alloc.aw, 1.0)
    assert.strictEqual(alloc.rev, 0.5)
    assert.strictEqual(alloc.total, 3.0)
  })

  it('calculates standard tier for 8 hours of class (CA: 1.0, AW: 0.5, Rev: 0.5, Total: 2.0)', () => {
    const alloc = allocationFor(8)
    assert.strictEqual(alloc.ca, 1.0)
    assert.strictEqual(alloc.aw, 0.5)
    assert.strictEqual(alloc.rev, 0.5)
    assert.strictEqual(alloc.total, 2.0)
  })

  it('handles boundary fractional hours just below tier threshold (3.99h)', () => {
    const alloc = allocationFor(3.99)
    assert.strictEqual(alloc.ca, 2.5) // Tier 0
    assert.strictEqual(alloc.total, 4.5)
  })

  it('handles negative class hours gracefully by defaulting to lowest tier', () => {
    const alloc = allocationFor(-2)
    assert.strictEqual(alloc.ca, 2.5)
    assert.strictEqual(alloc.total, 4.5)
  })

  it('handles extreme class hours (24h) capped at highest tier', () => {
    const alloc = allocationFor(24)
    assert.strictEqual(alloc.ca, 1.0)
    assert.strictEqual(alloc.total, 2.0)
  })

  it('correctly handles custom and unsorted rules list', () => {
    const customRules = [
      { fromHours: 6, ca: 1.0, aw: 1.0, rev: 0.5 },
      { fromHours: 0, ca: 3.0, aw: 2.0, rev: 1.0 },
    ]
    const alloc = allocationFor(5, customRules)
    // 5 is >= 0 but < 6, so rule 0 applies
    assert.strictEqual(alloc.ca, 3.0)
    assert.strictEqual(alloc.total, 6.0)
  })

  it('returns default fallback Allocation when rules array is empty', () => {
    const alloc = allocationFor(4, [])
    assert.strictEqual(alloc.ca, 2.5)
    assert.strictEqual(alloc.aw, 1.5)
    assert.strictEqual(alloc.rev, 0.5)
  })
})

describe('UNIT-003: Spaced Repetition Next Due Date Calculation', () => {
  it('calculates Stage 0 due date as completedOn + gaps[0]', () => {
    const nextDue = calculateRevisionNextDue('2026-11-01', [], [1, 7, 30])
    assert.strictEqual(nextDue, '2026-11-02') // +1 day
  })

  it('calculates Stage 1 due date as log[0] + gaps[1]', () => {
    const nextDue = calculateRevisionNextDue('2026-11-01', ['2026-11-02'], [1, 7, 30])
    assert.strictEqual(nextDue, '2026-11-09') // 2026-11-02 + 7 days
  })

  it('calculates Stage 2 due date as log[1] + gaps[2]', () => {
    const nextDue = calculateRevisionNextDue(
      '2026-11-01',
      ['2026-11-02', '2026-11-09'],
      [1, 7, 30]
    )
    assert.strictEqual(nextDue, '2026-12-09') // 2026-11-09 + 30 days
  })

  it('returns null when all revisions are completed (stage >= gaps.length)', () => {
    const nextDue = calculateRevisionNextDue(
      '2026-11-01',
      ['2026-11-02', '2026-11-09', '2026-12-09'],
      [1, 7, 30]
    )
    assert.strictEqual(nextDue, null)
  })

  it('returns null when completedOn is null or empty', () => {
    assert.strictEqual(calculateRevisionNextDue(null, [], [1, 7, 30]), null)
    assert.strictEqual(calculateRevisionNextDue('', [], [1, 7, 30]), null)
  })
})

describe('UNIT-004 & UNIT-005: Spaced Repetition Bucketing (bucketRevisions)', () => {
  const todayStr = getKolkataTodayString()
  const yesterdayStr = addDaysToDateString(todayStr, -1)
  const pastDueStr = addDaysToDateString(todayStr, -5)
  const in3DaysStr = addDaysToDateString(todayStr, 3)
  const in7DaysStr = addDaysToDateString(todayStr, 7)
  const in14DaysStr = addDaysToDateString(todayStr, 14)

  const topics: TopicItem[] = [
    {
      id: 'top-overdue',
      topicId: 'top-overdue',
      paper: 'GS1',
      subject: 'History',
      topic: 'Indus Valley',
      completedOn: addDaysToDateString(todayStr, -10),
      revisionLog: ['2026-10-25'],
      nextDue: pastDueStr,
      stage: 1,
    },
    {
      id: 'top-today',
      topicId: 'top-today',
      paper: 'GS2',
      subject: 'Polity',
      topic: 'Preamble',
      completedOn: addDaysToDateString(todayStr, -7),
      revisionLog: ['2026-10-30'],
      nextDue: todayStr,
      stage: 1,
    },
    {
      id: 'top-upcoming-3d',
      topicId: 'top-upcoming-3d',
      paper: 'GS3',
      subject: 'Economy',
      topic: 'Fiscal Policy',
      completedOn: todayStr,
      revisionLog: [],
      nextDue: in3DaysStr,
      stage: 0,
    },
    {
      id: 'top-upcoming-7d',
      topicId: 'top-upcoming-7d',
      paper: 'GS3',
      subject: 'Economy',
      topic: 'Monetary Policy',
      completedOn: todayStr,
      revisionLog: [],
      nextDue: in7DaysStr,
      stage: 0,
    },
    {
      id: 'top-far-future',
      topicId: 'top-far-future',
      paper: 'GS4',
      subject: 'Ethics',
      topic: 'Probity in Governance',
      completedOn: todayStr,
      revisionLog: [],
      nextDue: in14DaysStr,
      stage: 0,
    },
    {
      id: 'top-archived',
      topicId: 'top-archived',
      paper: 'GS1',
      subject: 'Art',
      topic: 'Temple Architecture',
      archived: true,
      completedOn: todayStr,
      revisionLog: [],
      nextDue: todayStr,
      stage: 0,
    },
    {
      id: 'top-uncompleted',
      topicId: 'top-uncompleted',
      paper: 'GS1',
      subject: 'Geography',
      topic: 'Volcanoes',
      completedOn: null,
      revisionLog: [],
      nextDue: todayStr,
      stage: 0,
    },
    {
      id: 'top-max-stage',
      topicId: 'top-max-stage',
      paper: 'GS2',
      subject: 'Polity',
      topic: 'Judiciary',
      completedOn: addDaysToDateString(todayStr, -40),
      revisionLog: ['2026-09-01', '2026-09-08', '2026-10-01'],
      nextDue: todayStr,
      stage: 3, // stage >= totalGaps (3)
    },
  ]

  it('partitions into Overdue, Due Today, and Upcoming (within 7 days)', () => {
    const buckets = bucketRevisions(topics, 3)

    assert.strictEqual(buckets.overdue.length, 1)
    assert.strictEqual(buckets.overdue[0].id, 'top-overdue')

    assert.strictEqual(buckets.dueToday.length, 1)
    assert.strictEqual(buckets.dueToday[0].id, 'top-today')

    assert.strictEqual(buckets.upcoming.length, 2)
    assert.deepStrictEqual(
      buckets.upcoming.map((t) => t.id),
      ['top-upcoming-3d', 'top-upcoming-7d']
    )
  })

  it('excludes far future topics (> 7 days ahead)', () => {
    const buckets = bucketRevisions(topics, 3)
    assert.strictEqual(
      buckets.upcoming.some((t) => t.id === 'top-far-future'),
      false
    )
  })

  it('excludes archived, uncompleted, and max stage topics', () => {
    const buckets = bucketRevisions(topics, 3)
    const allBucketedIds = [
      ...buckets.overdue.map((t) => t.id),
      ...buckets.dueToday.map((t) => t.id),
      ...buckets.upcoming.map((t) => t.id),
    ]

    assert.strictEqual(allBucketedIds.includes('top-archived'), false)
    assert.strictEqual(allBucketedIds.includes('top-uncompleted'), false)
    assert.strictEqual(allBucketedIds.includes('top-max-stage'), false)
  })
})

describe('UNIT-006: daysOverdue Calculation', () => {
  const todayStr = getKolkataTodayString()

  it('returns positive days when topic is overdue', () => {
    const topic: TopicItem = {
      id: '1',
      topicId: '1',
      paper: 'GS1',
      subject: 'History',
      topic: 'Test',
      completedOn: '2026-10-01',
      revisionLog: [],
      nextDue: addDaysToDateString(todayStr, -4),
      stage: 0,
    }
    assert.strictEqual(daysOverdue(topic), 4)
  })

  it('returns 0 when topic is due today', () => {
    const topic: TopicItem = {
      id: '2',
      topicId: '2',
      paper: 'GS1',
      subject: 'History',
      topic: 'Test',
      completedOn: '2026-10-01',
      revisionLog: [],
      nextDue: todayStr,
      stage: 0,
    }
    assert.strictEqual(daysOverdue(topic), 0)
  })

  it('returns negative days when topic is due in the future', () => {
    const topic: TopicItem = {
      id: '3',
      topicId: '3',
      paper: 'GS1',
      subject: 'History',
      topic: 'Test',
      completedOn: '2026-10-01',
      revisionLog: [],
      nextDue: addDaysToDateString(todayStr, 5),
      stage: 0,
    }
    assert.strictEqual(daysOverdue(topic), -5)
  })

  it('safely returns 0 when nextDue is null or empty without crashing', () => {
    const topic: TopicItem = {
      id: '4',
      topicId: '4',
      paper: 'GS1',
      subject: 'History',
      topic: 'Test',
      completedOn: null,
      revisionLog: [],
      nextDue: null,
      stage: 0,
    }
    assert.strictEqual(daysOverdue(topic), 0)
  })
})

describe('UNIT-007 & UNIT-008: Asia/Kolkata Timezone & Leaderboard Calculations', () => {
  it('formats getKolkataTodayString in YYYY-MM-DD pattern', () => {
    const today = getKolkataTodayString()
    assert.match(today, /^\d{4}-\d{2}-\d{2}$/)
  })

  it('isSameKolkataDay evaluates date strings, ISO timestamps, and Date objects', () => {
    const todayStr = getKolkataTodayString()
    assert.strictEqual(isSameKolkataDay(todayStr, todayStr), true)

    // Different day
    assert.strictEqual(isSameKolkataDay('2020-01-01', todayStr), false)

    // Current Date instance
    assert.strictEqual(isSameKolkataDay(new Date(), todayStr), true)
  })

  it('getKolkataLeaderboardRanges generates daily, weekly, and monthly boundaries', () => {
    const ranges = getKolkataLeaderboardRanges()
    assert.match(ranges.daily.start, /^\d{4}-\d{2}-\d{2}$/)
    assert.strictEqual(ranges.daily.start, ranges.daily.end)

    assert.match(ranges.weekly.start, /^\d{4}-\d{2}-\d{2}$/)
    assert.match(ranges.weekly.end, /^\d{4}-\d{2}-\d{2}$/)
    assert(ranges.weekly.end >= ranges.weekly.start)

    assert.match(ranges.monthly.start, /^\d{4}-\d{2}-01$/)
    assert.match(ranges.monthly.end, /^\d{4}-\d{2}-\d{2}$/)
    assert(ranges.monthly.end >= ranges.monthly.start)
  })
})

describe('UNIT-013: AppSettings Model Parsing & Defaults', () => {
  it('returns DEFAULT_APP_SETTINGS when input is null or undefined', () => {
    const settings = parseAppSettings(null)
    assert.deepStrictEqual(settings.revisionGaps, [1, 7, 30])
    assert.deepStrictEqual(settings.ptsRevisionGaps, [1, 2, 4, 7])
    assert.strictEqual(settings.rules.length, 4)
  })

  it('parses valid custom revision gaps and mandatory rules from map', () => {
    const raw = {
      revision_gaps: [1, 5, 20],
      pts_revision_gaps: [1, 3, 7, 14],
      mandatory_rules: [
        { from_hours: 0, ca: 3, aw: 2, rev: 1 },
        { from_hours: 6, ca: 1, aw: 1, rev: 0.5 },
      ],
    }
    const settings = parseAppSettings(raw)
    assert.deepStrictEqual(settings.revisionGaps, [1, 5, 20])
    assert.deepStrictEqual(settings.ptsRevisionGaps, [1, 3, 7, 14])
    assert.strictEqual(settings.rules.length, 2)
    assert.strictEqual(settings.rules[0].fromHours, 0)
    assert.strictEqual(settings.rules[1].fromHours, 6)
  })

  it('filters out non-numeric and NaN values in revision gaps', () => {
    const raw = {
      revision_gaps: [1, 'invalid', null, 14],
    }
    const settings = parseAppSettings(raw as unknown as Record<string, unknown>)
    assert.deepStrictEqual(settings.revisionGaps, [1, 14])
  })

  it('provides default labels for old users without mandatory_rule_labels', () => {
    // Old user with only mandatory_rules and gaps
    const oldUserRaw = {
      revision_gaps: [1, 7, 30],
      pts_revision_gaps: [1, 2, 4, 7],
      mandatory_rules: [
        { from_hours: 0, ca: 2.5, aw: 1.5, rev: 0.5 },
        { from_hours: 4, ca: 1.5, aw: 1.0, rev: 0.5 },
      ],
    }
    const settings = parseAppSettings(oldUserRaw)
    assert.deepStrictEqual(settings.mandatory_rule_labels, {
      ca: 'Current Affairs',
      aw: 'Answer Writing',
      rev: 'Revision',
    })
    assert.deepStrictEqual(settings.mandatoryRuleLabels, DEFAULT_MANDATORY_RULE_LABELS)
  })

  it('falls back to default label when empty, whitespace, or invalid, and trims to max 30 chars', () => {
    const rawWithEmpty = {
      mandatory_rule_labels: {
        ca: '   ',
        aw: '',
        rev: '   Custom Revision Subject Name That Is Way Too Long To Fit In Thirty Characters Limit   ',
      },
    }
    const settings = parseAppSettings(rawWithEmpty)
    assert.strictEqual(settings.mandatory_rule_labels?.ca, 'Current Affairs')
    assert.strictEqual(settings.mandatory_rule_labels?.aw, 'Answer Writing')
    assert.strictEqual(
      settings.mandatory_rule_labels?.rev,
      'Custom Revision Subject Name T' // Trimmed and capped at 30 chars
    )
  })

  it('locks the first row From value at 0 when custom rules start above 0', () => {
    const rawNonZeroFrom = {
      mandatory_rules: [
        { from_hours: 3, ca: 2, aw: 1, rev: 0.5 },
        { from_hours: 6, ca: 1, aw: 0.5, rev: 0.5 },
      ],
    }
    const settings = parseAppSettings(rawNonZeroFrom)
    assert.strictEqual(settings.rules[0].fromHours, 0)
    assert.strictEqual(settings.rules[1].fromHours, 6)
  })

  it('ensures allocation results are completely unchanged for the same inputs with custom labels', () => {
    const standardSettings = parseAppSettings(null)
    const customizedSettings = parseAppSettings({
      mandatory_rules: [
        { from_hours: 0, ca: 2.5, aw: 1.5, rev: 0.5 },
        { from_hours: 4, ca: 1.5, aw: 1.0, rev: 0.5 },
        { from_hours: 6, ca: 1.5, aw: 1.0, rev: 0.5 },
        { from_hours: 8, ca: 1.0, aw: 0.5, rev: 0.5 },
      ],
      mandatory_rule_labels: {
        ca: 'Polity & IR',
        aw: 'Essay / Ethics',
        rev: 'Short Notes Revision',
      },
    })

    for (const hours of [0, 2, 4, 5.5, 6, 7.9, 8, 10]) {
      const standardAlloc = allocationFor(hours, standardSettings)
      const customAlloc = allocationFor(hours, customizedSettings)
      assert.strictEqual(standardAlloc.ca, customAlloc.ca)
      assert.strictEqual(standardAlloc.aw, customAlloc.aw)
      assert.strictEqual(standardAlloc.rev, customAlloc.rev)
      assert.strictEqual(standardAlloc.total, customAlloc.total)
    }
  })

  it('getActivityLabels returns default labels when settings is null, undefined, or empty', () => {
    assert.deepStrictEqual(getActivityLabels(null), DEFAULT_MANDATORY_RULE_LABELS)
    assert.deepStrictEqual(getActivityLabels(undefined), DEFAULT_MANDATORY_RULE_LABELS)
    assert.deepStrictEqual(getActivityLabels({}), DEFAULT_MANDATORY_RULE_LABELS)
    assert.deepStrictEqual(getActivityLabels({ mandatory_rule_labels: null }), DEFAULT_MANDATORY_RULE_LABELS)
  })

  it('getActivityLabels returns custom labels when set', () => {
    const custom = {
      mandatory_rule_labels: {
        ca: 'Editorials',
        aw: 'GS Answers',
        rev: 'Mock Revision',
      },
    }
    assert.deepStrictEqual(getActivityLabels(custom), {
      ca: 'Editorials',
      aw: 'GS Answers',
      rev: 'Mock Revision',
    })
  })

  it('getActivityLabels falls back to default label when a label is empty or whitespace', () => {
    const partiallyEmpty = {
      mandatory_rule_labels: {
        ca: '',
        aw: '   ',
        rev: 'Spaced Repetition',
      },
    }
    assert.deepStrictEqual(getActivityLabels(partiallyEmpty), {
      ca: 'Current Affairs',
      aw: 'Answer Writing',
      rev: 'Spaced Repetition',
    })
  })
})

describe('UNIT-014: Date Formatting & Arithmetic Helpers', () => {
  it('addDaysToDateString increments and decrements dates across month boundaries', () => {
    assert.strictEqual(addDaysToDateString('2026-01-30', 2), '2026-02-01')
    assert.strictEqual(addDaysToDateString('2026-03-01', -1), '2026-02-28')
    assert.strictEqual(addDaysToDateString('2026-12-31', 1), '2027-01-01')
  })

  it('formatDueShort converts YYYY-MM-DD to DD MMM short format', () => {
    assert.strictEqual(formatDueShort('2026-11-05'), '05 Nov')
    assert.strictEqual(formatDueShort('2026-01-09'), '09 Jan')
    assert.strictEqual(formatDueShort(null), '')
  })
})
