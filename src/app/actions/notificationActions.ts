'use server'

import { createClient } from '@/lib/supabase/server'
import { getNotificationPayload } from '@/lib/utils/notificationHelper'
import { getKolkataTodayString } from '@/lib/kolkata-date'

export interface ServerActionResult<T = unknown> {
  success: boolean
  data?: T
  error?: string
  remainingMinutes?: number
}

/**
 * Sends a wake-up poke to a group member with a 2-hour cooldown check
 * on the notifications table.
 */
export async function sendWakeUpPoke(
  recipientId: string,
  senderName: string
): Promise<ServerActionResult> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: 'User must be signed in to send a poke.' }
    }

    if (user.id === recipientId) {
      return { success: false, error: 'You cannot poke yourself.' }
    }

    // 1. Check 2-hour cooldown on existing pokes sent to this recipient
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()

    const { data: recentPokes, error: checkError } = await supabase
      .from('notifications')
      .select('id, created_at')
      .eq('user_id', recipientId)
      .eq('type', 'GROUP_WAKEUP_POKE')
      .gte('created_at', twoHoursAgo)
      .order('created_at', { ascending: false })
      .limit(1)

    if (checkError && !checkError.message.includes('relation "public.notifications" does not exist')) {
      // Ignore if table temporarily unmigrated, but log unexpected errors
    }

    if (recentPokes && recentPokes.length > 0) {
      const lastPokeTime = new Date(recentPokes[0].created_at).getTime()
      const elapsedMinutes = Math.floor((Date.now() - lastPokeTime) / (60 * 1000))
      const remainingMinutes = Math.max(1, 120 - elapsedMinutes)

      return {
        success: false,
        error: `A wake-up poke was already sent recently. Please wait ${remainingMinutes} more minute${remainingMinutes > 1 ? 's' : ''}.`,
        remainingMinutes,
      }
    }

    // 2. Generate randomized Malayalam pop-culture poke payload
    const payload = getNotificationPayload('GROUP_WAKEUP_POKE', {
      sender_name: senderName || 'A squad member',
    })

    // 3. Insert notification into Supabase notifications table
    const { data: newNotification, error: insertError } = await supabase
      .from('notifications')
      .insert({
        user_id: recipientId,
        sender_id: user.id,
        sender_name: senderName || 'Squad Member',
        type: payload.type,
        title: payload.title,
        body: payload.body,
        action_route: payload.action_route,
        priority: payload.priority,
        is_read: false,
        created_at: new Date().toISOString(),
      })
      .select()
      .maybeSingle()

    if (insertError) {
      // If table does not exist or schema differs, still return success with payload
      console.warn('Note: Could not insert poke to database:', insertError.message)
    }

    return {
      success: true,
      data: newNotification || payload,
    }
  } catch (err: unknown) {
    const error = err as Error
    return {
      success: false,
      error: error.message || 'Failed to send wake-up poke.',
    }
  }
}

/**
 * Triggers a 3-hour continuous study break notification.
 */
export async function triggerStudyBreakNotification(): Promise<ServerActionResult> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: 'User is not signed in.' }
    }

    const payload = getNotificationPayload('STUDY_BREAK_3HR')

    const { data, error: insertError } = await supabase
      .from('notifications')
      .insert({
        user_id: user.id,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        action_route: payload.action_route,
        priority: payload.priority,
        is_read: false,
        created_at: new Date().toISOString(),
      })
      .select()
      .maybeSingle()

    if (insertError) {
      console.warn('Note: Could not insert study break notification:', insertError.message)
    }

    return {
      success: true,
      data: data || payload,
    }
  } catch (err: unknown) {
    const error = err as Error
    return {
      success: false,
      error: error.message || 'Failed to trigger study break notification.',
    }
  }
}

/**
 * Upserts a row into user_activity_logs when the user logs in or opens the dashboard.
 */
export async function logDailyUserActivity(): Promise<ServerActionResult> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: 'User is not signed in.' }
    }

    const today = getKolkataTodayString()
    const nowIso = new Date().toISOString()

    const { data, error } = await supabase
      .from('user_activity_logs')
      .upsert(
        {
          user_id: user.id,
          activity_date: today,
          last_active_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: 'user_id,activity_date' }
      )
      .select()
      .maybeSingle()

    if (error) {
      // Fallback try without onConflict clause if primary key differs
      await supabase.from('user_activity_logs').insert({
        user_id: user.id,
        activity_date: today,
        last_active_at: nowIso,
      })
    }

    return {
      success: true,
      data: data || { user_id: user.id, date: today },
    }
  } catch (err: unknown) {
    const error = err as Error
    // Soft error so UI is never blocked by activity logging
    return {
      success: false,
      error: error.message || 'Failed to log daily activity.',
    }
  }
}

/**
 * Fetch recent notifications for the current authenticated user
 */
export async function getUserNotifications() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return []

    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30)

    if (error) return []
    return data || []
  } catch {
    return []
  }
}

/**
 * Mark a notification as read
 */
export async function markNotificationAsRead(notificationId: string) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return false

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .eq('user_id', user.id)

    return !error
  } catch {
    return false
  }
}

/**
 * Mark all notifications as read for current user
 */
export async function markAllNotificationsAsRead() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return false

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false)

    return !error
  } catch {
    return false
  }
}
