export interface MandatoryRuleLabels {
  ca: string
  aw: string
  rev: string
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
  labels?: MandatoryRuleLabels
}

export interface AppSettings {
  revisionGaps: number[]
  ptsRevisionGaps: number[]
  rules: MandatoryRule[]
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

  let rulesList: MandatoryRule[] = []
  if (Array.isArray(m.mandatory_rules) && m.mandatory_rules.length > 0) {
    rulesList = m.mandatory_rules.map((r: Record<string, unknown>) => ({
      fromHours: Number(r.from_hours ?? r.fromHours ?? 0),
      ca: Number(r.ca ?? 0),
      aw: Number(r.aw ?? 0),
      rev: Number(r.rev ?? 0),
    }))
  }

  if (rulesList.length === 0) {
    rulesList = DEFAULT_APP_SETTINGS.rules
  } else {
    // Sort rules by fromHours and lock the first row's fromHours at 0
    rulesList.sort((a, b) => a.fromHours - b.fromHours)
    rulesList[0].fromHours = 0
  }

  // Parse optional mandatory_rule_labels, falling back to defaults
  let labels: MandatoryRuleLabels = { ...DEFAULT_MANDATORY_RULE_LABELS }
  const rawLabels = (m.mandatory_rule_labels ?? m.mandatoryRuleLabels) as Record<string, unknown> | undefined
  if (rawLabels && typeof rawLabels === 'object') {
    const ca = typeof rawLabels.ca === 'string' && rawLabels.ca.trim() ? rawLabels.ca.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.ca
    const aw = typeof rawLabels.aw === 'string' && rawLabels.aw.trim() ? rawLabels.aw.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.aw
    const rev = typeof rawLabels.rev === 'string' && rawLabels.rev.trim() ? rawLabels.rev.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.rev
    labels = { ca, aw, rev }
  } else if (Array.isArray(m.mandatory_rules) && m.mandatory_rules.length > 0) {
    const firstRule = m.mandatory_rules[0] as Record<string, unknown> | undefined
    const ruleLabels = (firstRule?.labels ?? firstRule?.mandatory_rule_labels) as Record<string, unknown> | undefined
    if (ruleLabels && typeof ruleLabels === 'object') {
      const ca = typeof ruleLabels.ca === 'string' && ruleLabels.ca.trim() ? ruleLabels.ca.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.ca
      const aw = typeof ruleLabels.aw === 'string' && ruleLabels.aw.trim() ? ruleLabels.aw.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.aw
      const rev = typeof ruleLabels.rev === 'string' && ruleLabels.rev.trim() ? ruleLabels.rev.trim().slice(0, 30) : DEFAULT_MANDATORY_RULE_LABELS.rev
      labels = { ca, aw, rev }
    }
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
  } | null
): MandatoryRuleLabels {
  if (!settings) {
    return DEFAULT_MANDATORY_RULE_LABELS
  }

  const rawLabels = settings.mandatory_rule_labels ?? settings.mandatoryRuleLabels
  if (!rawLabels) {
    return DEFAULT_MANDATORY_RULE_LABELS
  }

  const ca =
    typeof rawLabels.ca === 'string' && rawLabels.ca.trim()
      ? rawLabels.ca.trim().slice(0, 30)
      : DEFAULT_MANDATORY_RULE_LABELS.ca
  const aw =
    typeof rawLabels.aw === 'string' && rawLabels.aw.trim()
      ? rawLabels.aw.trim().slice(0, 30)
      : DEFAULT_MANDATORY_RULE_LABELS.aw
  const rev =
    typeof rawLabels.rev === 'string' && rawLabels.rev.trim()
      ? rawLabels.rev.trim().slice(0, 30)
      : DEFAULT_MANDATORY_RULE_LABELS.rev

  return { ca, aw, rev }
}
