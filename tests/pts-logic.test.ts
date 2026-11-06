import { describe, it } from 'node:test'
import assert from 'node:assert'
import {
  computePtsDashboardSummary,
  computePtsRevisionsDueList,
  generateNextTestNo,
  calculateTopicFields,
  type PtsCard,
} from '../src/lib/pts'
import { parsePtsFile } from '../src/lib/pts/parse-upload'

describe('UNIT-009: PTS Dashboard Summary Metrics Calculation', () => {
  const today = '2026-11-06'

  const sampleCards: PtsCard[] = [
    {
      id: 'c1',
      testNo: 'PTS 01',
      title: 'Polity Full Length',
      type: 'PTS test',
      testDate: '2026-11-10', // Upcoming in 4 days
      startTime: null,
      endTime: null,
      covers: [],
      notes: '',
      score: null,
      completed: false,
      cardState: 'upcoming',
      topicsTotal: 3,
      topicsDone: 2,
      progress: 0.67,
      topics: [
        {
          id: 'tp1',
          label: 'Preamble',
          done: true,
          doneOn: '2026-11-01',
          revisionLog: [],
          revisionStage: 0,
          totalRevisions: 4,
          nextDue: '2026-11-04', // Overdue by 2 days
          statusText: 'Rev 1 of 4',
          isOverdue: true,
          isDueToday: false,
        },
        {
          id: 'tp2',
          label: 'Fundamental Rights',
          done: true,
          doneOn: '2026-11-04',
          revisionLog: [],
          revisionStage: 0,
          totalRevisions: 4,
          nextDue: '2026-11-06', // Due Today
          statusText: 'Rev 1 of 4',
          isOverdue: false,
          isDueToday: true,
        },
        {
          id: 'tp3',
          label: 'DPSP',
          done: false,
          doneOn: null,
          revisionLog: [],
          revisionStage: 0,
          totalRevisions: 4,
          nextDue: null,
          statusText: 'Not studied',
          isOverdue: false,
          isDueToday: false,
        },
      ],
    },
    {
      id: 'c2',
      testNo: 'PTS 02',
      title: 'Economy Full Length',
      type: 'PTS test',
      testDate: '2026-11-12', // In 6 days
      startTime: null,
      endTime: null,
      covers: [],
      notes: '',
      score: 110,
      completed: true, // Completed test: topics should be skipped in summary count
      cardState: 'completed',
      topicsTotal: 1,
      topicsDone: 1,
      progress: 1.0,
      topics: [
        {
          id: 'tp4',
          label: 'Banking',
          done: true,
          doneOn: '2026-11-01',
          revisionLog: [],
          revisionStage: 0,
          totalRevisions: 4,
          nextDue: '2026-11-04', // Overdue date, but test is completed
          statusText: 'Paused',
          isOverdue: false,
          isDueToday: false,
        },
      ],
    },
  ]

  it('correctly calculates counts and selects earliest upcoming test', () => {
    const summary = computePtsDashboardSummary(sampleCards, today)

    assert.strictEqual(summary.totalTests, 2)
    assert.strictEqual(summary.completedTests, 1)
    assert.strictEqual(summary.nextTestId, 'c1')
    assert.strictEqual(summary.nextTestNo, 'PTS 01')
    assert.strictEqual(summary.daysToNextTest, 4) // 10 Nov - 6 Nov = 4 days
    assert.strictEqual(summary.overdueCount, 1) // tp1 only (tp4 ignored as card is completed)
    assert.strictEqual(summary.dueTodayCount, 1) // tp2 only
  })
})

describe('UNIT-010: PTS Revisions Due Aggregation List', () => {
  const today = '2026-11-06'

  const cards: PtsCard[] = [
    {
      id: 'c1',
      testNo: 'PTS 01',
      title: 'Polity',
      type: 'PTS test',
      testDate: '2026-11-10',
      startTime: null,
      endTime: null,
      covers: [],
      notes: '',
      score: null,
      completed: false,
      cardState: 'upcoming',
      topicsTotal: 3,
      topicsDone: 3,
      progress: 1.0,
      topics: [
        {
          id: 'tp-overdue',
          label: 'Topic Overdue',
          done: true,
          doneOn: '2026-11-01',
          revisionLog: [],
          revisionStage: 0,
          totalRevisions: 4,
          nextDue: '2026-11-03', // 3 days ago (daysDiff: -3)
          statusText: 'Due',
          isOverdue: true,
          isDueToday: false,
        },
        {
          id: 'tp-today',
          label: 'Topic Today',
          done: true,
          doneOn: '2026-11-05',
          revisionLog: [],
          revisionStage: 0,
          totalRevisions: 4,
          nextDue: '2026-11-06', // today (daysDiff: 0)
          statusText: 'Due',
          isOverdue: false,
          isDueToday: true,
        },
        {
          id: 'tp-future-5d',
          label: 'Topic in 5 days',
          done: true,
          doneOn: '2026-11-05',
          revisionLog: [],
          revisionStage: 0,
          totalRevisions: 4,
          nextDue: '2026-11-11', // in 5 days (daysDiff: 5)
          statusText: 'Upcoming',
          isOverdue: false,
          isDueToday: false,
        },
      ],
    },
  ]

  it('aggregates and sorts revisions by daysDiff ascending (overdue first)', () => {
    const list = computePtsRevisionsDueList(cards, today)

    assert.strictEqual(list.length, 3)
    assert.strictEqual(list[0].topicId, 'tp-overdue')
    assert.strictEqual(list[0].bucket, 'overdue')
    assert.strictEqual(list[0].daysDiff, -3)

    assert.strictEqual(list[1].topicId, 'tp-today')
    assert.strictEqual(list[1].bucket, 'today')
    assert.strictEqual(list[1].daysDiff, 0)

    assert.strictEqual(list[2].topicId, 'tp-future-5d')
    assert.strictEqual(list[2].bucket, 'next_7_days')
    assert.strictEqual(list[2].daysDiff, 5)
  })
})

