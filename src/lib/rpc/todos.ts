import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import type { SupabaseClient } from '@supabase/supabase-js'

export interface JoinedTopic {
  id?: string
  paper: string
  subject: string
  topic: string
}

export interface JoinedSubtopic {
  id?: string
  name: string
  done?: boolean
  done_on?: string | null
  revision_log?: string[]
  next_due?: string | null
}

export interface JoinedPtsTopic {
  id: string
  test_id: string
  label: string
  done?: boolean
  done_on?: string | null
  revision_log?: string[]
  next_due?: string | null
  test?: {
    id: string
    test_no: string
    title: string
  } | null
}

export interface TodoItem {
  id: string
  user_id: string
  due_date: string
  topic_id: string | null
  subtopic_id: string | null
  pts_topic_id?: string | null
  done: boolean
  done_on: string | null
  created_at: string
  topic: JoinedTopic | null
  subtopic: JoinedSubtopic | null
  pts_topic?: JoinedPtsTopic | null
}

export interface CreateTodoParams {
  dueDate: string
  topicId?: string | null
  subtopicId?: string | null
  ptsTopicId?: string | null
}

const TODO_SELECT = `
  id,
  user_id,
  due_date,
  topic_id,
  subtopic_id,
  pts_topic_id,
  done,
  done_on,
  created_at,
  topic:topics (
    id,
    paper,
    subject,
    topic
  ),
  subtopic:subtopics (
    id,
    name,
    done,
    done_on,
    revision_log,
    next_due
  ),
  pts_topic:pts_topics (
    id,
    test_id,
    label,
    done,
    done_on,
    revision_log,
    next_due,
    test:pts_tests (
      id,
      test_no,
      title
    )
  )
`

function mapTodoRow(row: Record<string, unknown>): TodoItem {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    due_date: String(row.due_date),
    topic_id: (row.topic_id as string | null) ?? null,
    subtopic_id: (row.subtopic_id as string | null) ?? null,
    pts_topic_id: (row.pts_topic_id as string | null) ?? null,
    done: Boolean(row.done),
    done_on: (row.done_on as string | null) ?? null,
    created_at: String(row.created_at),
    topic: Array.isArray(row.topic)
      ? (row.topic[0] as JoinedTopic | undefined) ?? null
      : (row.topic as JoinedTopic | null) ?? null,
    subtopic: Array.isArray(row.subtopic)
      ? (row.subtopic[0] as JoinedSubtopic | undefined) ?? null
      : (row.subtopic as JoinedSubtopic | null) ?? null,
    pts_topic: Array.isArray(row.pts_topic)
      ? (row.pts_topic[0] as JoinedPtsTopic | undefined) ?? null
      : (row.pts_topic as JoinedPtsTopic | null) ?? null,
  }
}

/**
 * Fetch the current user's todos for that due_date, joined with topic
 * (paper, subject, topic) and subtopic name. Filter by user_id = current user.
 */
export async function listTodosForDate(
  date: string,
  client?: SupabaseClient
): Promise<TodoItem[]> {
  const supabase = client ?? createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return []
  }

  const { data, error } = await supabase
    .from('todos')
    .select(TODO_SELECT)
    .eq('user_id', user.id)
    .eq('due_date', date)
    .order('created_at', { ascending: true })

  if (error) {
    throw error
  }

  const rows = (data as unknown as Array<Record<string, unknown>>) || []
  return rows.map(mapTodoRow)
}

/**
 * Fetch all todos for the current user, joined with topic, subtopic and exam topic.
 */
export async function listUserTodos(
  client?: SupabaseClient
): Promise<TodoItem[]> {
  const supabase = client ?? createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return []
  }

  const { data, error } = await supabase
    .from('todos')
    .select(TODO_SELECT)
    .eq('user_id', user.id)
    .order('due_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }

  const rows = (data as unknown as Array<Record<string, unknown>>) || []
  return rows.map(mapTodoRow)
}

/**
 * Insert one row into todos. A to-do must have a topic, subtopic, or exam topic.
 */
export async function createTodo(
  { dueDate, topicId, subtopicId, ptsTopicId }: CreateTodoParams,
  client?: SupabaseClient
): Promise<TodoItem> {
  const trimmedPtsTopicId = ptsTopicId?.trim() || null
  const trimmedTopicId = trimmedPtsTopicId ? null : (topicId?.trim() || null)
  const trimmedSubtopicId = trimmedPtsTopicId ? null : (subtopicId?.trim() || null)

  if (!trimmedTopicId && !trimmedSubtopicId && !trimmedPtsTopicId) {
    throw new Error('A to-do must have a topic, subtopic, or exam topic.')
  }

  const supabase = client ?? createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('User is not authenticated.')
  }

  const { data, error } = await supabase
    .from('todos')
    .insert({
      user_id: user.id,
      due_date: dueDate,
      topic_id: trimmedTopicId,
      subtopic_id: trimmedSubtopicId,
      pts_topic_id: trimmedPtsTopicId,
      done: false,
      done_on: null,
    })
    .select(TODO_SELECT)
    .single()

  if (error) {
    throw error
  }

  return mapTodoRow(data as unknown as Record<string, unknown>)
}

/**
 * Update done and done_on for one todo item.
 */
export async function setTodoDone(
  id: string,
  done: boolean,
  client?: SupabaseClient
) {
  const supabase = client ?? createClient()
  const done_on = done ? getKolkataTodayString() : null

  const { data, error } = await supabase
    .from('todos')
    .update({
      done,
      done_on,
    })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw error
  }

  return data
}

/**
 * Delete one todo item.
 */
export async function deleteTodo(
  id: string,
  client?: SupabaseClient
): Promise<boolean> {
  const supabase = client ?? createClient()

  const { error } = await supabase.from('todos').delete().eq('id', id)

  if (error) {
    throw error
  }

  return true
}
