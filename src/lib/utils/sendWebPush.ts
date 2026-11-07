import webpush from 'web-push'
import admin from 'firebase-admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export interface WebPushPayload {
  title: string
  body: string
  action_route?: string
}

let vapidConfigured = false

function initVapid(): boolean {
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

let firebaseAdminApp: admin.app.App | null = null

export function initFirebaseAdmin(): boolean {
  if (firebaseAdminApp || admin.apps.length > 0) {
    return true
  }

  const serviceAccountEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  if (!serviceAccountEnv) {
    console.warn('[FCM] FIREBASE_SERVICE_ACCOUNT_JSON missing in environment. FCM push skipped.')
    return false
  }

  try {
    const serviceAccount = JSON.parse(serviceAccountEnv)
    firebaseAdminApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    })
    return true
  } catch {
    console.warn('[FCM] Failed to initialize Firebase Admin SDK: invalid credentials or configuration')
    return false
  }
}

export function isInvalidFcmTokenError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const anyErr = err as {
    code?: string
    message?: string
    errorInfo?: { code?: string; message?: string }
  }
  const code = (anyErr.code || anyErr.errorInfo?.code || '').toLowerCase()
  const message = (anyErr.message || anyErr.errorInfo?.message || '').toLowerCase()

  return (
    code === 'messaging/registration-token-not-registered' ||
    code === 'messaging/invalid-registration-token' ||
    code.includes('registration-token-not-registered') ||
    code.includes('invalid-registration-token') ||
    message.includes('registration-token-not-registered') ||
    message.includes('invalid-registration-token')
  )
}

/**
 * Sends a background push notification to all active devices registered
 * for the specified user_id. Prioritizes device_tokens (FCM via Firebase Admin SDK)
 * and falls back to push_subscriptions (VAPID via web-push) if no device tokens exist.
 */
export async function sendWebPushToUser(
  userId: string,
  payload: WebPushPayload,
  customSupabase?: SupabaseClient
): Promise<{ sent: number; failed: number }> {
  try {
    const supabase = customSupabase || (await createClient())

    // 1. Fetch registered device tokens (FCM)
    const { data: deviceTokens, error: deviceTokensError } = await supabase
      .from('device_tokens')
      .select('token, user_id')
      .eq('user_id', userId)

    if (deviceTokensError) {
      console.warn('[FCM] Error fetching device tokens for user:', deviceTokensError.message)
    }

    if (deviceTokens && deviceTokens.length > 0) {
      if (!initFirebaseAdmin()) {
        return { sent: 0, failed: 0 }
      }

      let sent = 0
      let failed = 0

      await Promise.all(
        deviceTokens.map(async (row: { token: string; user_id: string }) => {
          try {
            await admin.messaging().send({
              token: row.token,
              notification: {
                title: payload.title,
                body: payload.body,
              },
              data: {
                action_route: payload.action_route || '/',
                url: payload.action_route || '/',
              },
            })
            sent++
          } catch (err: unknown) {
            failed++
            if (isInvalidFcmTokenError(err)) {
              console.log(`[FCM] Pruning invalid token for user ${userId}`)
              await supabase
                .from('device_tokens')
                .delete()
                .eq('token', row.token)
                .eq('user_id', userId)
            } else {
              console.warn('[FCM] Failed to send FCM message:', (err as Error)?.message || err)
            }
          }
        })
      )

      return { sent, failed }
    }

    // 2. Fallback: if no device_tokens rows exist, keep existing push_subscriptions behavior
    if (!initVapid()) {
      return { sent: 0, failed: 0 }
    }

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

    // Dispatch push notification to each registered fallback device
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
          console.warn('[WebPush] Failed to send notification to device (fallback):', pushErr?.message || err)
          // Note: Do not delete any push_subscriptions rows
        }
      })
    )

    return { sent, failed }
  } catch (err) {
    console.error('[WebPush] Unexpected error in sendWebPushToUser:', err)
    return { sent: 0, failed: 0 }
  }
}
