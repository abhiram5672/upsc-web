'use client'

import React from 'react'
import { Monitor, Sun, Moon, Check } from 'lucide-react'
import { useAppTheme } from '@/context/theme-context'
import { ACCENT_PALETTES, type ThemeMode, type AccentName } from '@/lib/theme'
import { cn } from '@/lib/utils'

export function ThemeSwitcher({ className }: { className?: string }) {
  const {
    themeMode,
    setThemeMode,
    accent,
    setAccent,
    resolvedTheme,
  } = useAppTheme()

  const modes: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    {
      value: 'system',
      label: 'System',
      icon: <Monitor className="size-4" />,
    },
    {
      value: 'light',
      label: 'Light',
      icon: <Sun className="size-4" />,
    },
    {
      value: 'dark',
      label: 'Dark',
      icon: <Moon className="size-4" />,
    },
  ]

  const isDark = resolvedTheme === 'dark'

  return (
    <div className={cn('space-y-6', className)}>
      {/* 1. Appearance Mode Switcher */}
      <div>
        <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400 block mb-2.5">
          Appearance
        </label>
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10">
          {modes.map((mode) => {
            const isSelected = themeMode === mode.value
            return (
              <button
                key={mode.value}
                type="button"
                onClick={() => setThemeMode(mode.value)}
                className={cn(
                  'flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer',
                  isSelected
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                {mode.icon}
                <span>{mode.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 2. Accent Color Palette Picker */}
      <div>
        <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400 block mb-3">
          Accent Palette
        </label>
        <div className="flex items-center justify-between gap-2 sm:gap-4 flex-wrap">
          {Object.entries(ACCENT_PALETTES).map(([key, palette]) => {
            const isSelected = accent === key
            const colorHex = isDark ? palette.dark : palette.light
            const fgHex = isDark ? palette.darkForeground : palette.lightForeground

            return (
              <button
                key={key}
                type="button"
                onClick={() => setAccent(key as AccentName)}
                className="flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
              >
                <div
                  className={cn(
                    'size-11 sm:size-12 rounded-full flex items-center justify-center transition-all duration-200 shadow-sm relative',
                    isSelected
                      ? 'ring-3 ring-offset-2 scale-105'
                      : 'hover:scale-105 opacity-90 hover:opacity-100'
                  )}
                  style={{
                    backgroundColor: colorHex,
                    // Active ring color
                    ['--tw-ring-color' as string]: colorHex,
                    ['--tw-ring-offset-color' as string]: isDark ? '#0B1220' : '#E6ECF5',
                  }}
                  title={palette.label}
                >
                  {isSelected && (
                    <Check
                      className="size-5 transition-transform duration-150 animate-in zoom-in-50"
                      style={{ color: fgHex }}
                      strokeWidth={3}
                    />
                  )}
                </div>
                <span
                  className={cn(
                    'text-[11px] font-medium transition-colors',
                    isSelected
                      ? 'font-bold text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-300'
                  )}
                >
                  {palette.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
