import type { SupabaseClient } from '@supabase/supabase-js'

export interface UserProfile {
  id: string
  display_name: string
  avatar_id: number | null
  email?: string | null
  phone?: string | null
}

export async function fetchUserProfile(
  supabase: SupabaseClient,
  userId: string
) {
  return supabase
    .from('profiles')
    .select('id, display_name, avatar_id, email, phone')
    .eq('id', userId)
    .maybeSingle()
}

export async function updateUserProfile(
  supabase: SupabaseClient,
  userId: string,
  updates: {
    display_name: string
    avatar_id: number | null
  }
) {
  return supabase
    .from('profiles')
    .update({
      display_name: updates.display_name,
      avatar_id: updates.avatar_id,
    })
    .eq('id', userId)
}
