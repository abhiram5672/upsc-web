import { describe, it } from 'node:test'
import assert from 'node:assert'
import { parseSyllabusFile } from './parse-upload'

describe('parseSyllabusFile', () => {
  it('1. parses a valid JSON file, deduplicating subtopics and trimming whitespace', async () => {
    const validJsonContent = JSON.stringify([
      {
        paper: 'GS1',
        subject: 'History of India',
        topic: 'Ancient India',
        subtopics: [
          '  Indus Valley Civilization  ',
          'Vedic Society',
          'Indus Valley Civilization', // Duplicate subtopic
        ],
        extraFieldIgnored: true,
      },
      {
        paper: 'GS2',
        subject: 'Indian Polity',
        topic: 'Indian Constitution',
        subtopics: ['Historical underpinnings', 'Basic Structure'],
      },
      {
        paper: 'GS3',
        subject: 'Economy',
        topic: 'Inclusive Growth',
        // subtopics omitted -> defaults to empty array
      },
    ])

    const file = new File([validJsonContent], 'syllabus.json', {
      type: 'application/json',
    })

    const result = await parseSyllabusFile(file)

    assert.strictEqual(result.errors.length, 0, `Expected 0 errors, got: ${result.errors.join('; ')}`)
    assert.strictEqual(result.items.length, 3)
    assert.strictEqual(result.counts.topics, 3)
    // 2 subtopics in topic 1 (deduped) + 2 in topic 2 + 0 in topic 3 = 4
    assert.strictEqual(result.counts.subtopics, 4)

    // Verify whitespace trimming and deduplication
    assert.deepStrictEqual(result.items[0], {
      paper: 'GS1',
      subject: 'History of India',
      topic: 'Ancient India',
      subtopics: ['Indus Valley Civilization', 'Vedic Society'],
    })

    assert.deepStrictEqual(result.items[2], {
      paper: 'GS3',
      subject: 'Economy',
      topic: 'Inclusive Growth',
      subtopics: [],
    })
  })

  it('2. returns errors and no items when JSON contains an invalid item', async () => {
    // 13 valid items, item 14 has missing topic
    const items: Array<Record<string, unknown>> = []
    for (let i = 1; i <= 13; i++) {
      items.push({
        paper: 'GS1',
        subject: 'History',
        topic: `Topic ${i}`,
        subtopics: [`Subtopic ${i}`],
      })
    }
    // Item 14 has no topic
    items.push({
      paper: 'GS2',
      subject: 'Polity',
      subtopics: ['Fundamental Rights'],
    })

    const file = new File([JSON.stringify(items)], 'invalid-syllabus.json', {
      type: 'application/json',
    })

    const result = await parseSyllabusFile(file)

    // Must return errors and no items
    assert.strictEqual(result.items.length, 0)
    assert.strictEqual(result.counts.topics, 0)
    assert.strictEqual(result.counts.subtopics, 0)
    assert(result.errors.length > 0)

    // Error must report problem with item number and field name
    const hasItem14TopicError = result.errors.some(
      (err) => err.includes('Item 14') && err.includes('topic')
    )
    assert.strictEqual(
      hasItem14TopicError,
      true,
      `Expected error about Item 14 topic, got: ${result.errors.join('; ')}`
    )
  })

  it('3. parses a CSV with quoted comma, grouping subtopics and handling blank subtopics', async () => {
    const csvContent = [
      'paper,subject,topic,subtopic',
      'GS1,History,Ancient India,Harappan Civilization',
      'GS1,History,Ancient India,Vedic Age',
      'GS1,History,Ancient India,Harappan Civilization', // Duplicate subtopic inside topic
      'GS1,History,Medieval India,', // Blank subtopic -> topic with no subtopics
      'GS2,Polity,Indian Constitution,"Historical underpinnings, evolution"', // Quoted field with comma
      'GS2,Polity,Indian Constitution,"Basic structure doctrine, amendments"',
    ].join('\r\n')

    const file = new File([csvContent], 'syllabus.csv', { type: 'text/csv' })

    const result = await parseSyllabusFile(file)

    assert.strictEqual(result.errors.length, 0, `Expected 0 errors, got: ${result.errors.join('; ')}`)
    assert.strictEqual(result.items.length, 3) // Ancient India, Medieval India, Indian Constitution
    assert.strictEqual(result.counts.topics, 3)
    assert.strictEqual(result.counts.subtopics, 4) // 2 + 0 + 2 = 4

    // Check Topic 1: Ancient India (duplicate subtopic removed)
    assert.deepStrictEqual(result.items[0], {
      paper: 'GS1',
      subject: 'History',
      topic: 'Ancient India',
      subtopics: ['Harappan Civilization', 'Vedic Age'],
    })

    // Check Topic 2: Medieval India (blank subtopic -> empty subtopics array)
    assert.deepStrictEqual(result.items[1], {
      paper: 'GS1',
      subject: 'History',
      topic: 'Medieval India',
      subtopics: [],
    })

    // Check Topic 3: Indian Constitution (handled quoted comma)
    assert.deepStrictEqual(result.items[2], {
      paper: 'GS2',
      subject: 'Polity',
      topic: 'Indian Constitution',
      subtopics: [
        'Historical underpinnings, evolution',
        'Basic structure doctrine, amendments',
      ],
    })
  })

  it('4. rejects files larger than 2 MB with clear message', async () => {
    const over2Mb = 2 * 1024 * 1024 + 10
    // Mock File size with a large object or sparse buffer
    const mockLargeFile = {
      name: 'huge.json',
      size: over2Mb,
      text: async () => '[]',
    } as unknown as File

    const result = await parseSyllabusFile(mockLargeFile)

    assert.strictEqual(result.items.length, 0)
    assert(result.errors.some((e) => e.toLowerCase().includes('2 mb')))
  })

  it('5. rejects files with more than 2,000 topics with clear message', async () => {
    const items = []
    for (let i = 1; i <= 2005; i++) {
      items.push({
        paper: 'GS1',
        subject: 'Subject',
        topic: `Topic ${i}`,
        subtopics: [],
      })
    }

    const file = new File([JSON.stringify(items)], 'too-many-topics.json', {
      type: 'application/json',
    })

    const result = await parseSyllabusFile(file)

    assert.strictEqual(result.items.length, 0)
    assert(result.errors.some((e) => e.includes('2,000')))
  })
})
