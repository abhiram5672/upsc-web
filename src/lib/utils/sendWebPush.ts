import webpush from 'web-push'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export interface WebPushPayload {
  title: string
  body: string
  action_route?: string
}

let vapidConfigured = false

function initVapid() {
  if (vapidConfigured) return true

  const subject = process.env.VAPID_SUBJECT || 'mailto:abiktm2003@gmail.com'
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY

  if (!publicKey || !privateKey) {
    console.warn('[WebPush] VAPID keys missing in environment. Web Push skipped.')
    return false
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey)
    vapidConfigured = true
    return true
  } catch (err) {
    console.error('[WebPush] Failed to initialize VAPID details:', err)
    return false
  }
}

/**
 * Sends a background web push notification to all active devices registered
 * for the specified user_id. Automatically prunes 404/410 expired subscriptions.
 */
export async function sendWebPushToUser(
  userId: string,
  payload: WebPushPayload,
  customSupabase?: SupabaseClient
): Promise<{ sent: number; failed: number }> {
  if (!initVapid()) {
    return { sent: 0, failed: 0 }
  }

  try {
    const supabase = customSupabase || (await createClient())

    // 1. Fetch all push subscriptions registered for this user
    const { data: subscriptions, error } = await supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', userId)

    if (error || !subscriptions || subscriptions.length === 0) {
      return { sent: 0, failed: 0 }
    }

    const pushPayloadString = JSON.stringify({
      title: payload.title,
      body: payload.body,
      action_route: payload.action_route || '/',
    })

    let sent = 0
    let failed = 0

    // 2. Dispatch push notification to each registered device
    await Promise.all(
      subscriptions.map(async (sub) => {
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        }

        try {
          await webpush.sendNotification(pushSubscription, pushPayloadString, {
            TTL: 60 * 60 * 24, // 24 hours
            urgency: 'high',
          })
          sent++
        } catch (err: unknown) {
          failed++
          const pushErr = err as { statusCode?: number; message?: string }
          // If subscription has expired, unregistered, or not found (404 / 410 Gone)
          if (pushErr?.statusCode === 404 || pushErr?.statusCode === 410) {
            console.log(`[WebPush] Pruning expired subscription endpoint (${pushErr.statusCode}) for sub ${sub.id}`)
            await supabase.from('push_subscriptions').delete().eq('id', sub.id)
          } else {
            console.warn('[WebPush] Failed to send notification to device:', pushErr?.message || err)
          }
        }
      })
    )

    return { sent, failed }
  } catch (err) {
    console.error('[WebPush] Unexpected error in sendWebPushToUser:', err)
    return { sent: 0, failed: 0 }
  }
}
