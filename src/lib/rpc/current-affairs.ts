import type { SupabaseClient } from '@supabase/supabase-js'
import type { CaCue, CaSubject, CaTopic } from '@/lib/current-affairs/types'

const TOPICS_PAGE_SIZE = 500

function mapCue(raw: unknown): CaCue {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>
    return {
      prompt: typeof obj.prompt === 'string' ? obj.prompt : '',
      answer: typeof obj.answer === 'string' ? obj.answer : '',
      distractors: Array.isArray(obj.distractors)
        ? obj.distractors.map((d) => String(d))
        : [],
    }
  }
  return { prompt: '', answer: '', distractors: [] }
}

function mapTopicRow(
  row: Record<string, unknown>,
  subjectById: Map<number, string>
): CaTopic {
  const subjectId = Number(row.subject_id)
  return {
    id: Number(row.id),
    sort_order: Number(row.sort_order),
    title: String(row.title ?? ''),
    year: Number(row.year ?? 2026),
    month: Number(row.month),
    subject_id: subjectId,
    subject: subjectById.get(subjectId) ?? 'Other',
    source_page:
      row.source_page === null || row.source_page === undefined
        ? null
        : Number(row.source_page),
    facts: Array.isArray(row.facts) ? row.facts.map((f) => String(f)) : [],
    cue: mapCue(row.cue),
  }
}

export interface CaCatalog {
  subjects: CaSubject[]
  topics: CaTopic[]
}

export async function listCaSubjectsRpc(
  supabase: SupabaseClient
): Promise<CaSubject[]> {
  const { data, error } = await supabase
    .from('ca_subjects')
    .select('id, name, sort_order')
    .order('sort_order', { ascending: true })

  if (error) throw error

  return (data ?? []).map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    sort_order: Number(row.sort_order),
  }))
}

export async function listCaCatalogRpc(
  supabase: SupabaseClient
): Promise<CaCatalog> {
  const subjects = await listCaSubjectsRpc(supabase)
  const subjectById = new Map<number, string>(
    subjects.map((s) => [s.id, s.name])
  )

  const topics: CaTopic[] = []
  let from = 0

  while (true) {
    const to = from + TOPICS_PAGE_SIZE - 1
    const { data, error } = await supabase
      .from('ca_topics')
      .select(
        'id, sort_order, title, year, month, subject_id, source_page, facts, cue'
      )
      .order('sort_order', { ascending: true })
      .range(from, to)

    if (error) throw error
    if (!data || data.length === 0) break

    for (const row of data) {
      topics.push(mapTopicRow(row as Record<string, unknown>, subjectById))
    }

    if (data.length < TOPICS_PAGE_SIZE) break
    from += TOPICS_PAGE_SIZE
  }

  return { subjects, topics }
}
