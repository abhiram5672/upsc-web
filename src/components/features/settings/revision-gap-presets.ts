export type RevisionGapPresetId = 'frequent' | 'less_frequent' | 'custom'

export interface RevisionGapPreset {
  id: RevisionGapPresetId
  name: string
  summary: string
  gaps?: readonly number[]
}

export const SYLLABUS_GAP_PRESETS: readonly RevisionGapPreset[] = [
  {
    id: 'frequent',
    name: 'Frequent',
    summary: 'Closer reviews to keep topics fresh.',
    gaps: [1, 3, 7, 14, 30],
  },
  {
    id: 'less_frequent',
    name: 'Less frequent',
    summary: 'Lighter schedule with wider spacing.',
    gaps: [1, 7, 30],
  },
  {
    id: 'custom',
    name: 'Custom',
    summary: 'Choose your own gap days manually.',
  },
] as const

export const EXAM_GAP_PRESETS: readonly RevisionGapPreset[] = [
  {
    id: 'frequent',
    name: 'Frequent',
    summary: 'Tighter spacing before mock exams.',
    gaps: [1, 2, 4, 7],
  },
  {
    id: 'less_frequent',
    name: 'Less frequent',
    summary: 'Fewer reviews with wider intervals.',
    gaps: [1, 3, 7],
  },
  {
    id: 'custom',
    name: 'Custom',
    summary: 'Choose your own gap days manually.',
  },
] as const

export function matchesGapList(
  savedGaps: readonly number[],
  presetGaps: readonly number[]
): boolean {
  if (savedGaps.length !== presetGaps.length) return false
  for (let i = 0; i < savedGaps.length; i++) {
    if (savedGaps[i] !== presetGaps[i]) return false
  }
  return true
}

export function detectRevisionGapPreset(
  savedGaps: readonly number[],
  presets: readonly RevisionGapPreset[]
): RevisionGapPresetId {
  for (const preset of presets) {
    if (preset.gaps && matchesGapList(savedGaps, preset.gaps)) {
      return preset.id
    }
  }
  return 'custom'
}

export function getPresetGaps(
  presetId: RevisionGapPresetId,
  presets: readonly RevisionGapPreset[]
): number[] | null {
  const match = presets.find((p) => p.id === presetId)
  return match?.gaps ? [...match.gaps] : null
}
