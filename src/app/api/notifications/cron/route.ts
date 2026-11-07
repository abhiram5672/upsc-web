import { NextRequest, NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getKolkataTodayString, isSameKolkataDay } from '@/lib/kolkata-date'
import {
  getNotificationPayload,
  type NotificationType,
} from '@/lib/utils/notificationHelper'
import { sendWebPushToUser } from '@/lib/utils/sendWebPush'
import { allocationFor } from '@/lib/allocation'
import { parseAppSettings, type AppSettings } from '@/lib/settings'

export type CronNotificationType = 'MORNING' | 'INACTIVITY_6PM' | 'PENDING_8PM'

const VALID_TYPES: CronNotificationType[] = [
  'MORNING',
  'INACTIVITY_6PM',
  'PENDING_8PM',
]

/**
 * Calculates session duration in whole minutes from start_time and end_time.
 * Returns 0 if end_time or start_time is missing, if either timestamp is invalid,
 * or if end_time is earlier than start_time.
 */
export function calculateSessionMinutes(log?: {
  start_time?: string | null
  end_time?: string | null
}): number {
  if (!log || !log.start_time || !log.end_time) {
    return 0
  }
  const startMs = new Date(log.start_time).getTime()
  const endMs = new Date(log.end_time).getTime()
  if (isNaN(startMs) || isNaN(endMs) || endMs < startMs) {
    return 0
  }
  return Math.round((endMs - startMs) / 60000)
}

/**
 * Checks if daily focus targets are met for today and sends DAILY_FOCUS_COMPLETE
 * once per user per day.
 */
export async function checkAndSendDailyFocusComplete(
  supabase: SupabaseClient,
  userId: string,
  today: string,
  userSettings: AppSettings,
  timeLogs: Array<{
    activity?: string
    start_time?: string | null
    end_time?: string | null
  }> | null
): Promise<{ sent: boolean; inAppSaved?: boolean; pushAttempted?: boolean; reason?: string }> {
  // 1. Only proceed if notifications are enabled
  if (userSettings.notifications_enabled === false) {
    return { sent: false, reason: 'notifications_disabled' }
  }

  // 2. Read attended classes for today (read-only query)
  const { data: attendedClasses } = await supabase
    .from('classes')
    .select('start_time, end_time, status')
    .eq('user_id', userId)
    .eq('class_date', today)
    .eq('status', 'Attended')

  const classHoursAttended = (attendedClasses || []).reduce((sum, c) => {
    const start = String(c.start_time || '00:00').substring(0, 5)
    const end = String(c.end_time || '00:00').substring(0, 5)
    const [sh, sm] = start.split(':').map((n) => parseInt(n, 10) || 0)
    const [eh, em] = end.split(':').map((n) => parseInt(n, 10) || 0)
    const durationMins = eh * 60 + em - (sh * 60 + sm)
    return sum + Math.max(0, durationMins / 60.0)
  }, 0)

  // 3. Compute allocation for classHoursAttended (or 0-hour rule if 0 hours attended)
  const allocation = allocationFor(classHoursAttended, userSettings)

  // 4. Compute hours studied today per activity from timeLogs (start_time & end_time)
  const rawLogs = timeLogs || []
  const hoursCaStudied =
    rawLogs
      .filter((t) => t.activity === 'ca')
      .reduce((sum, t) => sum + calculateSessionMinutes(t), 0) / 60.0
  const hoursAwStudied =
    rawLogs
      .filter((t) => t.activity === 'aw')
      .reduce((sum, t) => sum + calculateSessionMinutes(t), 0) / 60.0
  const hoursRevStudied =
    rawLogs
      .filter((t) => t.activity === 'rev')
      .reduce((sum, t) => sum + calculateSessionMinutes(t), 0) / 60.0

  // 5. Target met condition: identical to Today page
  const isDailyFocusComplete =
    hoursCaStudied >= allocation.ca &&
    hoursAwStudied >= allocation.aw &&
    hoursRevStudied >= allocation.rev

  if (!isDailyFocusComplete) {
    return { sent: false, reason: 'targets_not_met' }
  }

  // 6. Dedupe: check if DAILY_FOCUS_COMPLETE was already sent today for this user
  const { data: existingDailyFocus } = await supabase
    .from('notifications')
    .select('id, created_at')
    .eq('user_id', userId)
    .eq('type', 'DAILY_FOCUS_COMPLETE')
    .order('created_at', { ascending: false })
    .limit(10)

  const alreadySentToday = (existingDailyFocus || []).some((n) =>
    isSameKolkataDay(n.created_at, today)
  )

  if (alreadySentToday) {
    return { sent: false, reason: 'already_sent_today' }
  }

  // 7. Send notification using existing helper
  const payload = getNotificationPayload('DAILY_FOCUS_COMPLETE')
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

    await sendWebPushToUser(
      userId,
      {
        title: payload.title,
        body: payload.body,
        action_route: payload.action_route,
      },
      supabase
    ).catch((pushErr) => console.warn('[WebPush] Daily focus push failed:', pushErr))

    return { sent: true, inAppSaved: true, pushAttempted: true }
  } catch (err) {
    console.warn('Could not persist DAILY_FOCUS_COMPLETE notification:', err)
    return { sent: false, reason: 'insert_failed' }
  }
}

