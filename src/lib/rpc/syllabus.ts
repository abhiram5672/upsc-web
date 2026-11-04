import type { SupabaseClient } from '@supabase/supabase-js'
import gsTemplate from '@/lib/syllabus/upsc-template.json'
import allOptionalTemplate from '@/lib/syllabus/optional/all-optional.json'
import { createClient } from '@/lib/supabase/client'
import { translateError } from '@/lib/errors/translate-error'
import type { SyllabusUploadItem } from '@/lib/syllabus/upload-schema'

export interface SyllabusTemplateItem {
  paper: string
  subject: string
  topic: string
  subtopics: string[]
}

export function normalizeSubject(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function getAvailableOptionalSubjects(): string[] {
  const subjects = new Set<string>()
  const items = allOptionalTemplate as unknown as SyllabusTemplateItem[]
  for (const item of items) {
    if (item.subject && typeof item.subject === 'string') {
      const trimmed = item.subject.trim()
      if (trimmed) subjects.add(trimmed)
    }
  }
  const sorted = Array.from(subjects).sort((a, b) => a.localeCompare(b))
  return ['Not decided yet', ...sorted]
}

export const UPSC_OPTIONAL_SUBJECTS = getAvailableOptionalSubjects()

export type OptionalSubject = string

export function subjectToSlug(subject: string): string {
  return subject
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export { setSubtopicDoneRpc, setTopicDoneRpc } from './syllabus-mutations'

export async function completeRevisionRpc(
  supabase: SupabaseClient,
  params: { p_topic_id: string }
) {
  return supabase.rpc('complete_revision', params)
}

export async function completeSubtopicRevisionRpc(
  supabase: SupabaseClient,
  params: { p_subtopic_id: string }
) {
  return supabase.rpc('complete_subtopic_revision', params)
}

export async function undoRevisionRpc(
  supabase: SupabaseClient,
  params: { p_topic_id: string }
) {
  return supabase.rpc('undo_revision', params)
}

export async function undoSubtopicRevisionRpc(
  supabase: SupabaseClient,
  params: { p_subtopic_id: string }
) {
  return supabase.rpc('undo_subtopic_revision', params)
}

export async function loadSyllabusTemplateRpc(
  supabase: SupabaseClient,
  params: { p_items: SyllabusTemplateItem[] }
) {
  return supabase.rpc('load_syllabus_template', params)
}

export interface BuildSyllabusResult {
  items: SyllabusTemplateItem[]
  gsCount: number
  optionalCount: number
  optionalAvailable: boolean
  optionalSubject: string | null
  note?: string
}

/**
 * Builds the syllabus list: all GS entries, plus matching optional entries
 * from src/lib/syllabus/optional/all-optional.json matching the chosen subject ignoring case,
 * punctuation, and extra spaces.
 */
export function buildSyllabusList(
  optionalSubject?: string | null
): BuildSyllabusResult {
  // GS template (paper GS1 to GS4, Prelims, etc.)
  const gsItems: SyllabusTemplateItem[] =
    (gsTemplate as unknown as SyllabusTemplateItem[]) || []
  const gsCount = gsItems.length

  const chosen = optionalSubject?.trim()

  if (!chosen || chosen === 'Not decided yet') {
    return {
      items: gsItems,
      gsCount,
      optionalCount: 0,
      optionalAvailable: true,
      optionalSubject: null,
      note: `Loaded ${gsCount} GS topics and 0 Optional topics.`,
    }
  }

  const normalizedChoice = normalizeSubject(chosen)
  const allOptional =
    (allOptionalTemplate as unknown as SyllabusTemplateItem[]) || []

  // Filter optional file to entries where subject matches user's choice (ignoring case, spaces, punctuation)
  const matchingOptional = allOptional.filter(
    (item) => normalizeSubject(item.subject || '') === normalizedChoice
  )

  if (matchingOptional.length === 0) {
    return {
      items: gsItems,
      gsCount,
      optionalCount: 0,
      optionalAvailable: false,
      optionalSubject: chosen,
      note: `No optional syllabus found for ${chosen}. Only the GS syllabus was loaded.`,
    }
  }

  return {
    items: [...gsItems, ...matchingOptional],
    gsCount,
    optionalCount: matchingOptional.length,
    optionalAvailable: true,
    optionalSubject: chosen,
    note: `Loaded ${gsCount} GS topics and ${matchingOptional.length} Optional topics.`,
  }
}

/**
 * Load UPSC Syllabus:
 * 1. Saves optional choice to profiles.optional_subject.
 * 2. Builds combined list (all GS entries + matching optional entries).
 * 3. Sends it in ONE call to load_syllabus_template RPC.
 */
export async function loadUpscSyllabus(
  supabase: SupabaseClient,
  params: { optionalSubject?: string | null }
): Promise<{
  count: number
  gsCount: number
  optionalCount: number
  optionalAvailable: boolean
  optionalSubject: string | null
  note?: string
}> {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const chosenOptional =
    params.optionalSubject && params.optionalSubject !== 'Not decided yet'
      ? params.optionalSubject.trim()
      : null

  // 1. Save optional choice to profiles.optional_subject before loading
  if (user) {
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ optional_subject: chosenOptional })
      .eq('id', user.id)

    if (profileError) {
      throw profileError
    }
  }

  // 2. Build syllabus list
  const { items, gsCount, optionalCount, optionalAvailable, note } =
    buildSyllabusList(params.optionalSubject)

  // 3. Call load_syllabus_template RPC in a single call
  const { error: rpcError } = await loadSyllabusTemplateRpc(supabase, {
    p_items: items,
  })

  if (rpcError) {
    throw rpcError
  }

  return {
    count: items.length,
    gsCount,
    optionalCount,
    optionalAvailable,
    optionalSubject: chosenOptional,
    note,
  }
}

