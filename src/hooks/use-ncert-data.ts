'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import {
  fetchNcertChapters,
  toggleNcertChapter,
  addNcertBook,
  addNcertChapter,
  updateNcertChapter,
  updateNcertBook,
  deleteNcertBook,
  deleteNcertChapter,
  batchToggleNcertBook,
} from '@/lib/rpc/ncert'

export interface NcertChapter {
  id: string
  classLevel: string
  subject: string
  chapterNo: number
  topic?: string | null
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
  { id: 'nc-1', classLevel: 'Class 6', subject: 'Our Pasts - I (History)', chapterNo: 1, topic: 'What, Where, How and When?', done: true, doneOn: '2026-10-20' },
  { id: 'nc-2', classLevel: 'Class 6', subject: 'Our Pasts - I (History)', chapterNo: 2, topic: 'From Hunting-Gathering to Growing Food', done: true, doneOn: '2026-10-21' },
  { id: 'nc-3', classLevel: 'Class 6', subject: 'Our Pasts - I (History)', chapterNo: 3, topic: 'In the Earliest Cities', done: false, doneOn: null },
  { id: 'nc-4', classLevel: 'Class 6', subject: 'Our Pasts - I (History)', chapterNo: 4, topic: 'What Books and Burials Tell Us', done: false, doneOn: null },
  // Class 6 Geography
  { id: 'nc-5', classLevel: 'Class 6', subject: 'The Earth Our Habitat (Geography)', chapterNo: 1, topic: 'The Earth in the Solar System', done: true, doneOn: '2026-10-22' },
  { id: 'nc-6', classLevel: 'Class 6', subject: 'The Earth Our Habitat (Geography)', chapterNo: 2, topic: 'Globe: Latitudes and Longitudes', done: true, doneOn: '2026-10-23' },
  { id: 'nc-7', classLevel: 'Class 6', subject: 'The Earth Our Habitat (Geography)', chapterNo: 3, topic: 'Motions of the Earth', done: true, doneOn: '2026-10-24' },
  // Class 11 Polity
  { id: 'nc-8', classLevel: 'Class 11', subject: 'Indian Constitution at Work (Polity)', chapterNo: 1, topic: 'Constitution: Why and How?', done: true, doneOn: '2026-10-28' },
  { id: 'nc-9', classLevel: 'Class 11', subject: 'Indian Constitution at Work (Polity)', chapterNo: 2, topic: 'Rights in the Indian Constitution', done: true, doneOn: '2026-10-29' },
  { id: 'nc-10', classLevel: 'Class 11', subject: 'Indian Constitution at Work (Polity)', chapterNo: 3, topic: 'Election and Representation', done: false, doneOn: null },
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

      const { data, error } = await fetchNcertChapters(supabase, user.id)

      if (error) throw error
      if (!data || data.length === 0) return []

