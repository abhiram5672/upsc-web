import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { validateCaContent } from '../src/lib/current-affairs/helpers'
import type { CaContentFile } from '../src/lib/current-affairs/types'

const BATCH_SIZE = 200
const CONTENT_PATH = path.resolve(
  process.cwd(),
  'data/current-affairs/current-affairs-content.json'
)

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size))
  }
  return out
}

async function main() {
  const confirmed = process.argv.includes('--yes')
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      'Missing required environment variables: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    )
    process.exit(1)
  }

  let targetHost: string
  try {
    targetHost = new URL(supabaseUrl).host
  } catch {
    console.error('NEXT_PUBLIC_SUPABASE_URL is not a valid URL.')
    process.exit(1)
  }

  if (!fs.existsSync(CONTENT_PATH)) {
    console.error(`Content file not found: ${CONTENT_PATH}`)
    process.exit(1)
  }

  const raw = JSON.parse(fs.readFileSync(CONTENT_PATH, 'utf8')) as CaContentFile
  const validation = validateCaContent(raw)
  if (!validation.valid) {
    console.error(`Validation failed with ${validation.errors.length} error(s):`)
    for (const err of validation.errors.slice(0, 20)) {
      console.error(`  - ${err}`)
    }
    if (validation.errors.length > 20) {
      console.error(`  ...and ${validation.errors.length - 20} more.`)
    }
    process.exit(1)
  }

  console.log(`Target Supabase host: ${targetHost}`)
  console.log(
    `Validated ${raw.topics.length} topics and ${raw.january_quiz?.length ?? 0} January quiz questions.`
  )

  if (!confirmed) {
    console.log('Dry run only. Re-run with --yes to write to the target database.')
    process.exit(0)
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Build ordered unique subjects from the content file
  const subjectNames: string[] = []
  const subjectIdByName = new Map<string, number>()
  for (const topic of raw.topics) {
    if (!subjectIdByName.has(topic.subject)) {
      const id = subjectNames.length + 1
      subjectNames.push(topic.subject)
      subjectIdByName.set(topic.subject, id)
    }
  }

  const subjectRows = subjectNames.map((name, index) => ({
    id: index + 1,
    name,
    sort_order: index + 1,
  }))

  const { error: subjectErr } = await supabase
    .from('ca_subjects')
    .upsert(subjectRows, { onConflict: 'id' })
  if (subjectErr) {
    console.error('Failed to upsert ca_subjects:', subjectErr.message)
    process.exit(1)
  }

  const topicRows = raw.topics.map((topic) => ({
    id: topic.id,
    sort_order: topic.sort_order,
    title: topic.title,
    year: topic.year ?? 2026,
    month: topic.month,
    subject_id: subjectIdByName.get(topic.subject)!,
    source_page: topic.source_page ?? null,
    facts: topic.facts,
    cue: topic.cue,
  }))

  for (const batch of chunk(topicRows, BATCH_SIZE)) {
    const { error } = await supabase
      .from('ca_topics')
      .upsert(batch, { onConflict: 'id' })
    if (error) {
      console.error('Failed to upsert ca_topics batch:', error.message)
      process.exit(1)
    }
  }

  const quizRows = (raw.january_quiz ?? []).map((q, index) => ({
    id: index + 1,
    prompt: q.prompt,
    options: q.options,
    correct_index: q.correct_index,
    explanation: q.explanation ?? null,
    item_id: q.item_id ?? null,
  }))

  for (const batch of chunk(quizRows, BATCH_SIZE)) {
    const { error } = await supabase
      .from('ca_january_quiz')
      .upsert(batch, { onConflict: 'id' })
    if (error) {
      console.error('Failed to upsert ca_january_quiz batch:', error.message)
      process.exit(1)
    }
  }

  // Print summary counts
  const countsByMonth: Record<number, number> = {}
  const countsBySubject: Record<string, number> = {}
  for (const topic of raw.topics) {
    countsByMonth[topic.month] = (countsByMonth[topic.month] ?? 0) + 1
    countsBySubject[topic.subject] = (countsBySubject[topic.subject] ?? 0) + 1
  }

  console.log('\nImport complete:')
  console.log(`  Subjects: ${subjectRows.length}`)
  console.log('  Topics per month:')
  for (let m = 1; m <= 11; m++) {
    console.log(`    Month ${m}: ${countsByMonth[m] ?? 0}`)
  }
  console.log('  Topics per subject:')
  for (const name of subjectNames) {
    console.log(`    ${name}: ${countsBySubject[name] ?? 0}`)
  }
  console.log(`  January quiz questions: ${quizRows.length}`)
}

main().catch((err) => {
  console.error('Unexpected import error:', err instanceof Error ? err.message : String(err))
  process.exit(1)
})
