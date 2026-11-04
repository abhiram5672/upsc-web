'use server'

import { createClient } from '@/lib/supabase/server'
import { getNotificationPayload } from '@/lib/utils/notificationHelper'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { sendWebPushToUser } from '@/lib/utils/sendWebPush'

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
  _senderName?: string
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

    // Generate randomized Malayalam pop-culture poke payload
    const payload = getNotificationPayload('GROUP_WAKEUP_POKE')

    // Call only the RPC send_wakeup_poke with required parameters
    const { data, error: rpcError } = await supabase.rpc('send_wakeup_poke', {
      p_recipient: recipientId,
      p_title: payload.title,
      p_body: payload.body,
      p_action_route: payload.action_route || '/today',
    })

    if (rpcError) {
      return {
        success: false,
        error: rpcError.message || 'Failed to send wake-up poke.',
      }
    }

    // Send background Web Push to recipient device(s)
    sendWebPushToUser(recipientId, {
      title: payload.title,
      body: payload.body,
      action_route: payload.action_route || '/today',
    }).catch((pushErr) => console.warn('[WebPush] Wake-up poke push failed:', pushErr))

    return {
      success: true,
      data,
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
    } else {
      // Send background Web Push to user device(s)
      sendWebPushToUser(user.id, {
        title: payload.title,
        body: payload.body,
        action_route: payload.action_route || '/today',
      }).catch((pushErr) => console.warn('[WebPush] Study break push failed:', pushErr))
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
