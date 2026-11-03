import { type AppSettings, type MandatoryRule, DEFAULT_APP_SETTINGS } from './settings'

/**
 * Ported from Dart class: Allocation
 * in lib/core/allocation_logic.dart
 */
export class Allocation {
  readonly ca: number
  readonly aw: number
  readonly rev: number

  constructor(ca: number, aw: number, rev: number) {
    this.ca = ca
    this.aw = aw
    this.rev = rev
  }

  get total(): number {
    return this.ca + this.aw + this.rev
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
  settingsOrRules: AppSettings | MandatoryRule[] = DEFAULT_APP_SETTINGS
): Allocation {
  const rules = Array.isArray(settingsOrRules)
    ? settingsOrRules
    : settingsOrRules?.rules ?? DEFAULT_APP_SETTINGS.rules

  if (!rules || rules.length === 0) {
    return new Allocation(2.5, 1.5, 0.5)
  }

  const sortedRules = [...rules].sort((a, b) => a.fromHours - b.fromHours)
  let pick = sortedRules[0]
  for (const r of sortedRules) {
    if (classHours >= r.fromHours) {
      pick = r
    }
  }
  return new Allocation(pick.ca, pick.aw, pick.rev)
}
