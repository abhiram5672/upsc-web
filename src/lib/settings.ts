export interface StudySection {
  id: string
  name: string
}

export const DEFAULT_STUDY_SECTIONS: StudySection[] = [
  { id: 'ca', name: 'Current Affairs' },
  { id: 'aw', name: 'Answer Writing' },
  { id: 'rev', name: 'Revision' },
]

export const MIN_STUDY_SECTIONS = 3
export const MAX_STUDY_SECTIONS = 10

export interface MandatoryRuleLabels {
  ca: string
  aw: string
  rev: string
  [key: string]: string | undefined
}

export const DEFAULT_MANDATORY_RULE_LABELS: MandatoryRuleLabels = {
  ca: 'Current Affairs',
  aw: 'Answer Writing',
  rev: 'Revision',
}

export interface MandatoryRule {
  fromHours: number
  ca: number
  aw: number
  rev: number
  allocations?: Record<string, number>
  labels?: MandatoryRuleLabels
  sections?: StudySection[]
  [key: string]: unknown
}

export interface AppSettings {
  revisionGaps: number[]
  ptsRevisionGaps: number[]
  rules: MandatoryRule[]
  sections?: StudySection[]
  mandatory_rule_labels?: MandatoryRuleLabels
  mandatoryRuleLabels?: MandatoryRuleLabels
  notifications_enabled?: boolean
  notificationsEnabled?: boolean
}

/**
 * Ported from Dart function: AppSettings.defaultSettings()
 * in lib/models/app_settings.dart
 */
export const DEFAULT_APP_SETTINGS: AppSettings = {
  revisionGaps: [1, 7, 30],
  ptsRevisionGaps: [1, 2, 4, 7],
  rules: [
    { fromHours: 0, ca: 2.5, aw: 1.5, rev: 0.5 },
    { fromHours: 4, ca: 1.5, aw: 1.0, rev: 0.5 },
    { fromHours: 6, ca: 1.5, aw: 1.0, rev: 0.5 },
    { fromHours: 8, ca: 1.0, aw: 0.5, rev: 0.5 },
  ],
  sections: DEFAULT_STUDY_SECTIONS,
  mandatory_rule_labels: DEFAULT_MANDATORY_RULE_LABELS,
  mandatoryRuleLabels: DEFAULT_MANDATORY_RULE_LABELS,
  notifications_enabled: true,
  notificationsEnabled: true,
}

/**
 * Ported from Dart constructor: AppSettings.fromMap(Map<dynamic, dynamic> m)
 * in lib/models/app_settings.dart
 */
