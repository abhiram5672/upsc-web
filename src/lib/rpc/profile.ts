import type { SupabaseClient } from '@supabase/supabase-js'

export interface UserProfile {
  id: string
  display_name: string
  avatar_id: number | null
  email?: string | null
  phone?: string | null
  welcome_seen_at?: string | null
}

export async function fetchUserProfile(
  supabase: SupabaseClient,
  userId: string
) {
  return supabase
    .from('profiles')
    .select('id, display_name, avatar_id, email, phone, welcome_seen_at')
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
  // Update auth user metadata so session carries the new name
  await supabase.auth
    .updateUser({
      data: {
        display_name: updates.display_name,
        avatar_id: updates.avatar_id,
      },
    })
    .catch(() => {})

  // Upsert into profiles table so non-existent rows are created
  return supabase
    .from('profiles')
    .upsert(
      {
        id: userId,
        display_name: updates.display_name,
        avatar_id: updates.avatar_id,
      },
      { onConflict: 'id' }
    )
}
