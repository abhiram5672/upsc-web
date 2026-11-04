'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { parseAppSettings, type AppSettings, DEFAULT_APP_SETTINGS } from '@/lib/settings'
import { allocationFor, type Allocation } from '@/lib/allocation'
import { bucketRevisions, daysOverdue, type TopicItem } from '@/lib/revisions'

export interface ClassRow {
  id: string
  user_id: string
  class_date: string
  start_time: string
  end_time: string
  subject: string
  teacher: string
  status: 'Pending' | 'Attended' | 'Missed' | 'Watch again' | 'Cancelled'
  hours: number
}

export interface TimeLogRow {
  id: string
  user_id: string
  log_date: string
  subject: string
  topic: string
  activity: 'ca' | 'aw' | 'rev'
  start_time: string
  end_time: string
  durationHours: number
}

export interface DashboardData {
  todayDateStr: string
  classHoursAttended: number
  totalClassHoursToday: number
  todayClasses: ClassRow[]
  settings: AppSettings
  allocation: Allocation
  hoursStudiedToday: number
  hoursCaStudied: number
  hoursAwStudied: number
  hoursRevStudied: number
  revisionsDue: TopicItem[]
  overdueCount: number
  dueTodayCount: number
}

function timeStringToMinutes(hhmmss: string): number {
  const parts = hhmmss.split(':')
  const h = parseInt(parts[0], 10) || 0
  const m = parseInt(parts[1], 10) || 0
  return h * 60 + m
}

export function useDashboardData() {
  const supabase = createClient()

  return useQuery<DashboardData, Error>({
    queryKey: ['dashboard'],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const todayStr = getKolkataTodayString()
      // 1. Get current authenticated user
      const {
        data: { user },
      } = await supabase.auth.getUser()

      const uid = user?.id

      if (!uid) {
        // Fallback for unauthenticated preview mode
        const defaultAlloc = allocationFor(0, DEFAULT_APP_SETTINGS)
        return {
          todayDateStr: todayStr,
          classHoursAttended: 0,
          totalClassHoursToday: 0,
          todayClasses: [],
          settings: DEFAULT_APP_SETTINGS,
          allocation: defaultAlloc,
          hoursStudiedToday: 0,
          hoursCaStudied: 0,
          hoursAwStudied: 0,
          hoursRevStudied: 0,
          revisionsDue: [],
          overdueCount: 0,
          dueTodayCount: 0,
        }
      }

      // 2. Fetch parallel data using same Supabase queries as Flutter services
      const [classesRes, settingsRes, topicsRes, timeLogRes] = await Promise.all([
        supabase
          .from('classes')
          .select('id, user_id, class_date, start_time, end_time, subject, teacher, status')
          .eq('user_id', uid)
          .eq('class_date', todayStr)
          .order('start_time'),
        supabase
          .from('settings')
          .select('*')
          .eq('user_id', uid)
          .maybeSingle(),
        supabase
          .from('topics')
          .select('*')
          .eq('user_id', uid)
          .order('created_at'),
        supabase
          .from('time_log')
          .select('*')
          .eq('user_id', uid)
          .gte('log_date', todayStr),
      ])

      if (classesRes.error) throw classesRes.error
      if (settingsRes.error) throw settingsRes.error
      if (topicsRes.error) throw topicsRes.error
      if (timeLogRes.error) throw timeLogRes.error

      // 3. Process Settings
      const settings = parseAppSettings(settingsRes.data as Record<string, unknown> | null)

      // 4. Process Classes (matching ClassesService.fetchAll & filter in DashboardScreen)
      const rawClasses = (classesRes.data || []) as Record<string, unknown>[]
      const todayClasses: ClassRow[] = rawClasses
        .filter((c) => String(c.class_date) === todayStr)
        .map((c) => {
          const start = String(c.start_time || '00:00').substring(0, 5)
          const end = String(c.end_time || '00:00').substring(0, 5)
          const durationMins = timeStringToMinutes(end) - timeStringToMinutes(start)
          const hours = Math.max(0, durationMins / 60.0)

          return {
            id: String(c.id),
            user_id: String(c.user_id),
            class_date: String(c.class_date),
            start_time: start,
            end_time: end,
            subject: String(c.subject || ''),
            teacher: String(c.teacher || ''),
            status: (c.status || 'Pending') as ClassRow['status'],
            hours,
          }
        })

      const classHoursAttended = todayClasses
        .filter((c) => c.status === 'Attended')
        .reduce((sum, c) => sum + c.hours, 0)

      const totalClassHoursToday = todayClasses.reduce((sum, c) => sum + c.hours, 0)

      // 5. Allocation Logic (matching allocationFor in allocation_logic.dart)
      const allocation = allocationFor(classHoursAttended, settings)

      // 6. Process Time Sessions (matching TimerService.getSessions & hoursToday in DashboardScreen)
      const rawTimeLogs = (timeLogRes.data || []) as Record<string, unknown>[]
      const todaySessions: TimeLogRow[] = rawTimeLogs
        .filter((s) => String(s.log_date) === todayStr)
        .map((s) => {
          const startTime = new Date(String(s.start_time)).getTime()
          const endTime = new Date(String(s.end_time)).getTime()
          const durationHours = Math.max(0, (endTime - startTime) / 3600000.0)

          return {
            id: String(s.id),
            user_id: String(s.user_id),
            log_date: String(s.log_date),
            subject: String(s.subject || ''),
            topic: String(s.topic || ''),
            activity: (s.activity || 'ca') as 'ca' | 'aw' | 'rev',
            start_time: String(s.start_time),
            end_time: String(s.end_time),
            durationHours,
          }
        })

      const hoursStudiedToday = todaySessions.reduce((sum, s) => sum + s.durationHours, 0)
      const hoursCaStudied = todaySessions
        .filter((s) => s.activity === 'ca')
        .reduce((sum, s) => sum + s.durationHours, 0)
      const hoursAwStudied = todaySessions
        .filter((s) => s.activity === 'aw')
        .reduce((sum, s) => sum + s.durationHours, 0)
      const hoursRevStudied = todaySessions
        .filter((s) => s.activity === 'rev')
        .reduce((sum, s) => sum + s.durationHours, 0)

      // 7. Process Topics & Revisions Due (matching SyllabusService.fetchAll & bucketRevisions)
      const rawTopics = (topicsRes.data || []) as Record<string, unknown>[]
      const topics: TopicItem[] = rawTopics.map((t) => {
        const revLog = Array.isArray(t.revision_log)
          ? t.revision_log.map(String)
          : []
        return {
          id: String(t.id),
          paper: String(t.paper || ''),
          subject: String(t.subject || ''),
          topic: String(t.topic || ''),
          archived: Boolean(t.archived),
          completedOn: t.completed_on ? String(t.completed_on) : null,
          revisionLog: revLog,
          nextDue: t.next_due ? String(t.next_due) : null,
          manualDone: Boolean(t.manual_done),
          stage: revLog.length,
        }
      })

      const buckets = bucketRevisions(topics, settings.revisionGaps.length)
      const revisionsDue = [...buckets.overdue, ...buckets.dueToday]

      return {
        todayDateStr: todayStr,
        classHoursAttended,
        totalClassHoursToday,
        todayClasses,
        settings,
        allocation,
        hoursStudiedToday,
        hoursCaStudied,
        hoursAwStudied,
        hoursRevStudied,
        revisionsDue,
        overdueCount: buckets.overdue.length,
        dueTodayCount: buckets.dueToday.length,
      }
    },
  })
}
