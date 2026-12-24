'use client'

import React, { createContext, useContext, useState } from 'react'

export interface FloatingActionsVisibilityInput {
  moreOpen: boolean
  isMobile: boolean
}

/**
 * Pure helper determining whether floating action buttons ("Add To-do" and
 * "Buy me a coffee") should be visible and interactive.
 * On mobile, they are hidden while the More panel is open; on desktop they
 * remain visible regardless.
 */
export function shouldShowFloatingActions({
  moreOpen,
  isMobile,
}: FloatingActionsVisibilityInput): boolean {
  if (isMobile && moreOpen) {
    return false
  }
  return true
}

/**
 * Maps the current More-panel state into responsive Tailwind display classes
 * derived from `shouldShowFloatingActions`.
 */
export function floatingActionsDisplayClass(moreOpen: boolean): string {
  const showMobile = shouldShowFloatingActions({ moreOpen, isMobile: true })
  const showDesktop = shouldShowFloatingActions({ moreOpen, isMobile: false })

  if (!showMobile && showDesktop) {
    return 'hidden lg:flex'
  }
  if (!showMobile && !showDesktop) {
    return 'hidden'
  }
  return 'flex'
}

export interface MobileNavContextValue {
  moreOpen: boolean
  setMoreOpen: React.Dispatch<React.SetStateAction<boolean>>
}

const MobileNavContext = createContext<MobileNavContextValue>({
  moreOpen: false,
  setMoreOpen: () => {},
})

export function MobileNavProvider({ children }: { children: React.ReactNode }) {
  const [moreOpen, setMoreOpen] = useState(false)

  return (
    <MobileNavContext.Provider value={{ moreOpen, setMoreOpen }}>
      {children}
    </MobileNavContext.Provider>
  )
}

export function useMobileNav(): MobileNavContextValue {
  return useContext(MobileNavContext)
}
