'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { getKolkataDateParts, getKolkataTodayString } from '@/lib/kolkata-date'

export interface DailyHourPoint {
  dateStr: string
  label: string
  hours: number
  isToday: boolean
}

export interface ActivityBreakdown {
  name: string
  hours: number
  percent: number
  color: string
}

export function useAnalyticsData() {
  const supabase = createClient()
  const todayStr = getKolkataTodayString()

  return useQuery({
    queryKey: ['analytics_data'],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()

      // Dates for the last 7 days in Asia/Kolkata
      const nowParts = getKolkataDateParts()
      const last7Dates: { dateStr: string; label: string; isToday: boolean }[] = []
      for (let i = 6; i >= 0; i--) {
        const d = new Date(Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day))
        d.setUTCDate(d.getUTCDate() - i)
        const dateStr = d.toISOString().split('T')[0]
        const label = `${d.getUTCDate()}/${d.getUTCMonth() + 1}`
        last7Dates.push({ dateStr, label, isToday: i === 0 })
      }

      const earliestDate = last7Dates[0].dateStr

      if (!user) {
        // Fallback demo data
        const demoChart: DailyHourPoint[] = last7Dates.map((item, idx) => ({
          ...item,
          hours: [3.5, 4.2, 5.0, 3.8, 6.2, 4.5, 5.5][idx] || 4.0,
        }))

        return {
          chartPoints: demoChart,
          totalWeekHours: 32.7,
          dailyAverage: 4.7,
          streakDays: 8,
          todayTotalHours: 5.5,
          activitySplit: [
            { name: 'Current Affairs', hours: 2.5, percent: 45, color: '#0B6A80' },
            { name: 'Answer Writing', hours: 1.5, percent: 27, color: '#3B82F6' },
            { name: 'Spaced Revision', hours: 1.5, percent: 28, color: '#10B981' },
          ],
          subjectBreakdown: [
            { name: 'Polity & Constitution', hours: 2.5, percent: 45 },
            { name: 'Modern Indian History', hours: 1.5, percent: 27 },
            { name: 'Indian Economy', hours: 1.5, percent: 28 },
          ],
        }
      }

      // Fetch 30 days of time logs
      const { data: logs, error } = await supabase
        .from('time_log')
        .select('*')
        .eq('user_id', user.id)
        .gte('log_date', earliestDate)

      if (error) throw error

      const rawLogs = logs || []

      // Map daily hours
      const chartPoints: DailyHourPoint[] = last7Dates.map((item) => {
        const dayLogs = rawLogs.filter((l) => l.log_date === item.dateStr)
        const totalSecs = dayLogs.reduce((sum, l) => {
          const s = new Date(l.start_time).getTime()
          const e = new Date(l.end_time).getTime()
          return sum + Math.max(0, (e - s) / 1000)
        }, 0)
        return {
          ...item,
          hours: Math.round((totalSecs / 3600.0) * 10) / 10,
        }
      })

      const totalWeekHours = chartPoints.reduce((sum, p) => sum + p.hours, 0)
      const dailyAverage = Math.round((totalWeekHours / 7) * 10) / 10

      // Today's breakdown
      const todayLogs = rawLogs.filter((l) => l.log_date === todayStr)
      const todaySecs = todayLogs.reduce((sum, l) => {
        const s = new Date(l.start_time).getTime()
        const e = new Date(l.end_time).getTime()
        return sum + Math.max(0, (e - s) / 1000)
      }, 0)
      const todayTotalHours = Math.round((todaySecs / 3600.0) * 10) / 10

      // Activities
      const caSecs = todayLogs.filter((l) => l.activity === 'ca').reduce((s, l) => s + (new Date(l.end_time).getTime() - new Date(l.start_time).getTime()) / 1000, 0)
      const awSecs = todayLogs.filter((l) => l.activity === 'aw').reduce((s, l) => s + (new Date(l.end_time).getTime() - new Date(l.start_time).getTime()) / 1000, 0)
      const revSecs = todayLogs.filter((l) => l.activity === 'rev').reduce((s, l) => s + (new Date(l.end_time).getTime() - new Date(l.start_time).getTime()) / 1000, 0)

      const actTotal = caSecs + awSecs + revSecs
      const activitySplit = [
        {
          name: 'Current Affairs',
          hours: Math.round((caSecs / 3600) * 10) / 10,
          percent: actTotal > 0 ? Math.round((caSecs / actTotal) * 100) : 0,
          color: '#0B6A80',
        },
        {
          name: 'Answer Writing',
          hours: Math.round((awSecs / 3600) * 10) / 10,
          percent: actTotal > 0 ? Math.round((awSecs / actTotal) * 100) : 0,
          color: '#3B82F6',
        },
        {
          name: 'Spaced Revision',
          hours: Math.round((revSecs / 3600) * 10) / 10,
          percent: actTotal > 0 ? Math.round((revSecs / actTotal) * 100) : 0,
          color: '#10B981',
        },
      ]

      // Subjects
      const bySubj: Record<string, number> = {}
      todayLogs.forEach((l) => {
        const dur = (new Date(l.end_time).getTime() - new Date(l.start_time).getTime()) / 3600000
        bySubj[l.subject] = (bySubj[l.subject] || 0) + dur
      })

      const subjectBreakdown = Object.entries(bySubj).map(([name, hours]) => ({
        name,
        hours: Math.round(hours * 10) / 10,
        percent: todayTotalHours > 0 ? Math.round((hours / todayTotalHours) * 100) : 0,
      }))

      // Consecutive streak calculation
      let streakDays = 0
      for (let i = chartPoints.length - 1; i >= 0; i--) {
        if (chartPoints[i].hours > 0) streakDays++
        else break
      }

      return {
        chartPoints,
        totalWeekHours: Math.round(totalWeekHours * 10) / 10,
        dailyAverage,
        streakDays,
        todayTotalHours,
        activitySplit,
        subjectBreakdown,
      }
    },
  })
}
