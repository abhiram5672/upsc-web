'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import {
  parseAppSettings,
  DEFAULT_APP_SETTINGS,
  DEFAULT_MANDATORY_RULE_LABELS,
  DEFAULT_STUDY_SECTIONS,
  type AppSettings,
  type MandatoryRule,
  type MandatoryRuleLabels,
  type StudySection,
} from '@/lib/settings'
import { fetchUserSettings, updateUserSettings, updateMandatoryRules } from '@/lib/rpc/settings'

export type SaveMandatoryRulesInput =
  | MandatoryRule[]
  | {
      rules: MandatoryRule[]
      labels?: MandatoryRuleLabels
      sections?: StudySection[]
    }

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
        let fallbackLabels = DEFAULT_MANDATORY_RULE_LABELS
        let fallbackSections = DEFAULT_STUDY_SECTIONS
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('upsc_mandatory_rules_local')
          if (stored) {
            try {
              fallbackRules = JSON.parse(stored)
            } catch {}
          }
          const storedLabels = localStorage.getItem('upsc_mandatory_rule_labels_local')
          if (storedLabels) {
            try {
              fallbackLabels = JSON.parse(storedLabels)
            } catch {}
          }
          const storedSections = localStorage.getItem('upsc_study_sections_local')
          if (storedSections) {
            try {
              fallbackSections = JSON.parse(storedSections)
            } catch {}
          }
        }
        return {
          settings: {
            ...DEFAULT_APP_SETTINGS,
            rules: fallbackRules,
            sections: fallbackSections,
            mandatory_rule_labels: fallbackLabels,
            mandatoryRuleLabels: fallbackLabels,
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
      notifications_enabled?: boolean
    }
  >({
    mutationFn: async ({ revisionGaps, ptsRevisionGaps, notifications_enabled }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const current = query.data?.settings ?? DEFAULT_APP_SETTINGS
      const gapsToSave = revisionGaps ?? current.revisionGaps
      const ptsGapsToSave = ptsRevisionGaps ?? current.ptsRevisionGaps
      const notifToSave =
        notifications_enabled !== undefined
          ? notifications_enabled
          : current.notifications_enabled ?? true

      const { error } = await updateUserSettings(supabase, {
        user_id: user.id,
        revision_gaps: gapsToSave,
        pts_revision_gaps: ptsGapsToSave,
        notifications_enabled: notifToSave,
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
    SaveMandatoryRulesInput
  >({
    mutationFn: async (input) => {
      const rules = Array.isArray(input) ? input : input.rules
      const labels = Array.isArray(input) ? undefined : input.labels
      const sections = Array.isArray(input) ? undefined : input.sections

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('upsc_mandatory_rules_local', JSON.stringify(rules))
          if (labels) {
            localStorage.setItem('upsc_mandatory_rule_labels_local', JSON.stringify(labels))
          }
          if (sections) {
            localStorage.setItem('upsc_study_sections_local', JSON.stringify(sections))
          }
        }
        return
      }

      const dbRules = rules.map((r, i) => ({
        ...r,
        from_hours: r.fromHours,
        ca: r.ca,
        aw: r.aw,
        rev: r.rev,
        ...(i === 0 && labels ? { labels } : {}),
        ...(i === 0 && sections ? { sections } : {}),
      }))

      await updateMandatoryRules(supabase, user.id, dbRules, labels, sections)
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
