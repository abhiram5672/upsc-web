import type { SupabaseClient } from '@supabase/supabase-js'

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

export async function fetchNcertChapters(supabase: SupabaseClient, userId: string) {
  return supabase
    .from('ncert_chapters')
    .select('*')
    .eq('user_id', userId)
    .order('chapter_no', { ascending: true })
}

export async function toggleNcertChapter(
  supabase: SupabaseClient,
  id: string,
  done: boolean,
  doneOn: string | null
) {
  return supabase
    .from('ncert_chapters')
    .update({ done, done_on: doneOn })
    .eq('id', id)
}

export async function addNcertBook(
  supabase: SupabaseClient,
  userId: string,
  classLevel: string,
  subject: string,
  count: number
) {
  const rows = Array.from({ length: count }, (_, i) => ({
    user_id: userId,
    class_level: classLevel,
    subject: subject.trim(),
    chapter_no: i + 1,
    topic: '',
    done: false,
    done_on: null,
  }))
  return supabase.from('ncert_chapters').insert(rows)
}

export async function addNcertChapter(
  supabase: SupabaseClient,
  userId: string,
  classLevel: string,
  subject: string,
  chapterNo: number,
  topic: string = ''
) {
  return supabase.from('ncert_chapters').insert({
    user_id: userId,
    class_level: classLevel,
    subject: subject.trim(),
    chapter_no: chapterNo,
    topic: topic.trim(),
    done: false,
    done_on: null,
  })
}

export async function updateNcertChapter(
  supabase: SupabaseClient,
  id: string,
  updates: { chapter_no?: number; topic?: string }
) {
  return supabase
    .from('ncert_chapters')
    .update(updates)
    .eq('id', id)
}

export async function updateNcertBook(
  supabase: SupabaseClient,
  userId: string,
  oldClassLevel: string,
  oldSubject: string,
  newClassLevel: string,
  newSubject: string
) {
  return supabase
    .from('ncert_chapters')
    .update({
      class_level: newClassLevel,
      subject: newSubject.trim(),
    })
    .eq('user_id', userId)
    .ilike('class_level', escapeLikePattern(oldClassLevel))
    .ilike('subject', escapeLikePattern(oldSubject))
}

export async function deleteNcertBook(
  supabase: SupabaseClient,
  userId: string,
  classLevel: string,
  subject: string
) {
  return supabase
    .from('ncert_chapters')
    .delete()
    .eq('user_id', userId)
    .ilike('class_level', escapeLikePattern(classLevel))
    .ilike('subject', escapeLikePattern(subject))
}

export async function deleteNcertChapter(
  supabase: SupabaseClient,
  id: string
) {
  return supabase
    .from('ncert_chapters')
    .delete()
    .eq('id', id)
}

export async function batchToggleNcertBook(
  supabase: SupabaseClient,
  userId: string,
  classLevel: string,
  subject: string,
  done: boolean,
  doneOn: string | null
) {
  return supabase
    .from('ncert_chapters')
    .update({
      done,
      done_on: doneOn,
    })
    .eq('user_id', userId)
    .ilike('class_level', escapeLikePattern(classLevel))
    .ilike('subject', escapeLikePattern(subject))
}
