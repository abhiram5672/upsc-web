import { type AppSettings, DEFAULT_APP_SETTINGS } from './settings'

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
 * Scans the mandatory rules in order; the last rule whose fromHours
 * is <= classHours is selected as the allocation for the day.
 */
export function allocationFor(classHours: number, settings: AppSettings = DEFAULT_APP_SETTINGS): Allocation {
  if (!settings.rules || settings.rules.length === 0) {
    return new Allocation(2.5, 1.5, 0.5)
  }
  let pick = settings.rules[0]
  for (const r of settings.rules) {
    if (classHours >= r.fromHours) {
      pick = r
    }
  }
  return new Allocation(pick.ca, pick.aw, pick.rev)
}