      return data.map((row) => ({
        id: row.id,
        classLevel: row.class_level,
        subject: row.subject,
        chapterNo: row.chapter_no,
        topic: row.topic || null,
        done: Boolean(row.done),
        doneOn: row.done_on,
      }))
    },
  })

  // 2. Toggle single chapter
  const toggleChapterMutation = useMutation<
    void,
    Error,
    { id: string; done: boolean }
  >({
    mutationFn: async ({ id, done }) => {
      const { data: { user } } = await supabase.auth.getUser()
      const doneOn = done ? getKolkataTodayString() : null

      if (!user) {
        queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old) => {
          if (!old) return []
          return old.map((c) => (c.id === id ? { ...c, done, doneOn } : c))
        })
        return
      }

      const { error } = await toggleNcertChapter(supabase, id, done, doneOn)
      if (error) throw error
    },
    onMutate: async ({ id, done }) => {
      await queryClient.cancelQueries({ queryKey: ['ncert_chapters'] })
      queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old) => {
        if (!old) return []
        const doneOn = done ? getKolkataTodayString() : null
        return old.map((c) => (c.id === id ? { ...c, done, doneOn } : c))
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
      if (!user) {
        const newChapters: NcertChapter[] = Array.from({ length: count }, (_, i) => ({
          id: `demo-${Date.now()}-${i}`,
          classLevel,
          subject: subject.trim(),
          chapterNo: i + 1,
          topic: null,
          done: false,
          doneOn: null,
        }))
        queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old = []) => [
          ...old,
          ...newChapters,
        ])
        return
      }

      const { error } = await addNcertBook(supabase, user.id, classLevel, subject, count)
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['ncert_chapters'] })
    },
  })

  // 4. Edit Book (rename subject or change class)
  const editBookMutation = useMutation<
    void,
    Error,
    { oldClassLevel: string; oldSubject: string; newClassLevel: string; newSubject: string }
  >({
    mutationFn: async ({ oldClassLevel, oldSubject, newClassLevel, newSubject }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old = []) =>
          old.map((c) =>
            c.classLevel.toLowerCase() === oldClassLevel.toLowerCase() &&
            c.subject.toLowerCase() === oldSubject.toLowerCase()
              ? { ...c, classLevel: newClassLevel, subject: newSubject.trim() }
              : c
          )
        )
        return
      }

      const { error } = await updateNcertBook(
        supabase,
        user.id,
        oldClassLevel,
        oldSubject,
        newClassLevel,
        newSubject
      )
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['ncert_chapters'] })
    },
  })

  // 5. Delete Book
  const deleteBookMutation = useMutation<
    void,
    Error,
    { classLevel: string; subject: string }
  >({
    mutationFn: async ({ classLevel, subject }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old = []) =>
          old.filter(
            (c) =>
              !(
                c.classLevel.toLowerCase() === classLevel.toLowerCase() &&
                c.subject.toLowerCase() === subject.toLowerCase()
              )
          )
        )
        return
      }

      const { error } = await deleteNcertBook(supabase, user.id, classLevel, subject)
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['ncert_chapters'] })
    },
  })

  // 6. Add individual chapter to a book
  const addChapterMutation = useMutation<
    void,
    Error,
    { classLevel: string; subject: string; chapterNo: number; topic?: string }
  >({
    mutationFn: async ({ classLevel, subject, chapterNo, topic = '' }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        const newChapter: NcertChapter = {
          id: `demo-${Date.now()}`,
          classLevel,
          subject: subject.trim(),
          chapterNo,
          topic: topic.trim() || null,
          done: false,
          doneOn: null,
        }
        queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old = []) => [
          ...old,
          newChapter,
        ])
        return
      }

      const { error } = await addNcertChapter(
        supabase,
        user.id,
        classLevel,
        subject,
        chapterNo,
        topic
      )
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['ncert_chapters'] })
    },
  })

  // 7. Edit chapter details (number and/or topic)
  const editChapterMutation = useMutation<
    void,
    Error,
    { id: string; chapterNo?: number; topic?: string }
  >({
    mutationFn: async ({ id, chapterNo, topic }) => {
      const { data: { user } } = await supabase.auth.getUser()
      const updates: { chapter_no?: number; topic?: string } = {}
      if (chapterNo !== undefined) updates.chapter_no = chapterNo
      if (topic !== undefined) updates.topic = topic.trim()

      if (!user) {
        queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old = []) =>
          old.map((c) =>
            c.id === id
              ? {
                  ...c,
                  chapterNo: chapterNo ?? c.chapterNo,
                  topic: topic !== undefined ? topic.trim() || null : c.topic,
                }
              : c
          )
        )
        return
      }

      const { error } = await updateNcertChapter(supabase, id, updates)
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['ncert_chapters'] })
    },
  })

  // 8. Delete individual chapter
  const deleteChapterMutation = useMutation<
    void,
    Error,
    { id: string }
  >({
    mutationFn: async ({ id }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old = []) =>
          old.filter((c) => c.id !== id)
        )
        return
      }

      const { error } = await deleteNcertChapter(supabase, id)
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['ncert_chapters'] })
    },
  })

  // 9. Batch mark book chapters as done or undone
  const batchToggleBookMutation = useMutation<
    void,
    Error,
    { classLevel: string; subject: string; done: boolean }
  >({
    mutationFn: async ({ classLevel, subject, done }) => {
      const { data: { user } } = await supabase.auth.getUser()
      const doneOn = done ? getKolkataTodayString() : null

      if (!user) {
        queryClient.setQueryData<NcertChapter[]>(['ncert_chapters'], (old = []) =>
          old.map((c) =>
            c.classLevel.toLowerCase() === classLevel.toLowerCase() &&
            c.subject.toLowerCase() === subject.toLowerCase()
              ? { ...c, done, doneOn }
              : c
          )
        )
        return
      }

      const { error } = await batchToggleNcertBook(
        supabase,
        user.id,
        classLevel,
        subject,
        done,
        doneOn
      )
      if (error) throw error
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
    editBook: editBookMutation.mutateAsync,
    deleteBook: deleteBookMutation.mutateAsync,
    addChapter: addChapterMutation.mutateAsync,
    editChapter: editChapterMutation.mutateAsync,
    deleteChapter: deleteChapterMutation.mutateAsync,
    batchToggleBook: batchToggleBookMutation.mutateAsync,
  }
}
