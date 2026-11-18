'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import {
  fetchClasses,
  updateClassStatus,
  insertClass,
  updateClass,
  deleteClass,
} from '@/lib/rpc/classes'

export type ClassStatus = 'Pending' | 'Attended' | 'Missed' | 'Watch again' | 'Cancelled'

export interface ClassItem {
  id: string
  user_id: string
  class_date: string
  start_time: string
  end_time: string
  subject: string
  teacher: string
  venue?: string
  status: ClassStatus
  hours: number
  sync_to_calendar?: boolean
  calendar_event_id?: string | null
  venueDropped?: boolean
}

function timeStringToMinutes(hhmmss: string): number {
  const parts = hhmmss.split(':')
  const h = parseInt(parts[0], 10) || 0
  const m = parseInt(parts[1], 10) || 0
  return h * 60 + m
}

export function useClassesData() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const todayStr = getKolkataTodayString()

  // Fetch all classes
  const query = useQuery<ClassItem[]>({
    queryKey: ['classes'],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        // Fallback demo classes
        return [
          {
            id: 'c1',
            user_id: 'demo',
            class_date: todayStr,
            start_time: '09:00',
            end_time: '11:00',
            subject: 'Indian Polity (Executive & Parliament)',
            teacher: 'Dr. M. Sharma',
            venue: 'Annex',
            status: 'Attended',
            hours: 2.0,
            sync_to_calendar: true,
            calendar_event_id: null,
          },
          {
            id: 'c2',
            user_id: 'demo',
            class_date: todayStr,
            start_time: '14:30',
            end_time: '16:00',
            subject: 'Economic Survey & Budget Analysis',
            teacher: 'Prof. V. Rao',
            venue: '',
            status: 'Pending',
            hours: 1.5,
            sync_to_calendar: true,
            calendar_event_id: null,
          },
          {
            id: 'c3',
            user_id: 'demo',
            class_date: '2026-10-31',
            start_time: '10:00',
            end_time: '12:00',
            subject: 'Modern Indian History (Freedom Struggle)',
            teacher: 'A. Verma',
            venue: 'Nalanda',
            status: 'Attended',
            hours: 2.0,
            sync_to_calendar: true,
            calendar_event_id: null,
          },
        ]
      }

      const { data, error } = await fetchClasses(supabase, user.id)

      if (error) throw error
      if (!data) return []

      return data.map((c) => {
        const start = String(c.start_time || '00:00').substring(0, 5)
        const end = String(c.end_time || '00:00').substring(0, 5)
        const durationMins = timeStringToMinutes(end) - timeStringToMinutes(start)
        const hours = Math.max(0, durationMins / 60.0)

        return {
          id: c.id,
          user_id: c.user_id,
          class_date: c.class_date,
          start_time: start,
          end_time: end,
          subject: c.subject,
          teacher: c.teacher || '',
          venue: c.venue || '',
          status: c.status as ClassStatus,
          hours,
          sync_to_calendar: c.sync_to_calendar ?? true,
          calendar_event_id: c.calendar_event_id || null,
        }
      })
    },
  })

  // Set class status mutation
  const setStatusMutation = useMutation<
    void,
    Error,
    { id: string; status: ClassStatus },
    { previousClasses?: ClassItem[]; previousDashboard?: unknown }
  >({
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ['classes'] })
      await queryClient.cancelQueries({ queryKey: ['dashboard'] })

      const previousClasses = queryClient.getQueryData<ClassItem[]>(['classes'])
      const previousDashboard = queryClient.getQueryData(['dashboard'])

      // Optimistically update classes cache only if that cache already exists; never set it to []
      if (previousClasses) {
        queryClient.setQueryData<ClassItem[]>(['classes'], (old) => {
          if (!old) return old
          return old.map((c) => (c.id === id ? { ...c, status } : c))
        })
      }

      // Optimistically update dashboard todayClasses cache only if it exists and has todayClasses
      if (
        previousDashboard &&
        typeof previousDashboard === 'object' &&
        'todayClasses' in previousDashboard &&
        Array.isArray((previousDashboard as { todayClasses: unknown }).todayClasses)
      ) {
        type DashboardData = {
          todayClasses?: ClassItem[]
          classHoursAttended?: number
          [key: string]: unknown
        }
        queryClient.setQueryData<DashboardData>(['dashboard'], (old) => {
          if (!old?.todayClasses) return old
          const updatedClasses = old.todayClasses.map((c: ClassItem) =>
            c.id === id ? { ...c, status } : c
          )
          const classHoursAttended = updatedClasses
            .filter((c: ClassItem) => c.status === 'Attended')
            .reduce((sum: number, c: ClassItem) => sum + (c.hours || 0), 0)

          return {
            ...old,
            todayClasses: updatedClasses,
            classHoursAttended,
          }
        })
      }

      return { previousClasses, previousDashboard }
    },
    mutationFn: async ({ id, status }) => {
      const { error } = await updateClassStatus(supabase, id, status)
      if (error) throw error
    },
    onError: (_err, _vars, context) => {
      if (context?.previousClasses) {
        queryClient.setQueryData(['classes'], context.previousClasses)
      }
      if (context?.previousDashboard) {
        queryClient.setQueryData(['dashboard'], context.previousDashboard)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['classes'], refetchType: 'all' })
      queryClient.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'all' })
    },
  })

  // Add class mutation
  const addClassMutation = useMutation<
    ClassItem,
    Error,
    {
      date: string
      start: string
      end: string
      subject: string
      teacher: string
      venue?: string
      sync_to_calendar?: boolean
    }
  >({
    mutationFn: async ({ date, start, end, subject, teacher, venue, sync_to_calendar = true }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const { data, error, venueDropped } = await insertClass(supabase, {
        user_id: user.id,
        class_date: date,
        start_time: `${start}:00`,
        end_time: `${end}:00`,
        subject: subject.trim(),
        teacher: teacher.trim(),
        venue: venue?.trim(),
        status: 'Pending',
        sync_to_calendar,
      })

      if (error || !data) throw error || new Error('Failed to insert class')

      return {
        id: data.id,
        user_id: data.user_id,
        class_date: data.class_date,
        start_time: start,
        end_time: end,
        subject: data.subject,
        teacher: data.teacher || '',
        venue: venueDropped ? '' : (data.venue || venue?.trim() || ''),
        venueDropped: Boolean(venueDropped),
        status: data.status as ClassStatus,
        hours: Math.max(0, (timeStringToMinutes(end) - timeStringToMinutes(start)) / 60),
        sync_to_calendar: data.sync_to_calendar ?? sync_to_calendar,
        calendar_event_id: data.calendar_event_id || null,
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // Edit class mutation
  const editClassMutation = useMutation<
    ClassItem,
    Error,
    {
      id: string
      date: string
      start: string
      end: string
      subject: string
      teacher: string
      venue?: string
      sync_to_calendar?: boolean
      calendar_event_id?: string | null
    }
  >({
    mutationFn: async ({ id, date, start, end, subject, teacher, venue, sync_to_calendar, calendar_event_id }) => {
      const { data, error } = await updateClass(supabase, id, {
        class_date: date,
        start_time: `${start}:00`,
        end_time: `${end}:00`,
        subject: subject.trim(),
        teacher: teacher.trim(),
        venue: venue?.trim(),
        sync_to_calendar,
        calendar_event_id,
      })

      if (error || !data) throw error || new Error('Failed to update class')

      return {
        id: data.id,
        user_id: data.user_id,
        class_date: data.class_date,
        start_time: start,
        end_time: end,
        subject: data.subject,
        teacher: data.teacher || '',
        venue: data.venue || venue?.trim() || '',
        status: data.status as ClassStatus,
        hours: Math.max(0, (timeStringToMinutes(end) - timeStringToMinutes(start)) / 60),
        sync_to_calendar: data.sync_to_calendar ?? sync_to_calendar,
        calendar_event_id: data.calendar_event_id || null,
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  // Delete class mutation
  const deleteClassMutation = useMutation<void, Error, { id: string }>({
    mutationFn: async ({ id }) => {
      const { error } = await deleteClass(supabase, id)
      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  return {
    ...query,
    classes: query.data || [],
    setStatus: setStatusMutation.mutateAsync,
    addClass: addClassMutation.mutateAsync,
    editClass: editClassMutation.mutateAsync,
    deleteClass: deleteClassMutation.mutateAsync,
  }
}
