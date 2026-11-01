'use client'

import React from 'react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'

interface PlaceholderScreenProps {
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
}

export function PlaceholderScreen({
  title,
  description,
  icon: Icon,
}: PlaceholderScreenProps) {
  const { currentAccentColor } = useAppTheme()

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div
            className="size-10 rounded-2xl flex items-center justify-center shadow-md"
            style={{
              backgroundColor: `${currentAccentColor}20`,
              color: currentAccentColor,
            }}
          >
            <Icon className="size-6" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {title}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {description}
            </p>
          </div>
        </div>

        <GlassCard className="p-8 text-center py-16 space-y-3">
          <div
            className="size-16 rounded-3xl mx-auto flex items-center justify-center"
            style={{
              backgroundColor: `${currentAccentColor}18`,
              color: currentAccentColor,
            }}
          >
            <Icon className="size-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {title} Module
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            This module UI placeholder is ready for data connection in the next phase.
          </p>
        </GlassCard>
      </div>
    </AppLayout>
  )
}
