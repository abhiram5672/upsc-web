import type { SupabaseClient } from '@supabase/supabase-js'
import {
  DEFAULT_CA_SETTINGS,
  hasBeenRatedToday,
  markRead,
  nextReviewAfterRating,
  type CaPlanKind,
  type CaReviewEvent,
  type CaReviewGrade,
  type CaUserProgress,
  type CaUserReview,
  type CaUserSettings,
} from '@/lib/current-affairs/revision'
import { getKolkataTodayString } from '@/lib/kolkata-date'

const PAGE_SIZE = 500

export interface CaUserData {
  progress: Record<number, CaUserProgress>
  reviews: Record<number, CaUserReview>
  settings: CaUserSettings
}

function parseEvents(raw: unknown): CaReviewEvent[] {
  if (!Array.isArray(raw)) return []
  const out: CaReviewEvent[] = []
  for (const item of raw) {
    if (
      Array.isArray(item) &&
      item.length >= 2 &&
      typeof item[0] === 'string' &&
      (item[1] === 0 || item[1] === 1 || item[1] === 2 || item[1] === 3)
    ) {
      out.push([item[0], item[1]])
    }
  }
  return out
}

async function requireUserId(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    throw new Error('Please sign in to save your Current Affairs progress.')
  }
  return data.user.id
}

export async function loadCaUserDataRpc(
  supabase: SupabaseClient
): Promise<CaUserData> {
  const userId = await requireUserId(supabase)

  const progress: Record<number, CaUserProgress> = {}
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('ca_user_progress')
      .select('topic_id, read_on, saved, note, last_viewed_at')
      .eq('user_id', userId)
      .order('topic_id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    if (!data || data.length === 0) break
    for (const row of data) {
      const id = Number(row.topic_id)
      progress[id] = {
        topic_id: id,
        read_on: typeof row.read_on === 'string' ? row.read_on : null,
        saved: Boolean(row.saved),
        note: typeof row.note === 'string' ? row.note : '',
        last_viewed_at:
          typeof row.last_viewed_at === 'string' ? row.last_viewed_at : null,
      }
    }
    if (data.length < PAGE_SIZE) break
  }

  const reviews: Record<number, CaUserReview> = {}
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('ca_user_reviews')
      .select('topic_id, level, due_on, events')
      .eq('user_id', userId)
      .order('topic_id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    if (!data || data.length === 0) break
    for (const row of data) {
      const id = Number(row.topic_id)
      reviews[id] = {
        topic_id: id,
        level: Number(row.level ?? 0),
        due_on: String(row.due_on),
        events: parseEvents(row.events),
      }
    }
    if (data.length < PAGE_SIZE) break
  }

  const { data: settingsRow, error: settingsErr } = await supabase
    .from('ca_user_settings')
    .select('plan_kind, plan_num, plan_date, last_topic_id')
    .eq('user_id', userId)
    .maybeSingle()

  if (settingsErr) throw settingsErr

  const planKind: CaPlanKind =
    settingsRow?.plan_kind === 'deadline' ? 'deadline' : 'fixed'
  const settings: CaUserSettings = settingsRow
    ? {
        plan_kind: planKind,
        plan_num: Number(settingsRow.plan_num ?? DEFAULT_CA_SETTINGS.plan_num),
        plan_date:
          typeof settingsRow.plan_date === 'string'
            ? settingsRow.plan_date
            : null,
        last_topic_id:
          settingsRow.last_topic_id === null ||
          settingsRow.last_topic_id === undefined
            ? null
            : Number(settingsRow.last_topic_id),
      }
    : { ...DEFAULT_CA_SETTINGS }

  return { progress, reviews, settings }
}

