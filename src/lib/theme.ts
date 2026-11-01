/**
 * UPSC Study Tracker Theme System
 * Centralized theme configuration for light/dark modes, accents, and glass styling.
 */

export type ThemeMode = 'system' | 'light' | 'dark'

export interface AccentDefinition {
  name: string
  label: string
  light: string
  dark: string
  lightForeground: string
  darkForeground: string
}

export const ACCENT_PALETTES: Record<string, AccentDefinition> = {
  Aqua: {
    name: 'Aqua',
    label: 'Aqua',
    light: '#0B6A80',
    dark: '#5FD3F3',
    lightForeground: '#FFFFFF',
    darkForeground: '#0B1220',
  },
  Navy: {
    name: 'Navy',
    label: 'Navy',
    light: '#1B1A4B',
    dark: '#818CF8',
    lightForeground: '#FFFFFF',
    darkForeground: '#0B1220',
  },
  Indigo: {
    name: 'Indigo',
    label: 'Indigo',
    light: '#3730A3',
    dark: '#A5B4FC',
    lightForeground: '#FFFFFF',
    darkForeground: '#0B1220',
  },
  Violet: {
    name: 'Violet',
    label: 'Violet',
    light: '#6D28D9',
    dark: '#C4B5FD',
    lightForeground: '#FFFFFF',
    darkForeground: '#0B1220',
  },
  Amber: {
    name: 'Amber',
    label: 'Amber',
    light: '#B45309',
    dark: '#FFD93B',
    lightForeground: '#FFFFFF',
    darkForeground: '#0B1220',
  },
}

export type AccentName = keyof typeof ACCENT_PALETTES

export const THEME_BACKGROUNDS = {
  light: '#E6ECF5',
  dark: '#0B1220',
} as const

export const GLASS_SPEC = {
  light: {
    fill: 'rgba(255, 255, 255, 0.70)',
    gradient:
      'linear-gradient(135deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.62) 100%)',
    border: 'rgba(255, 255, 255, 0.65)',
    shadow: '0 8px 32px 0 rgba(11, 18, 32, 0.06)',
  },
  dark: {
    fill: 'rgba(255, 255, 255, 0.10)',
    gradient:
      'linear-gradient(135deg, rgba(255, 255, 255, 0.13) 0%, rgba(255, 255, 255, 0.07) 100%)',
    border: 'rgba(255, 255, 255, 0.14)',
    shadow: '0 8px 32px 0 rgba(0, 0, 0, 0.38)',
  },
} as const

export const DEFAULT_THEME_MODE: ThemeMode = 'system'
export const DEFAULT_ACCENT: AccentName = 'Aqua'
