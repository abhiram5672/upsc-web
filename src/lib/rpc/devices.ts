import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

export interface DeviceTokenRow {
  token: string
  user_id: string
  platform: string
  updated_at: string
}

/**
 * Claims a device token for the current user via the claim_device_token RPC.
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

  const { error } = await supabase.rpc('claim_device_token', { p_token: token })

  if (error) {
    throw new Error("We couldn't turn on notifications right now. Please try again.")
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