describe('UNIT-011: PTS Sequential Test Number Generator', () => {
  const existingCards = [
    { testNo: 'PTS 01' },
    { testNo: 'PTS 02' },
    { testNo: 'CSAT 01' },
    { testNo: 'X 04' },
  ] as PtsCard[]

  it('generates PTS 03 for next standard PTS test', () => {
    assert.strictEqual(generateNextTestNo('PTS test', existingCards), 'PTS 03')
  })

  it('generates CSAT 02 for next CSAT test', () => {
    assert.strictEqual(generateNextTestNo('CSAT test', existingCards), 'CSAT 02')
  })

  it('generates X 05 for next Own test', () => {
    assert.strictEqual(generateNextTestNo('Own test', existingCards), 'X 05')
  })

  it('generates MOCK 01 when no existing mock test exists', () => {
    assert.strictEqual(generateNextTestNo('Mock test', existingCards), 'MOCK 01')
  })
})

describe('UNIT-012: PTS Topic Status Text Calculation', () => {
  const today = '2026-11-06'

  it('returns "Not studied" when done is false', () => {
    const topic = calculateTopicFields(
      { id: '1', label: 'Constitution', done: false, doneOn: null, revisionLog: [] },
      false,
      today
    )
    assert.strictEqual(topic.statusText, 'Not studied')
    assert.strictEqual(topic.nextDue, null)
  })

  it('returns "Paused, exam completed" when test is marked completed', () => {
    const topic = calculateTopicFields(
      { id: '2', label: 'Judiciary', done: true, doneOn: '2026-11-01', revisionLog: [] },
      true,
      today
    )
    assert.strictEqual(topic.statusText, 'Paused, exam completed')
  })

  it('returns "All revisions done" when revision stages match or exceed total gaps', () => {
    const topic = calculateTopicFields(
      {
        id: '3',
        label: 'Parliament',
        done: true,
        doneOn: '2026-10-01',
        revisionLog: ['2026-10-02', '2026-10-04', '2026-10-08', '2026-10-15'],
      },
      false,
      today,
      [1, 2, 4, 7]
    )
    assert.strictEqual(topic.statusText, 'All revisions done')
  })

  it('formats next revision step and short date for in-progress revision', () => {
    const topic = calculateTopicFields(
      { id: '4', label: 'Elections', done: true, doneOn: '2026-11-05', revisionLog: [] },
      false,
      today,
      [1, 2, 4, 7]
    )
    // 2026-11-05 + 1 day = 2026-11-06 (Today)
    assert.strictEqual(topic.nextDue, '2026-11-06')
    assert.strictEqual(topic.isDueToday, true)
    assert.strictEqual(topic.statusText, 'Rev 1 of 4, due 06 Nov')
  })
})

describe('E2E-002: PTS Upload Parser (parsePtsFile)', () => {
  it('parses valid JSON schedule array with topic deduplication', async () => {
    const json = JSON.stringify([
      {
        test_no: 'PTS 01',
        title: 'Polity Framework',
        type: 'PTS test',
        test_date: '2026-11-15',
        topics: ['Preamble', 'Preamble', 'Basic Structure'],
      },
    ])

    const file = new File([json], 'schedule.json', { type: 'application/json' })
    const res = await parsePtsFile(file)

    assert.strictEqual(res.errors.length, 0)
    assert.strictEqual(res.items.length, 1)
    assert.strictEqual(res.items[0].test_no, 'PTS 01')
    assert.deepStrictEqual(res.items[0].topics, ['Preamble', 'Basic Structure']) // Deduped
  })

  it('parses CSV schedule grouping multi-row topics under a single test', async () => {
    const csv = [
      'test_no,title,type,test_date,topic',
      'PTS 01,Modern History,PTS test,2026-11-20,1857 Revolt',
      'PTS 01,Modern History,PTS test,2026-11-20,Socio-Religious Movements',
      'PTS 02,Geography,PTS test,2026-11-25,Physical Geography',
    ].join('\r\n')

    const file = new File([csv], 'schedule.csv', { type: 'text/csv' })
    const res = await parsePtsFile(file)

    assert.strictEqual(res.errors.length, 0)
    assert.strictEqual(res.items.length, 2)
    assert.strictEqual(res.items[0].test_no, 'PTS 01')
    assert.strictEqual(res.items[0].topics.length, 2)
    assert.strictEqual(res.items[1].test_no, 'PTS 02')
    assert.strictEqual(res.items[1].topics.length, 1)
  })

  it('rejects unsupported file formats', async () => {
    const file = new File(['data'], 'schedule.pdf', { type: 'application/pdf' })
    const res = await parsePtsFile(file)
    assert.strictEqual(res.items.length, 0)
    assert(res.errors[0].includes('Unsupported file format'))
  })

  it('rejects files larger than 3 MB', async () => {
    const hugeFile = {
      name: 'large.json',
      size: 4 * 1024 * 1024,
      text: async () => '[]',
    } as unknown as File

    const res = await parsePtsFile(hugeFile)
    assert.strictEqual(res.items.length, 0)
    assert(res.errors[0].includes('3 MB limit'))
  })
})
