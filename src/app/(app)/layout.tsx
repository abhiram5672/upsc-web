'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { TodoFab } from '@/components/features/todos/todo-fab'
import { CoffeeButton } from '@/components/shared/coffee-button'
import { WelcomeTour } from '@/components/onboarding/welcome-tour'

export default function AppLayoutGroup({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)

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
    <WelcomeTour>
      {children}
      <CoffeeButton />
      <TodoFab />
    </WelcomeTour>
  )
}
