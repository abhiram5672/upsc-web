'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'

export interface NcertChapter {
  id: string
  classLevel: string
  subject: string
  chapterNo: number
  done: boolean
  doneOn: string | null
}

export const CLASS_LEVELS = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
]

export const DEMO_NCERT_CHAPTERS: NcertChapter[] = [
  // Class 6 History
  { id: 'nc-1', classLevel: 'Class 6', subject: 'Our Pasts - I (History)', chapterNo: 1, done: true, doneOn: '2026-10-20' },
  { id: 'nc-2', classLevel: 'Class 6', subject: 'Our Pasts - I (History)', chapterNo: 2, done: true, doneOn: '2026-10-21' },
  { id: 'nc-3', classLevel: 'Class 6', subject: 'Our Pasts - I (History)', chapterNo: 3, done: false, doneOn: null },
  { id: 'nc-4', classLevel: 'Class 6', subject: 'Our Pasts - I (History)', chapterNo: 4, done: false, doneOn: null },
  // Class 6 Geography
  { id: 'nc-5', classLevel: 'Class 6', subject: 'The Earth Our Habitat (Geography)', chapterNo: 1, done: true, doneOn: '2026-10-22' },
  { id: 'nc-6', classLevel: 'Class 6', subject: 'The Earth Our Habitat (Geography)', chapterNo: 2, done: true, doneOn: '2026-10-23' },
  { id: 'nc-7', classLevel: 'Class 6', subject: 'The Earth Our Habitat (Geography)', chapterNo: 3, done: true, doneOn: '2026-10-24' },
  // Class 11 Polity
  { id: 'nc-8', classLevel: 'Class 11', subject: 'Indian Constitution at Work (Polity)', chapterNo: 1, done: true, doneOn: '2026-10-28' },
  { id: 'nc-9', classLevel: 'Class 11', subject: 'Indian Constitution at Work (Polity)', chapterNo: 2, done: true, doneOn: '2026-10-29' },
  { id: 'nc-10', classLevel: 'Class 11', subject: 'Indian Constitution at Work (Polity)', chapterNo: 3, done: false, doneOn: null },
]

export function useNcertData() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  // 1. Fetch all NCERT chapters
  const query = useQuery<NcertChapter[]>({
    queryKey: ['ncert_chapters'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        return DEMO_NCERT_CHAPTERS
      }

      const { data, error } = await supabase
        .from('ncert_chapters')
        .select('*')
        .eq('user_id', user.id)
        .order('chapter_no', { ascending: true })

      if (error) throw error
      if (!data || data.length === 0) return []

      return data.map((row) => ({
        id: row.id,
        classLevel: row.class_level,
        subject: row.subject,
        chapterNo: row.chapter_no,
        done: Boolean(row.done),
        doneOn: row.done_on,
      }))
    },
  })

  // 2. Toggle chapter done
  const toggleChapterMutation = useMutation<
    void,
    Error,
    { id: string; done: boolean }
  >({
    mutationFn: async ({ id, done }) => {
      const { error } = await supabase.from('ncert_chapters').update({
        done,
        done_on: done ? new Date().toISOString().substring(0, 10) : null,
      }).eq('id', id)
      if (error) throw new Error(error.message)
    },
    onMutate: async ({ id, done }) => {
      await queryClient.cancelQueries({ queryKey: ['ncert_chapters'] })
      queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old) => {
        if (!old) return []
        return old.map((c) => (c.id === id ? { ...c, done, doneOn: done ? new Date().toISOString().substring(0, 10) : null } : c))
      })
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['ncert_chapters'] })
    },
  })

  // 3. Add NCERT book (multiple chapters)
  const addBookMutation = useMutation<
    void,
    Error,
    { classLevel: string; subject: string; count: number }
  >({
    mutationFn: async ({ classLevel, subject, count }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const rows = Array.from({ length: count }, (_, i) => ({
        user_id: user.id,
        class_level: classLevel,
        subject: subject.trim(),
        chapter_no: i + 1,
      }))

      const { error } = await supabase.from('ncert_chapters').insert(rows)
      if (error) throw new Error(error.message)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['ncert_chapters'] })
    },
  })

  // 4. Delete book
  const deleteBookMutation = useMutation<
    void,
    Error,
    { classLevel: string; subject: string }
  >({
    mutationFn: async ({ classLevel, subject }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const { error } = await supabase
        .from('ncert_chapters')
        .delete()
        .eq('user_id', user.id)
        .ilike('class_level', classLevel)
        .ilike('subject', subject)

      if (error) throw new Error(error.message)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['ncert_chapters'] })
    },
  })

  return {
    ...query,
    chapters: query.data || [],
    toggleChapter: toggleChapterMutation.mutateAsync,
    addBook: addBookMutation.mutateAsync,
    deleteBook: deleteBookMutation.mutateAsync,
  }
}
