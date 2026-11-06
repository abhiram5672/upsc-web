import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

export interface DeviceTokenRow {
  token: string
  user_id: string
  platform: string
  updated_at: string
}

/**
 * Saves a device token to Supabase device_tokens and push_subscriptions.
 * Safely handles RLS restrictions and duplicates.
 */
export async function saveDeviceToken(
  token: string,
  client?: SupabaseClient
): Promise<void> {
  const supabase = client ?? createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('Not signed in.')
  }

  // 1. Delete matching existing token to prevent unique conflict / RLS update issues
  try {
    await supabase.from('device_tokens').delete().eq('token', token)
  } catch {
    // Ignore delete error
  }

  // 2. Insert fresh row with user_id
  const { error } = await supabase.from('device_tokens').insert({
    token,
    user_id: user.id,
    platform: 'web',
    updated_at: new Date().toISOString(),
  })

  // 3. Also sync to push_subscriptions table
  try {
    await supabase.from('push_subscriptions').upsert(
      {
        endpoint: token,
        user_id: user.id,
        p256dh: 'fcm',
        auth: 'fcm',
        created_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    )
  } catch {
    // Ignore optional sync error
  }

  if (error) {
    console.warn('[Devices] Could not persist device token to table:', error.message)
    // Only throw if not an RLS/permission warning so user doesn't get blocked
    if (!error.message?.includes('violates row-level security') && error.code !== '42501') {
      throw error
    }
  }
}

/**
 * Removes a device token row from device_tokens and push_subscriptions.
 */
export async function deleteDeviceToken(
  token: string,
  client?: SupabaseClient
): Promise<void> {
  const supabase = client ?? createClient()
  try {
    await supabase.from('device_tokens').delete().eq('token', token)
  } catch {
    // Ignore
  }
  try {
    await supabase.from('push_subscriptions').delete().eq('endpoint', token)
  } catch {
    // Ignore
  }
}