export async function setCaTopicReadRpc(
  supabase: SupabaseClient,
  params: {
    topicId: number
    read: boolean
    today?: string
  }
): Promise<void> {
  const userId = await requireUserId(supabase)
  const today = params.today ?? getKolkataTodayString()

  if (params.read) {
    const initial = markRead(today)
    const { error: progressErr } = await supabase
      .from('ca_user_progress')
      .upsert(
        {
          user_id: userId,
          topic_id: params.topicId,
          read_on: today,
        },
        { onConflict: 'user_id,topic_id' }
      )
    if (progressErr) throw progressErr

    const { error: reviewErr } = await supabase
      .from('ca_user_reviews')
      .upsert(
        {
          user_id: userId,
          topic_id: params.topicId,
          level: initial.level,
          due_on: initial.dueOn,
          events: initial.events,
        },
        { onConflict: 'user_id,topic_id' }
      )
    if (reviewErr) throw reviewErr
  } else {
    const { error: progressErr } = await supabase
      .from('ca_user_progress')
      .upsert(
        {
          user_id: userId,
          topic_id: params.topicId,
          read_on: null,
        },
        { onConflict: 'user_id,topic_id' }
      )
    if (progressErr) throw progressErr

    const { error: reviewErr } = await supabase
      .from('ca_user_reviews')
      .delete()
      .eq('user_id', userId)
      .eq('topic_id', params.topicId)
    if (reviewErr) throw reviewErr
  }
}

export async function setCaTopicSavedRpc(
  supabase: SupabaseClient,
  params: { topicId: number; saved: boolean }
): Promise<void> {
  const userId = await requireUserId(supabase)
  const { error } = await supabase.from('ca_user_progress').upsert(
    {
      user_id: userId,
      topic_id: params.topicId,
      saved: params.saved,
    },
    { onConflict: 'user_id,topic_id' }
  )
  if (error) throw error
}

export async function saveCaTopicNoteRpc(
  supabase: SupabaseClient,
  params: { topicId: number; note: string }
): Promise<void> {
  const userId = await requireUserId(supabase)
  const { error } = await supabase.from('ca_user_progress').upsert(
    {
      user_id: userId,
      topic_id: params.topicId,
      note: params.note,
    },
    { onConflict: 'user_id,topic_id' }
  )
  if (error) throw error
}

export async function recordCaLastViewedRpc(
  supabase: SupabaseClient,
  params: { topicId: number }
): Promise<void> {
  const userId = await requireUserId(supabase)
  const nowIso = new Date().toISOString()

  const { error: progressErr } = await supabase
    .from('ca_user_progress')
    .upsert(
      {
        user_id: userId,
        topic_id: params.topicId,
        last_viewed_at: nowIso,
      },
      { onConflict: 'user_id,topic_id' }
    )
  if (progressErr) throw progressErr

  const { error: settingsErr } = await supabase
    .from('ca_user_settings')
    .upsert(
      {
        user_id: userId,
        last_topic_id: params.topicId,
        updated_at: nowIso,
      },
      { onConflict: 'user_id' }
    )
  if (settingsErr) throw settingsErr
}

export async function rateCaReviewRpc(
  supabase: SupabaseClient,
  params: {
    topicId: number
    currentReview: CaUserReview
    grade: CaReviewGrade
    today?: string
  }
): Promise<CaUserReview> {
  const userId = await requireUserId(supabase)
  const today = params.today ?? getKolkataTodayString()

  if (params.currentReview.due_on > today) {
    throw new Error('This topic is not due for revision yet.')
  }
  if (hasBeenRatedToday(params.currentReview, today)) {
    throw new Error('This topic has already been rated today.')
  }

  const next = nextReviewAfterRating(
    params.currentReview.level,
    params.grade,
    today
  )
  const nextEvents: CaReviewEvent[] = [
    ...params.currentReview.events,
    [today, params.grade],
  ]

  const updated: CaUserReview = {
    topic_id: params.topicId,
    level: next.level,
    due_on: next.dueOn,
    events: nextEvents,
  }

  const { error } = await supabase.from('ca_user_reviews').upsert(
    {
      user_id: userId,
      topic_id: updated.topic_id,
      level: updated.level,
      due_on: updated.due_on,
      events: updated.events,
    },
    { onConflict: 'user_id,topic_id' }
  )
  if (error) throw error

  return updated
}
