'use client'

import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { fetchUserProfile, updateUserProfile } from '@/lib/rpc/profile'

const PROFILE_CACHE_KEY = 'upsc_user_profile_cache'

export interface CachedProfile {
  id?: string
  displayName: string
  avatarId: number | null
  email?: string | null
  phone?: string | null
  welcomeSeenAt?: string | null
}

const DEFAULT_PROFILE: CachedProfile = {
  displayName: 'Aspirant',
  avatarId: 1,
}

export function getCachedProfile(): CachedProfile {
  if (typeof window === 'undefined') return DEFAULT_PROFILE
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed.displayName === 'string') {
        return {
          id: parsed.id,
          displayName: parsed.displayName || 'Aspirant',
          avatarId:
            typeof parsed.avatarId === 'number' && parsed.avatarId >= 1 && parsed.avatarId <= 6
              ? parsed.avatarId
              : 1,
          email: parsed.email || null,
          phone: parsed.phone || null,
          welcomeSeenAt: parsed.welcomeSeenAt || null,
        }
      }
    }
  } catch {
    // Ignore storage parse error
  }
  return DEFAULT_PROFILE
}

export function saveCachedProfile(profile: CachedProfile): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile))
  } catch {
    // Ignore storage quota error
  }
}

export function useUserProfile() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)

    // Check initial session immediately to populate email/user if missing
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const u = session.user
        const cached = getCachedProfile()
        const metaName =
          (u.user_metadata?.display_name as string) ||
          (u.user_metadata?.name as string) ||
          ''
        const email = u.email || (u.user_metadata?.email as string) || cached.email || null
        const phone = u.phone || cached.phone || null
        if (!cached.email && email) {
          const updated: CachedProfile = {
            ...cached,
            id: u.id,
            displayName:
              cached.displayName && cached.displayName !== 'Aspirant'
                ? cached.displayName
                : metaName || email.split('@')[0] || 'Aspirant',
            avatarId: cached.avatarId || (u.user_metadata?.avatar_id as number) || 1,
            email,
            phone,
          }
          saveCachedProfile(updated)
          queryClient.setQueryData(['user_profile'], updated)
        }
        queryClient.invalidateQueries({ queryKey: ['user_profile'] })
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        const u = session.user
        const cached = getCachedProfile()
        const metaName =
          (u.user_metadata?.display_name as string) ||
          (u.user_metadata?.name as string) ||
          ''
        const email = u.email || (u.user_metadata?.email as string) || cached.email || null
        const phone = u.phone || cached.phone || null
        const updated: CachedProfile = {
          ...cached,
          id: u.id,
          displayName:
            cached.displayName && cached.displayName !== 'Aspirant'
              ? cached.displayName
              : metaName || email?.split('@')[0] || 'Aspirant',
          avatarId: cached.avatarId || (u.user_metadata?.avatar_id as number) || 1,
          email,
          phone,
        }
        saveCachedProfile(updated)
        queryClient.setQueryData(['user_profile'], updated)
        queryClient.invalidateQueries({ queryKey: ['user_profile'] })
      } else if (event === 'SIGNED_OUT') {
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem(PROFILE_CACHE_KEY)
          } catch {}
        }
        queryClient.setQueryData(['user_profile'], DEFAULT_PROFILE)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [supabase, queryClient])

  const query = useQuery<CachedProfile>({
    queryKey: ['user_profile'],
    queryFn: async (): Promise<CachedProfile> => {
      const cached = getCachedProfile()
      let user = (await supabase.auth.getUser()).data.user
      if (!user) {
        const { data: sessionData } = await supabase.auth.getSession()
        user = sessionData?.session?.user ?? null
      }

      if (!user) {
        return cached
      }

      const metaName =
        (user.user_metadata?.display_name as string) ||
        (user.user_metadata?.name as string) ||
        ''
      const metaAvatar = user.user_metadata?.avatar_id as number | undefined

      const { data } = await fetchUserProfile(supabase, user.id)

      const resolvedEmail =
        user.email ||
        (user.user_metadata?.email as string) ||
        data?.email ||
        cached.email ||
        null

      let resolvedName =
        data?.display_name?.trim() ||
        metaName.trim() ||
        (cached.displayName !== 'Aspirant' ? cached.displayName : '') ||
        resolvedEmail?.split('@')[0] ||
        'Aspirant'

      if (resolvedName === 'Aspirant' && metaName.trim()) {
        resolvedName = metaName.trim()
      }

      const resolvedAvatar =
        data?.avatar_id && data.avatar_id >= 1 && data.avatar_id <= 6
          ? data.avatar_id
          : metaAvatar && metaAvatar >= 1 && metaAvatar <= 6
            ? metaAvatar
            : cached.avatarId || 1

      // Ensure DB profile row has the name and email
      if (!data || !data.display_name || data.display_name === 'Aspirant' || (resolvedEmail && !data.email)) {
        try {
          await supabase
            .from('profiles')
            .upsert(
              {
                id: user.id,
                display_name: resolvedName,
                avatar_id: resolvedAvatar,
                email: resolvedEmail,
                phone: user.phone || data?.phone || null,
              },
              { onConflict: 'id' }
            )
        } catch {
          // Ignore upsert error on read
        }
      }

      const fresh: CachedProfile = {
        id: user.id,
        displayName: resolvedName,
        avatarId: resolvedAvatar,
        email: resolvedEmail,
        phone: user.phone || data?.phone || cached.phone || null,
        welcomeSeenAt: data?.welcome_seen_at || null,
      }

      saveCachedProfile(fresh)
      return fresh
    },
    placeholderData: () => getCachedProfile(),
    staleTime: 60 * 1000,
    gcTime: 60 * 60 * 1000,
  })

  const updateProfileMutation = useMutation<
    void,
    Error,
    { displayName: string; avatarId: number | null },
    { previous?: CachedProfile }
  >({
    mutationFn: async ({ displayName, avatarId }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { error } = await updateUserProfile(supabase, user.id, {
        display_name: displayName,
        avatar_id: avatarId,
      })
      if (error) throw error
    },
    onMutate: async (updates) => {
      await queryClient.cancelQueries({ queryKey: ['user_profile'] })
      const previous = queryClient.getQueryData<CachedProfile>(['user_profile']) || getCachedProfile()

      const optimistic: CachedProfile = {
        ...previous,
        displayName: updates.displayName,
        avatarId: updates.avatarId,
      }

      saveCachedProfile(optimistic)
      queryClient.setQueryData(['user_profile'], optimistic)
      return { previous }
    },
    onError: (err, variables, context) => {
      if (context?.previous) {
        saveCachedProfile(context.previous)
        queryClient.setQueryData(['user_profile'], context.previous)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['user_profile'] })
    },
  })

  // Guarantee SSR & hydration consistency: return DEFAULT_PROFILE until client mounts
  const profile = mounted
    ? (query.data || getCachedProfile())
    : DEFAULT_PROFILE

  return {
    profile,
    displayName: profile.displayName,
    avatarId: profile.avatarId,
    email: profile.email,
    isLoading: query.isLoading && !query.data,
    updateProfile: updateProfileMutation.mutateAsync,
    isUpdating: updateProfileMutation.isPending,
    refetch: query.refetch,
  }
}
