'use client'

import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import { useAppTheme } from '@/context/theme-context'
import {
  floatingActionsDisplayClass,
  useMobileNav,
} from '@/components/layout/mobile-nav-context'
import { TodoPopup } from './todo-popup'
import { cn } from '@/lib/utils'

export function TodoFab() {
  const [isOpen, setIsOpen] = useState(false)
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { moreOpen } = useMobileNav()
  const visibilityClass = floatingActionsDisplayClass(moreOpen)

  return (
    <>
      <button
        id="tour-todo-button"
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Add To-do"
        title="Add To-do"
        className={cn(
          // Placement: bottom-right, 56px height, above mobile bottom bar (bottom-20 = 80px > mobile bar ~60px)
          'fixed bottom-20 right-5 sm:right-6 lg:bottom-8 lg:right-8 z-40',
          'h-[56px] px-5 rounded-full',
          visibilityClass,
          'items-center justify-center gap-2 shrink-0',
          // Glass style with 1.2px border, backdrop blur, and soft glow shadow
          'backdrop-blur-xl',
          'border-[1.2px] border-white/50 dark:border-white/25',
          'shadow-[0_8px_24px_rgba(0,0,0,0.22)] hover:shadow-[0_12px_32px_rgba(0,0,0,0.32)]',
          'transition-all duration-200 transform-gpu hover:scale-105 active:scale-95 cursor-pointer',
          'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-slate-900'
        )}
        style={{
          backgroundColor: currentAccentColor,
          color: currentAccentForeground,
        }}
      >
        <Plus className="size-5 transition-transform duration-200 shrink-0" strokeWidth={2.5} />
        <span className="font-semibold text-sm tracking-tight whitespace-nowrap">
          Add To-do
        </span>
      </button>

      {/* Add To-Do Popup Form */}
      {isOpen && <TodoPopup isOpen={isOpen} onClose={() => setIsOpen(false)} />}
    </>
  )
}
