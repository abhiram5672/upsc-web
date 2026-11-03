import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import { parseSyllabusFile } from './parse-upload'

const EXPECTED_AI_PROMPT = `Read the attached PDF or image. Create a downloadable file named upsc-syllabus.json that contains only a valid JSON array. Do not paste the JSON as text in the chat. Do not add explanations or code fences.

Each item must be an object with these keys:
- "paper": one of GS1, GS2, GS3, GS4, or Optional
- "subject": the section heading (for example "Ancient History")
- "topic": the numbered or bulleted heading
- "subtopics": an array of the sub-points under that topic (use [] if there are none)

Use only text from the attachment and keep the wording exact. Do not invent, summarize, or merge content.

Assign papers this way:
- GS1: history, geography, Indian society, and social justice
- GS2: polity, governance, and international relations
- GS3: economy, science and technology, environment, internal security, and disaster management
- GS4: ethics, integrity, and aptitude
- Optional subjects: paper "Optional", with the subject name

When the file is ready, give me the download link.

If you cannot create files, output only the JSON in one code block, with no other text.`

const EXPECTED_FALLBACK_TEXT = `If the AI gives you a download link, click it and save the file. If it only shows text, copy the code block, paste it into Notepad, and save it as upsc-syllabus.json.`

describe('Syllabus Upload Flow & Browser Actions', () => {
  it('1. verifies all three download templates are present, accessible, and valid', async () => {
    // 1. syllabus-example.json
    const jsonPath = path.resolve('public/templates/syllabus-example.json')
    assert(fs.existsSync(jsonPath), 'syllabus-example.json must exist in public/templates')
    const jsonRaw = fs.readFileSync(jsonPath, 'utf8')
    const jsonParsed = JSON.parse(jsonRaw)
    assert(Array.isArray(jsonParsed), 'Example JSON must be an array')
    assert.strictEqual(jsonParsed.length, 2, 'Example JSON must have 2 sample topics')
    for (const item of jsonParsed) {
      assert(['GS1', 'GS2', 'GS3', 'GS4', 'Optional'].includes(item.paper))
      assert(typeof item.subject === 'string' && item.subject.length > 0)
      assert(typeof item.topic === 'string' && item.topic.length > 0)
      assert(Array.isArray(item.subtopics))
    }

    // 2. syllabus-example.csv
    const csvPath = path.resolve('public/templates/syllabus-example.csv')
    assert(fs.existsSync(csvPath), 'syllabus-example.csv must exist in public/templates')
    const csvContent = fs.readFileSync(csvPath, 'utf8')
    assert(csvContent.startsWith('paper,subject,topic,subtopic'), 'CSV must have correct header')
    assert(csvContent.includes('"Indian Constitution —'), 'CSV must quote topic with comma')

    // Parse CSV with parseSyllabusFile
    const csvFile = new File([csvContent], 'syllabus-example.csv', { type: 'text/csv' })
    const csvResult = await parseSyllabusFile(csvFile)
    assert.strictEqual(csvResult.errors.length, 0, `CSV parse errors: ${csvResult.errors.join('; ')}`)
    assert.strictEqual(csvResult.items.length, 2, 'CSV must yield 2 topics')
    assert.strictEqual(csvResult.counts.topics, 2)
    assert.strictEqual(csvResult.counts.subtopics, 8)

    // 3. upsc-gs-template.json
    const fullJsonPath = path.resolve('public/templates/upsc-gs-template.json')
    assert(fs.existsSync(fullJsonPath), 'upsc-gs-template.json must exist in public/templates')
    const fullJsonRaw = fs.readFileSync(fullJsonPath, 'utf8')
    const fullJsonParsed = JSON.parse(fullJsonRaw)
    assert(Array.isArray(fullJsonParsed) && fullJsonParsed.length > 0)
    assert.strictEqual(fullJsonParsed.length, 70, 'Full template must contain 70 topics')
  })

  it('2. verifies the AI prompt text exact match', () => {
    // Read upload-syllabus-modal.tsx to ensure the exact prompt is used
    const modalPath = path.resolve('src/components/features/syllabus/upload-syllabus-modal.tsx')
    const modalCode = fs.readFileSync(modalPath, 'utf8')
    assert(modalCode.includes(EXPECTED_AI_PROMPT), 'Modal must contain exact AI prompt text')
    assert(modalCode.includes(EXPECTED_FALLBACK_TEXT), 'Modal must contain exact fallback text')
  })

  it('3. tests upload of example JSON and verifies non-duplication on re-upload', async () => {
    const jsonPath = path.resolve('public/templates/syllabus-example.json')
    const jsonRaw = fs.readFileSync(jsonPath, 'utf8')
    const file = new File([jsonRaw], 'syllabus-example.json', { type: 'application/json' })

    const parseResult = await parseSyllabusFile(file)
    assert.strictEqual(parseResult.errors.length, 0)
    assert.strictEqual(parseResult.items.length, 2)
    assert.strictEqual(parseResult.counts.topics, 2)
    assert.strictEqual(parseResult.counts.subtopics, 8)

    // Simulate import state (matching the hook duplicate-prevention logic)
    interface LocalTopic {
      paper: string
      subject: string
      topic: string
      subtopics: string[]
    }
    const store: LocalTopic[] = []

    function simulateImport(items: typeof parseResult.items) {
      let topicsAdded = 0
      let subtopicsAdded = 0

      for (const item of items) {
        const exists = store.some(
          (t) =>
            t.paper.trim().toLowerCase() === item.paper.trim().toLowerCase() &&
            t.subject.trim().toLowerCase() === item.subject.trim().toLowerCase() &&
            t.topic.trim().toLowerCase() === item.topic.trim().toLowerCase()
        )

        if (!exists) {
          store.push({
            paper: item.paper,
            subject: item.subject,
            topic: item.topic,
            subtopics: [...item.subtopics],
          })
          topicsAdded++
          subtopicsAdded += item.subtopics.length
        }
      }

      return { topics_added: topicsAdded, subtopics_added: subtopicsAdded }
    }

    // First upload: 2 topics and 8 subtopics added
    const firstResult = simulateImport(parseResult.items)
    assert.strictEqual(firstResult.topics_added, 2, 'First upload should add 2 topics')
    assert.strictEqual(firstResult.subtopics_added, 8, 'First upload should add 8 subtopics')
    assert.strictEqual(store.length, 2, 'Store should now have 2 topics')

    // Second upload (re-upload same file): nothing duplicates!
    const secondResult = simulateImport(parseResult.items)
    assert.strictEqual(secondResult.topics_added, 0, 'Second upload should add 0 topics (skipped)')
    assert.strictEqual(secondResult.subtopics_added, 0, 'Second upload should add 0 subtopics (skipped)')
    assert.strictEqual(store.length, 2, 'Store should still have exactly 2 topics')
  })
})
