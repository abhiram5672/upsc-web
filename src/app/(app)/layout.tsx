'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { createClient } from '@/lib/supabase/client'
import { TodoFab } from '@/components/features/todos/todo-fab'
import { CoffeeButton } from '@/components/shared/coffee-button'
import { MobileNavProvider } from '@/components/layout/mobile-nav-context'

const ContinuousTour = dynamic(
  () => import('@/components/tour/continuous-tour').then((m) => m.ContinuousTour),
  { ssr: false }
)

const InstallAppPopup = dynamic(
  () =>
    import('@/components/features/install/install-app-popup').then(
      (m) => m.InstallAppPopup
    ),
  { ssr: false }
)

export default function AppLayoutGroup({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.replace('/login')
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.replace('/login')
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [router])

  return (
    <MobileNavProvider>
      {children}
      <CoffeeButton />
      <TodoFab />
      <ContinuousTour />
      <InstallAppPopup />
    </MobileNavProvider>
  )
}
