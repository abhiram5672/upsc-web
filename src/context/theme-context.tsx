'use client'

import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import {
  type ThemeMode,
  type AccentName,
  ACCENT_PALETTES,
  THEME_BACKGROUNDS,
  DEFAULT_THEME_MODE,
  DEFAULT_ACCENT,
} from '@/lib/theme'

interface ThemeContextValue {
  themeMode: ThemeMode
  setThemeMode: (mode: ThemeMode) => void
  accent: AccentName
  setAccent: (accent: AccentName) => void
  resolvedTheme: 'light' | 'dark'
  currentAccentColor: string
  currentAccentForeground: string
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

const THEME_MODE_KEY = 'upsc_theme_mode'
const ACCENT_KEY = 'upsc_theme_accent'

const emptySubscribe = () => () => {}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(DEFAULT_THEME_MODE)
  const [accent, setAccentState] = useState<AccentName>(DEFAULT_ACCENT)
  const [systemIsDark, setSystemIsDark] = useState<boolean>(false)
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false)

  // Load from local storage or URL params on mount
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

    queueMicrotask(() => {
      try {
        const urlParams = new URLSearchParams(window.location.search)
        const paramMode = urlParams.get('mode') as ThemeMode | null
        const paramAccent = urlParams.get('accent') as AccentName | null

        if (paramMode && ['system', 'light', 'dark'].includes(paramMode)) {
          setThemeModeState(paramMode)
        } else {
          const storedMode = localStorage.getItem(THEME_MODE_KEY) as ThemeMode | null
          if (storedMode && ['system', 'light', 'dark'].includes(storedMode)) {
            setThemeModeState(storedMode)
          }
        }

        if (paramAccent && ACCENT_PALETTES[paramAccent]) {
          setAccentState(paramAccent)
        } else {
          const storedAccent = localStorage.getItem(ACCENT_KEY) as AccentName | null
          if (storedAccent && ACCENT_PALETTES[storedAccent]) {
            setAccentState(storedAccent)
          }
        }
      } catch {
        // LocalStorage might be restricted
      }

      setSystemIsDark(mediaQuery.matches)
    })

    const handler = (e: MediaQueryListEvent) => {
      setSystemIsDark(e.matches)
    }

    mediaQuery.addEventListener('change', handler)
    return () => mediaQuery.removeEventListener('change', handler)
  }, [])

  const resolvedTheme: 'light' | 'dark' =
    themeMode === 'system' ? (systemIsDark ? 'dark' : 'light') : themeMode

  const currentPalette = ACCENT_PALETTES[accent] || ACCENT_PALETTES.Aqua
  const currentAccentColor =
    resolvedTheme === 'dark' ? currentPalette.dark : currentPalette.light
  const currentAccentForeground =
    resolvedTheme === 'dark'
      ? currentPalette.darkForeground
      : currentPalette.lightForeground

  // Apply to DOM and CSS variables
  useEffect(() => {
    if (!mounted) return

    const root = document.documentElement

    // Toggle dark class
    if (resolvedTheme === 'dark') {
      root.classList.add('dark')
      root.style.colorScheme = 'dark'
    } else {
      root.classList.remove('dark')
      root.style.colorScheme = 'light'
    }

    // Apply CSS variables
    const bg =
      resolvedTheme === 'dark'
        ? THEME_BACKGROUNDS.dark
        : THEME_BACKGROUNDS.light
    root.style.setProperty('--app-bg', bg)
    root.style.setProperty('--app-accent', currentAccentColor)
    root.style.setProperty('--app-accent-foreground', currentAccentForeground)
  }, [resolvedTheme, currentAccentColor, currentAccentForeground, mounted])

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode)
    try {
      localStorage.setItem(THEME_MODE_KEY, mode)
    } catch {}
  }

  const setAccent = (newAccent: AccentName) => {
    setAccentState(newAccent)
    try {
      localStorage.setItem(ACCENT_KEY, newAccent)
    } catch {}
  }

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        setThemeMode,
        accent,
        setAccent,
        resolvedTheme,
        currentAccentColor,
        currentAccentForeground,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export function useAppTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useAppTheme must be used within a ThemeProvider')
  }
  return context
}