async function handleCronRequest(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const rawType = searchParams.get('type')?.toUpperCase()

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

    const cronSecret = process.env.CRON_SECRET
    if (!cronSecret) {
      return new NextResponse('Cron not configured', { status: 500 })
    }

    const authHeader = req.headers.get('authorization')
    if (authHeader !== `Bearer ${cronSecret}`) {
      return new NextResponse('Unauthorized', { status: 401 })
    }

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    if (!serviceRoleKey || !supabaseUrl) {
      return new NextResponse('Missing SUPABASE_SERVICE_ROLE_KEY', { status: 500 })
    }
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
    const today = getKolkataTodayString()

    // Query profiles to distribute notification to all users
    const { data: profiles, error: profileErr } = await supabase
      .from('profiles')
      .select('id, display_name, email, time_zone')

    if (profileErr) {
      return NextResponse.json(
        { success: false, error: profileErr.message },
        { status: 500 }
      )
    }

    const targetUsers = profiles || []
    let usersProcessed = 0

    for (const profile of targetUsers) {
      const userId = profile.id
      if (!userId) continue

      // Fetch user settings to check notifications_enabled and mandatory rules
      const { data: userSettingsRaw } = await supabase
        .from('settings')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle()

      const userSettings = parseAppSettings(
        userSettingsRaw as Record<string, unknown> | null
      )

      if (userSettings.notifications_enabled === false) {
        continue
      }

      let templateType: NotificationType
      let variables: Record<string, string | number> = {}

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

        // Revisions due today from subtopics (safely query if next_due column exists)
        let subtopicsDue: Array<{ id: string; name: string }> | null = null
        try {
          const { data } = await supabase
            .from('subtopics')
            .select('id, name, next_due, topic_id, topics!inner(paper, subject, topic, user_id, archived)')
            .eq('topics.user_id', userId)
            .eq('next_due', today)
            .eq('done', true)
            .eq('topics.archived', false)
          subtopicsDue = data
        } catch {
          // Column next_due may not exist in subtopics table yet
          subtopicsDue = null
        }

        const revsCount = (topics?.length || 0) + (subtopicsDue?.length || 0)
        const primaryTaskName =
          subtopicsDue?.[0]?.name || topics?.[0]?.topic || 'Daily Revision Targets'

        variables = {
          count: revsCount,
          task_name: primaryTaskName,
          sender_name: 'Study Squad',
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
          .select('start_time, end_time, activity')
          .eq('user_id', userId)
          .eq('log_date', today)

        const totalMinutes = (timeLogs || []).reduce(
          (sum, t) => sum + calculateSessionMinutes(t),
          0
        )
        const hours = totalMinutes / 60

        // Check user_activity_logs for logins or dashboard visits today
        const { data: activityLogs } = await supabase
          .from('user_activity_logs')
          .select('activity_date, last_active_at')
          .eq('user_id', userId)
          .eq('activity_date', today)

        variables = {
          count: hours.toFixed(1),
          task_name: 'Evening Target',
          sender_name: 'Study Buddy',
        }

        // Daily Focus Complete check during 6 PM cron
        await checkAndSendDailyFocusComplete(
          supabase,
          userId,
          today,
          userSettings,
          timeLogs
        )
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

        // Time logged today for daily focus check
        const { data: timeLogs } = await supabase
          .from('time_log')
          .select('start_time, end_time, activity')
          .eq('user_id', userId)
          .eq('log_date', today)

        // Daily Focus Complete check during 8 PM cron
        await checkAndSendDailyFocusComplete(
          supabase,
          userId,
          today,
          userSettings,
          timeLogs
        )
      }

      // Generate pop-culture Malayalam template payload
      const payload = getNotificationPayload(templateType, variables)

      // Persist to notifications table so Realtime listener & bell dropdown pick it up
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

        // Dispatch background Web Push to user's registered devices
        await sendWebPushToUser(
          userId,
          {
            title: payload.title,
            body: payload.body,
            action_route: payload.action_route,
          },
          supabase
        ).catch((pushErr) => console.warn('[WebPush] Cron push failed:', pushErr))
      } catch (insertErr) {
        console.warn('Could not persist cron notification to notifications table:', insertErr)
      }

      usersProcessed++
    }

    return NextResponse.json({
      success: true,
      type,
      date: today,
      usersProcessed,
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
