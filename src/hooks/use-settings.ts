'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { parseAppSettings, DEFAULT_APP_SETTINGS, type AppSettings } from '@/lib/settings'
import { fetchUserSettings, updateUserSettings } from '@/lib/rpc/settings'

export function useSettingsData() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  const query = useQuery<{
    settings: AppSettings
    userEmail: string | null
  }>({
    queryKey: ['settings'],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        return {
          settings: DEFAULT_APP_SETTINGS,
          userEmail: 'Aspirant',
        }
      }

      const { data, error } = await fetchUserSettings(supabase, user.id)
      if (error) {
        console.warn('Error fetching settings, using defaults:', error)
      }

      return {
        settings: data ? parseAppSettings(data) : DEFAULT_APP_SETTINGS,
        userEmail: user.email || user.phone || 'Aspirant',
      }
    },
  })

  const updateMutation = useMutation<
    void,
    Error,
    {
      revisionGaps?: number[]
      ptsRevisionGaps?: number[]
    }
  >({
    mutationFn: async ({ revisionGaps, ptsRevisionGaps }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const current = query.data?.settings ?? DEFAULT_APP_SETTINGS
      const gapsToSave = revisionGaps ?? current.revisionGaps
      const ptsGapsToSave = ptsRevisionGaps ?? current.ptsRevisionGaps

      const { error } = await updateUserSettings(supabase, {
        user_id: user.id,
        revision_gaps: gapsToSave,
        pts_revision_gaps: ptsGapsToSave,
      })

      if (error) throw new Error(error.message)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  return {
    settings: query.data?.settings ?? DEFAULT_APP_SETTINGS,
    userEmail: query.data?.userEmail ?? null,
    isLoading: query.isLoading,
    refetch: query.refetch,
    updateSettings: updateMutation.mutateAsync,
    isSaving: updateMutation.isPending,
  }
}
