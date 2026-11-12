import {
  type AppSettings,
  type MandatoryRule,
  type StudySection,
  DEFAULT_APP_SETTINGS,
  DEFAULT_STUDY_SECTIONS,
} from './settings'

/**
 * Ported from Dart class: Allocation
 * in lib/core/allocation_logic.dart
 */
export class Allocation {
  readonly ca: number
  readonly aw: number
  readonly rev: number
  readonly sections: Record<string, number>

  constructor(
    ca: number,
    aw: number,
    rev: number,
    sections: Record<string, number> = {}
  ) {
    this.ca = ca
    this.aw = aw
    this.rev = rev
    this.sections = {
      ca,
      aw,
      rev,
      ...sections,
    }
  }

  get(sectionId: string): number {
    return (
      this.sections[sectionId] ??
      (sectionId === 'ca' ? this.ca : sectionId === 'aw' ? this.aw : sectionId === 'rev' ? this.rev : 0)
    )
  }

  get total(): number {
    return Object.values(this.sections).reduce((sum, h) => sum + (Number(h) || 0), 0)
  }
}

/**
 * Ported from Dart function: allocationFor(double classHours, AppSettings settings)
 * in lib/core/allocation_logic.dart
 *
 * Rules: settings.mandatory_rules, sorted by from_hours ascending.
 * allocationFor(classHours, rules): pick the last rule whose from_hours
 * is less than or equal to classHours. If none matches, use the first rule.
 */
export function allocationFor(
  classHours: number,
  settingsOrRules: AppSettings | MandatoryRule[] = DEFAULT_APP_SETTINGS,
  sections?: StudySection[]
): Allocation {
  const rules = Array.isArray(settingsOrRules)
    ? settingsOrRules
    : settingsOrRules?.rules ?? DEFAULT_APP_SETTINGS.rules

  const activeSections =
    sections ??
    (Array.isArray(settingsOrRules) ? undefined : settingsOrRules?.sections) ??
    DEFAULT_STUDY_SECTIONS

  if (!rules || rules.length === 0) {
    const sectionMap: Record<string, number> = {}
    for (const s of activeSections) {
      sectionMap[s.id] = s.id === 'ca' ? 2.5 : s.id === 'aw' ? 1.5 : s.id === 'rev' ? 0.5 : 0
    }
    return new Allocation(2.5, 1.5, 0.5, sectionMap)
  }

  const sortedRules = [...rules].sort((a, b) => a.fromHours - b.fromHours)
  let pick = sortedRules[0]
  for (const r of sortedRules) {
    if (classHours >= r.fromHours) {
      pick = r
    }
  }

  const sectionMap: Record<string, number> = {}
  for (const s of activeSections) {
    const val =
      (pick as Record<string, unknown>)[s.id] ??
      (pick.allocations && (pick.allocations as Record<string, number>)[s.id])
    if (val !== undefined && val !== null && val !== '') {
      sectionMap[s.id] = Number(val)
    } else if (s.id === 'ca') {
      sectionMap[s.id] = pick.ca ?? 0
    } else if (s.id === 'aw') {
      sectionMap[s.id] = pick.aw ?? 0
    } else if (s.id === 'rev') {
      sectionMap[s.id] = pick.rev ?? 0
    } else {
      sectionMap[s.id] = 0
    }
  }

  return new Allocation(
    sectionMap.ca ?? pick.ca ?? 0,
    sectionMap.aw ?? pick.aw ?? 0,
    sectionMap.rev ?? pick.rev ?? 0,
    sectionMap
  )
}