export async function importSyllabusRpc(
  supabase: SupabaseClient,
  params: { p_items: SyllabusUploadItem[] }
) {
  return supabase.rpc('import_syllabus', params)
}

/**
 * Import syllabus items in batches of 100 topics.
 * Calls import_syllabus RPC for each batch and aggregates topics_added and subtopics_added.
 */
export async function importSyllabus(
  items: SyllabusUploadItem[],
  client?: SupabaseClient
): Promise<{ topics_added: number; subtopics_added: number }>
export async function importSyllabus(
  client: SupabaseClient,
  items: SyllabusUploadItem[]
): Promise<{ topics_added: number; subtopics_added: number }>
export async function importSyllabus(
  arg1: SyllabusUploadItem[] | SupabaseClient,
  arg2?: SyllabusUploadItem[] | SupabaseClient
): Promise<{ topics_added: number; subtopics_added: number }> {
  let items: SyllabusUploadItem[]
  let supabase: SupabaseClient

  if (Array.isArray(arg1)) {
    items = arg1
    supabase = (arg2 as SupabaseClient) ?? createClient()
  } else {
    supabase = arg1
    items = arg2 as SyllabusUploadItem[]
  }

  const BATCH_SIZE = 100
  let totalTopicsAdded = 0
  let totalSubtopicsAdded = 0

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE)
    const { data, error } = await supabase.rpc('import_syllabus', {
      p_items: batch,
    })

    if (error) {
      const translated = translateError(error, 'import_syllabus')
      const err = new Error(translated.message)
      Object.assign(err, translated)
      throw err
    }

    const row = Array.isArray(data) ? data[0] : data
    const topicsAdded =
      typeof row === 'object' && row !== null
        ? Number(row.topics_added ?? row.topicsAdded ?? 0)
        : 0
    const subtopicsAdded =
      typeof row === 'object' && row !== null
        ? Number(row.subtopics_added ?? row.subtopicsAdded ?? 0)
        : 0

    totalTopicsAdded += topicsAdded
    totalSubtopicsAdded += subtopicsAdded
  }

  return {
    topics_added: totalTopicsAdded,
    subtopics_added: totalSubtopicsAdded,
  }
}

