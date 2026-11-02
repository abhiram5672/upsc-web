import type { SupabaseClient } from '@supabase/supabase-js'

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
