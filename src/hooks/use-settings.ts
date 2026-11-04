'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { parseAppSettings, DEFAULT_APP_SETTINGS, type AppSettings, type MandatoryRule } from '@/lib/settings'
import { fetchUserSettings, updateUserSettings, updateMandatoryRules } from '@/lib/rpc/settings'

export function useSettingsData() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  const query = useQuery<{
    settings: AppSettings
    userEmail: string | null
  }>({
    queryKey: ['settings'],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        let fallbackRules = DEFAULT_APP_SETTINGS.rules
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('upsc_mandatory_rules_local')
          if (stored) {
            try {
              fallbackRules = JSON.parse(stored)
            } catch {}
          }
        }
        return {
          settings: {
            ...DEFAULT_APP_SETTINGS,
            rules: fallbackRules,
          },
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

      if (error) throw error
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const updateMandatoryRulesMutation = useMutation<
    void,
    Error,
    MandatoryRule[]
  >({
    mutationFn: async (rules) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('upsc_mandatory_rules_local', JSON.stringify(rules))
        }
        return
      }

      const dbRules = rules.map((r) => ({
        from_hours: r.fromHours,
        ca: r.ca,
        aw: r.aw,
        rev: r.rev,
      }))

      await updateMandatoryRules(supabase, user.id, dbRules)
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
    saveMandatoryRules: updateMandatoryRulesMutation.mutateAsync,
    isSavingRules: updateMandatoryRulesMutation.isPending,
  }
}
