import { createClient } from '@/lib/supabase/client'
import { translateError } from '@/lib/errors/translate-error'
import { saveCachedProfile } from '@/hooks/use-user-profile'
import { clearTimerCache } from '@/lib/focus/timer-cache'

export function looksLikeEmail(value: string): boolean {
  return value.includes('@')
}

export function normalizePhone(raw: string): string {
  return raw.replace(/[^0-9+]/g, '')
}

export function friendlyError(error: unknown, context?: string): string {
  if (!error) return "We couldn't complete that action."
  const translated = translateError(error, context)
  return translated.message
}

export async function signIn({
  identifier,
  password,
}: {
  identifier: string
  password: string
}) {
  const supabase = createClient()
  const trimmed = identifier.trim()
  const isEmail = looksLikeEmail(trimmed)

  if (isEmail) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmed,
      password,
    })
    if (error) throw error
    if (typeof window !== 'undefined' && data?.user) {
      try {
        const metaName =
          (data.user.user_metadata?.display_name as string) ||
          (data.user.user_metadata?.name as string)
        saveCachedProfile({
          id: data.user.id,
          displayName: metaName || trimmed.split('@')[0] || 'Aspirant',
          avatarId: (data.user.user_metadata?.avatar_id as number) || 1,
          email: data.user.email || trimmed,
          phone: data.user.phone || null,
        })
      } catch {}
    }
    return data
  } else {
    const phone = normalizePhone(trimmed)
    const { data, error } = await supabase.auth.signInWithPassword({
      phone,
      password,
    })
    if (error) throw error
    if (typeof window !== 'undefined' && data?.user) {
      try {
        const metaName =
          (data.user.user_metadata?.display_name as string) ||
          (data.user.user_metadata?.name as string)
        saveCachedProfile({
          id: data.user.id,
          displayName: metaName || 'Aspirant',
          avatarId: (data.user.user_metadata?.avatar_id as number) || 1,
          email: data.user.email || null,
          phone: data.user.phone || phone,
        })
      } catch {}
    }
    return data
  }
}

export async function signUp({
  identifier,
  password,
  displayName,
}: {
  identifier: string
  password: string
  displayName: string
}) {
  const supabase = createClient()
  const trimmed = identifier.trim()
  const isEmail = looksLikeEmail(trimmed)
  const trimmedName = displayName.trim()
  const nameToUse = trimmedName.length === 0 ? 'Aspirant' : trimmedName

  if (isEmail) {
    const { data, error } = await supabase.auth.signUp({
      email: trimmed,
      password,
      options: {
        data: {
          display_name: nameToUse,
        },
      },
    })
    if (error) throw error

    if (data?.user) {
      if (typeof window !== 'undefined') {
        try {
          saveCachedProfile({
            id: data.user.id,
            displayName: nameToUse,
            avatarId: 1,
            email: data.user.email || trimmed,
            phone: data.user.phone || null,
          })
        } catch {}
      }
      try {
        await supabase
          .from('profiles')
          .upsert(
            {
              id: data.user.id,
              display_name: nameToUse,
              avatar_id: 1,
              email: trimmed,
            },
            { onConflict: 'id' }
          )
      } catch {
        // Ignore upsert error on signup
      }
    }

    return data
  } else {
    const phone = normalizePhone(trimmed)
    const { data, error } = await supabase.auth.signUp({
      phone,
      password,
      options: {
        data: {
          display_name: nameToUse,
        },
      },
    })
    if (error) throw error

    if (data?.user) {
      if (typeof window !== 'undefined') {
        try {
          saveCachedProfile({
            id: data.user.id,
            displayName: nameToUse,
            avatarId: 1,
            email: data.user.email || null,
            phone: data.user.phone || phone,
          })
        } catch {}
      }
      try {
        await supabase
          .from('profiles')
          .upsert(
            {
              id: data.user.id,
              display_name: nameToUse,
              avatar_id: 1,
              phone,
            },
            { onConflict: 'id' }
          )
      } catch {
        // Ignore upsert error on signup
      }
    }

    return data
  }
}

export async function signOut() {
  const supabase = createClient()
  if (typeof window !== 'undefined') {
    try {
      clearTimerCache()
      localStorage.removeItem('upsc_user_profile_cache')
    } catch {}
  }
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
