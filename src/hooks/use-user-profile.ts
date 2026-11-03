'use client'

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

  const query = useQuery<CachedProfile>({
    queryKey: ['user_profile'],
    queryFn: async (): Promise<CachedProfile> => {
      const cached = getCachedProfile()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        return cached
      }

      const { data, error } = await fetchUserProfile(supabase, user.id)
      if (error || !data) {
        const fallback: CachedProfile = {
          ...cached,
          id: user.id,
          email: user.email || user.phone || cached.email,
        }
        saveCachedProfile(fallback)
        return fallback
      }

      const fresh: CachedProfile = {
        id: data.id,
        displayName: data.display_name?.trim() || user.email?.split('@')[0] || 'Aspirant',
        avatarId:
          data.avatar_id && data.avatar_id >= 1 && data.avatar_id <= 6
            ? data.avatar_id
            : 1,
        email: data.email || user.email || null,
        phone: data.phone || user.phone || null,
      }

      saveCachedProfile(fresh)
      return fresh
    },
    initialData: getCachedProfile,
    staleTime: 10 * 60 * 1000, // 10 minutes stale time
    gcTime: 60 * 60 * 1000,    // 1 hour cache time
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

  const profile = query.data || getCachedProfile()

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
