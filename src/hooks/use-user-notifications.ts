'use client'

import { useMemo, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'

export interface AppNotification {
  id: string
  user_id: string
  sender_id?: string
  sender_name?: string
  type: string
  title: string
  body: string
  action_route?: string
  priority?: 'normal' | 'high' | 'urgent'
  is_read: boolean
  created_at: string
}

export function useUserNotifications() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  // 1. Fetch notifications fast via client Supabase PostgREST (bypassing slow Server Action roundtrip)
  const query = useQuery<AppNotification[]>({
    queryKey: ['user_notifications'],
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
    queryFn: async (): Promise<AppNotification[]> => {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.user) return []

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(40)

      if (error) {
        console.warn('Error fetching notifications:', error.message)
        return []
      }

      return (data as AppNotification[]) || []
    },
  })

  // 2. Optimistic Mark as Read
  const markOneMutation = useMutation<void, Error, string, { previous?: AppNotification[] }>({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id)
      if (error) throw error
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['user_notifications'] })
      const previous = queryClient.getQueryData<AppNotification[]>(['user_notifications']) || []
      queryClient.setQueryData<AppNotification[]>(
        ['user_notifications'],
        previous.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      )
      return { previous }
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['user_notifications'], context.previous)
      }
    },
  })

  // 3. Optimistic Mark All as Read
  const markAllMutation = useMutation<void, Error, void, { previous?: AppNotification[] }>({
    mutationFn: async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.user) return

      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', session.user.id)
        .eq('is_read', false)
      if (error) throw error
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['user_notifications'] })
      const previous = queryClient.getQueryData<AppNotification[]>(['user_notifications']) || []
      queryClient.setQueryData<AppNotification[]>(
        ['user_notifications'],
        previous.map((n) => ({ ...n, is_read: true }))
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['user_notifications'], context.previous)
      }
    },
  })

  // 4. React to realtime notifications
  useEffect(() => {
    const handleNewNotif = () => {
      queryClient.invalidateQueries({ queryKey: ['user_notifications'] })
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('upsc-new-notification', handleNewNotif)
      return () => {
        window.removeEventListener('upsc-new-notification', handleNewNotif)
      }
    }
  }, [queryClient])

  const notifications = query.data || []
  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.is_read).length
  }, [notifications])

  return {
    notifications,
    unreadCount,
    isLoading: query.isLoading && !query.data,
    isFetching: query.isFetching,
    refetch: query.refetch,
    markNotificationAsRead: markOneMutation.mutateAsync,
    markAllNotificationsAsRead: markAllMutation.mutateAsync,
    isMarkingAll: markAllMutation.isPending,
  }
}
