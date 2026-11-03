import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import {
  getNotificationPayload,
  type NotificationType,
} from '@/lib/utils/notificationHelper'

export type CronNotificationType = 'MORNING' | 'INACTIVITY_6PM' | 'PENDING_8PM'

const VALID_TYPES: CronNotificationType[] = [
  'MORNING',
  'INACTIVITY_6PM',
  'PENDING_8PM',
]

/**
 * Creates Supabase client using SUPABASE_SERVICE_ROLE_KEY if available,
 * or existing NEXT_PUBLIC_SUPABASE_ANON_KEY / PUBLISHABLE_KEY fallback.
 */
function getSupabaseClient(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      'Missing Supabase credentials (NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY or anon key)'
    )
  }

  const authHeader = req.headers.get('authorization')

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: authHeader ? { Authorization: authHeader } : {},
    },
  })
}

async function handleCronRequest(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const rawType = searchParams.get('type')?.toUpperCase()
    const targetUserIdParam = searchParams.get('user_id')

    if (!rawType || !VALID_TYPES.includes(rawType as CronNotificationType)) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid or missing notification type: "${rawType}". Allowed types: ${VALID_TYPES.join(', ')}`,
          usage: '/api/notifications/cron?type=MORNING | INACTIVITY_6PM | PENDING_8PM',
        },
        { status: 400 }
      )
    }

    const type = rawType as CronNotificationType
    const supabase = getSupabaseClient(req)
    const today = getKolkataTodayString()

    // Query profiles to distribute notification to users (or specific target user)
    let profilesQuery = supabase
      .from('profiles')
      .select('id, display_name, email, time_zone')

    if (targetUserIdParam) {
      profilesQuery = profilesQuery.eq('id', targetUserIdParam)
    }

    const { data: profiles, error: profileErr } = await profilesQuery
    const targetUsers = profiles && profiles.length > 0 ? profiles : [{ id: targetUserIdParam || 'system-user', display_name: 'Aspirant' }]

    const results = []

    for (const profile of targetUsers) {
      const userId = profile.id
      let templateType: NotificationType
      let variables: Record<string, string | number> = {}
      let metrics: Record<string, unknown> = {}

      // -------------------------------------------------------------
      // 1. MORNING -> MORNING_REVISION
      // -------------------------------------------------------------
      if (type === 'MORNING') {
        templateType = 'MORNING_REVISION'

        // Revisions due today from topics
        const { data: topics } = await supabase
          .from('topics')
          .select('id, topic, subject, paper, next_due')
          .eq('user_id', userId)
          .eq('next_due', today)
          .eq('archived', false)
          .not('completed_on', 'is', null)

        // Classes today
        const { data: classes } = await supabase
          .from('classes')
          .select('id, subject, start_time, end_time, status')
          .eq('user_id', userId)
          .eq('class_date', today)

        // Tests today
        const { data: tests } = await supabase
          .from('pts_tests')
          .select('id, test_no, title')
          .eq('user_id', userId)
          .eq('test_date', today)
          .eq('completed', false)

        const revsCount = topics?.length || 0
        const classesCount = classes?.length || 0
        const testsCount = tests?.length || 0

        variables = {
          count: revsCount,
          task_name: topics?.[0]?.topic || 'Daily Revision Targets',
          sender_name: 'Study Squad',
        }

        metrics = {
          revisionsDue: revsCount,
          classesToday: classesCount,
          testsToday: testsCount,
        }
      }

      // -------------------------------------------------------------
      // 2. INACTIVITY_6PM -> INACTIVITY_6PM
      // -------------------------------------------------------------
      else if (type === 'INACTIVITY_6PM') {
        templateType = 'INACTIVITY_6PM'

        // Time logged today
        const { data: timeLogs } = await supabase
          .from('time_log')
          .select('duration_minutes, activity')
          .eq('user_id', userId)
          .eq('log_date', today)

        const totalMinutes = (timeLogs || []).reduce(
          (sum, t) => sum + (Number(t.duration_minutes) || 0),
          0
        )
        const hours = totalMinutes / 60

        // Check user_activity_logs for logins or dashboard visits today
        const { data: activityLogs } = await supabase
          .from('user_activity_logs')
          .select('activity_date, last_active_at')
          .eq('user_id', userId)
          .eq('activity_date', today)

        const hasActivity = (activityLogs && activityLogs.length > 0) || totalMinutes > 0

        variables = {
          count: hours.toFixed(1),
          task_name: 'Evening Target',
          sender_name: 'Study Buddy',
        }

        metrics = {
          hoursStudied: Number(hours.toFixed(2)),
          hasLoggedActivity: hasActivity,
        }
      }

      // -------------------------------------------------------------
      // 3. PENDING_8PM -> PENDING_8PM
      // -------------------------------------------------------------
      else {
        templateType = 'PENDING_8PM'

        // Overdue or due-today revisions
        const { data: pendingTopics } = await supabase
          .from('topics')
          .select('id, topic, subject')
          .eq('user_id', userId)
          .lte('next_due', today)
          .eq('archived', false)
          .not('completed_on', 'is', null)

        // Pending classes
        const { data: pendingClasses } = await supabase
          .from('classes')
          .select('id, subject')
          .eq('user_id', userId)
          .eq('class_date', today)
          .eq('status', 'Pending')

        const pendingRevs = pendingTopics || []
        const topTask =
          pendingRevs[0]?.topic ||
          pendingClasses?.[0]?.subject ||
          'Scheduled Topic Revision'

        variables = {
          count: pendingRevs.length,
          task_name: topTask,
          sender_name: 'Tracker Bot',
        }

        metrics = {
          pendingRevisions: pendingRevs.length,
          pendingClasses: (pendingClasses || []).length,
          topPendingTask: topTask,
        }
      }

      // Generate pop-culture Malayalam template payload
      const payload = getNotificationPayload(templateType, variables)

      // Persist to notifications table so Realtime listener & bell dropdown pick it up
      if (userId && userId !== 'system-user') {
        try {
          await supabase.from('notifications').insert({
            user_id: userId,
            type: payload.type,
            title: payload.title,
            body: payload.body,
            action_route: payload.action_route,
            priority: payload.priority,
            is_read: false,
            created_at: new Date().toISOString(),
          })
        } catch (insertErr) {
          console.warn('Could not persist cron notification to notifications table:', insertErr)
        }
      }

      results.push({
        userId,
        metrics,
        notification: payload,
      })
    }

    return NextResponse.json({
      success: true,
      type,
      date: today,
      timeZone: 'Asia/Kolkata',
      usersProcessed: results.length,
      notifications: results,
    })
  } catch (err: unknown) {
    const error = err as Error
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Internal server error processing cron notifications',
      },
      { status: 500 }
    )
  }
}

export async function GET(req: NextRequest) {
  return handleCronRequest(req)
}

export async function POST(req: NextRequest) {
  return handleCronRequest(req)
}
