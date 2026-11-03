import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

export interface DeviceTokenRow {
  token: string
  user_id: string
  platform: string
  updated_at: string
}

/**
 * Upserts a row into device_tokens with token, user_id (the current user),
 * platform 'web', and updated_at.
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

  const { error } = await supabase.from('device_tokens').upsert(
    {
      token,
      user_id: user.id,
      platform: 'web',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'token' }
  )

  if (error) {
    throw error
  }
}

/**
 * Removes a device token row from device_tokens.
 */
export async function deleteDeviceToken(
  token: string,
  client?: SupabaseClient
): Promise<void> {
  const supabase = client ?? createClient()
  const { error } = await supabase
    .from('device_tokens')
    .delete()
    .eq('token', token)

  if (error) {
    throw error
  }
}