export function parseAppSettings(m: Record<string, unknown> | null): AppSettings {
  if (!m) return DEFAULT_APP_SETTINGS

  let gaps: number[] = [1, 7, 30]
  if (Array.isArray(m.revision_gaps) && m.revision_gaps.length > 0) {
    const valid = m.revision_gaps
      .filter((x) => x !== null && x !== undefined && typeof x !== 'boolean' && x !== '')
      .map((x) => Number(x))
      .filter((x) => Number.isInteger(x) && x > 0)
    gaps = valid.length > 0 ? valid : [1, 7, 30]
  }

  let ptsGaps: number[] = [1, 2, 4, 7]
  if (Array.isArray(m.pts_revision_gaps) && m.pts_revision_gaps.length > 0) {
    const validPts = m.pts_revision_gaps
      .filter((x) => x !== null && x !== undefined && typeof x !== 'boolean' && x !== '')
      .map((x) => Number(x))
      .filter((x) => Number.isInteger(x) && x > 0)
    ptsGaps = validPts.length > 0 ? validPts : [1, 2, 4, 7]
  }

  // Parse optional mandatory_rule_labels, falling back to defaults
  let labels: MandatoryRuleLabels = { ...DEFAULT_MANDATORY_RULE_LABELS }
  const rawLabels = (m.mandatory_rule_labels ?? m.mandatoryRuleLabels) as Record<string, unknown> | undefined
  if (rawLabels && typeof rawLabels === 'object') {
    const ca = typeof rawLabels.ca === 'string' && rawLabels.ca.trim() ? rawLabels.ca.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.ca
    const aw = typeof rawLabels.aw === 'string' && rawLabels.aw.trim() ? rawLabels.aw.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.aw
    const rev = typeof rawLabels.rev === 'string' && rawLabels.rev.trim() ? rawLabels.rev.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.rev
    labels = { ...rawLabels, ca, aw, rev } as MandatoryRuleLabels
  } else if (Array.isArray(m.mandatory_rules) && m.mandatory_rules.length > 0) {
    const firstRule = m.mandatory_rules[0] as Record<string, unknown> | undefined
    const ruleLabels = (firstRule?.labels ?? firstRule?.mandatory_rule_labels) as Record<string, unknown> | undefined
    if (ruleLabels && typeof ruleLabels === 'object') {
      const ca = typeof ruleLabels.ca === 'string' && ruleLabels.ca.trim() ? ruleLabels.ca.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.ca
      const aw = typeof ruleLabels.aw === 'string' && ruleLabels.aw.trim() ? ruleLabels.aw.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.aw
      const rev = typeof ruleLabels.rev === 'string' && ruleLabels.rev.trim() ? ruleLabels.rev.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.rev
      labels = { ...ruleLabels, ca, aw, rev } as MandatoryRuleLabels
    }
  }

  // Parse optional sections list (up to 10 sections)
  let sections: StudySection[] = []
  const rawSections = (m.sections ?? (Array.isArray(m.mandatory_rules) && m.mandatory_rules.length > 0 ? (m.mandatory_rules[0] as Record<string, unknown>)?.sections : undefined)) as unknown
  if (Array.isArray(rawSections) && rawSections.length > 0) {
    const seen = new Set<string>()
    for (const item of rawSections) {
      if (item && typeof item === 'object') {
        const id = String((item as Record<string, unknown>).id || '').trim()
        const name = String((item as Record<string, unknown>).name || '').trim().slice(0, 30)
        if (id && !seen.has(id)) {
          seen.add(id)
          sections.push({ id, name: name || 'Study Section' })
        }
      }
    }
    sections = sections.slice(0, MAX_STUDY_SECTIONS)
  }

  // If no sections explicitly specified, default to 3 sections using labels
  if (sections.length === 0) {
    sections = [
      { id: 'ca', name: labels.ca || DEFAULT_MANDATORY_RULE_LABELS.ca },
      { id: 'aw', name: labels.aw || DEFAULT_MANDATORY_RULE_LABELS.aw },
      { id: 'rev', name: labels.rev || DEFAULT_MANDATORY_RULE_LABELS.rev },
    ]
  }

  // Keep labels synchronized with any custom section names for ca, aw, rev
  for (const s of sections) {
    if (s.id === 'ca') labels.ca = s.name
    else if (s.id === 'aw') labels.aw = s.name
    else if (s.id === 'rev') labels.rev = s.name
    else labels[s.id] = s.name
  }

  let rulesList: MandatoryRule[] = []
  if (Array.isArray(m.mandatory_rules) && m.mandatory_rules.length > 0) {
    rulesList = m.mandatory_rules.map((r: Record<string, unknown>) => {
      const fromHours = Number(r.from_hours ?? r.fromHours ?? 0)
      const ca = Number(r.ca ?? 0)
      const aw = Number(r.aw ?? 0)
      const rev = Number(r.rev ?? 0)
      const allocations: Record<string, number> = { ca, aw, rev }

      for (const s of sections) {
        if (s.id !== 'ca' && s.id !== 'aw' && s.id !== 'rev') {
          const rawAlloc = (r.allocations as Record<string, unknown> | undefined)?.[s.id] ?? r[s.id]
          allocations[s.id] = rawAlloc !== undefined && rawAlloc !== null && rawAlloc !== '' ? Number(rawAlloc) : 0
        }
      }

      return {
        ...r,
        fromHours,
        ca,
        aw,
        rev,
        allocations,
        sections,
      }
    })
  }

  if (rulesList.length === 0) {
    rulesList = DEFAULT_APP_SETTINGS.rules.map((r) => ({
      ...r,
      allocations: { ca: r.ca, aw: r.aw, rev: r.rev },
      sections,
    }))
  } else {
    // Sort rules by fromHours and lock the first row's fromHours at 0
    rulesList.sort((a, b) => a.fromHours - b.fromHours)
    rulesList[0].fromHours = 0
  }

  const notificationsEnabled =
    m.notifications_enabled !== undefined && m.notifications_enabled !== null
      ? Boolean(m.notifications_enabled)
      : m.notificationsEnabled !== undefined && m.notificationsEnabled !== null
      ? Boolean(m.notificationsEnabled)
      : true

  return {
    revisionGaps: gaps,
    ptsRevisionGaps: ptsGaps,
    rules: rulesList,
    sections,
    mandatory_rule_labels: labels,
    mandatoryRuleLabels: labels,
    notifications_enabled: notificationsEnabled,
    notificationsEnabled: notificationsEnabled,
  }
}

/**
 * Resolves user activity labels from settings, falling back to DEFAULT_MANDATORY_RULE_LABELS
 * for null/undefined settings, missing labels, or empty/whitespace-only values.
 */
export function getActivityLabels(
  settings?: {
    mandatory_rule_labels?: Partial<MandatoryRuleLabels> | null
    mandatoryRuleLabels?: Partial<MandatoryRuleLabels> | null
    sections?: StudySection[] | null
  } | null
): MandatoryRuleLabels {
  const result: MandatoryRuleLabels = { ...DEFAULT_MANDATORY_RULE_LABELS }
  if (!settings) {
    return result
  }

  const rawLabels = (settings.mandatory_rule_labels ?? settings.mandatoryRuleLabels) as Record<string, unknown> | undefined
  if (rawLabels && typeof rawLabels === 'object') {
    for (const [k, v] of Object.entries(rawLabels)) {
      if (typeof v === 'string' && v.trim()) {
        result[k] = v.trim().slice(0, 30)
      }
    }
  }

  if (settings.sections && Array.isArray(settings.sections)) {
    for (const s of settings.sections) {
      if (s && s.id && typeof s.name === 'string' && s.name.trim()) {
        result[s.id] = s.name.trim().slice(0, 30)
      }
    }
  }

  // Ensure ca, aw, rev always have non-empty values
  if (!result.ca) result.ca = DEFAULT_MANDATORY_RULE_LABELS.ca
  if (!result.aw) result.aw = DEFAULT_MANDATORY_RULE_LABELS.aw
  if (!result.rev) result.rev = DEFAULT_MANDATORY_RULE_LABELS.rev

  return result
}

/**
 * Resolves active study sections from settings, defaulting to the 3 standard sections.
 */
export function getStudySections(
  settings?: {
    sections?: StudySection[] | null
    mandatory_rule_labels?: Partial<MandatoryRuleLabels> | null
    mandatoryRuleLabels?: Partial<MandatoryRuleLabels> | null
  } | null
): StudySection[] {
  if (settings?.sections && Array.isArray(settings.sections) && settings.sections.length > 0) {
    return settings.sections.slice(0, MAX_STUDY_SECTIONS)
  }
  const labels = getActivityLabels(settings)
  return [
    { id: 'ca', name: labels.ca },
    { id: 'aw', name: labels.aw },
    { id: 'rev', name: labels.rev },
  ]
}
