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

export async function fetchInstallPromptSeen(
  supabase: SupabaseClient,
  userId: string
): Promise<boolean | null> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('install_prompt_seen')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      return null
    }
    return (data as { install_prompt_seen?: boolean | null } | null)?.install_prompt_seen ?? false
  } catch {
    return null
  }
}

export async function setInstallPromptSeen(
  supabase: SupabaseClient,
  userId: string,
  seen: boolean = true
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('profiles')
      .update({ install_prompt_seen: seen } as Record<string, unknown>)
      .eq('id', userId)

    return !error
  } catch {
    return false
  }
}

