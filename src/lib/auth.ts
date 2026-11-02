import { createClient } from '@/lib/supabase/client'

export function looksLikeEmail(value: string): boolean {
  return value.includes('@')
}

export function normalizePhone(raw: string): string {
  return raw.replace(/[^0-9+]/g, '')
}

export function friendlyError(error: unknown): string {
  if (!error) return 'An unexpected error occurred'
  if (typeof error === 'string') return error
  if (error instanceof Error) {
    return error.message
  }
  if (
    typeof error === 'object' &&
    'message' in error &&
    typeof (error as { message: unknown }).message === 'string'
  ) {
    return (error as { message: string }).message
  }
  return String(error)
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
    return data
  } else {
    const { data, error } = await supabase.auth.signInWithPassword({
      phone: normalizePhone(trimmed),
      password,
    })
    if (error) throw error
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
    return data
  } else {
    const { data, error } = await supabase.auth.signUp({
      phone: normalizePhone(trimmed),
      password,
      options: {
        data: {
          display_name: nameToUse,
        },
      },
    })
    if (error) throw error
    return data
  }
}

export async function signOut() {
  const supabase = createClient()
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
