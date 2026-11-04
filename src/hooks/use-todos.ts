'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listUserTodos,
  setTodoDone,
  deleteTodo,
  type TodoItem,
} from '@/lib/rpc/todos'
import { setTopicDoneRpc, setSubtopicDoneRpc } from '@/lib/rpc/syllabus-mutations'
import { createClient } from '@/lib/supabase/client'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { showError } from '@/components/shared/error-message'

export function useTodos() {
  const queryClient = useQueryClient()

  const query = useQuery<TodoItem[], Error>({
    queryKey: ['todos'],
    queryFn: async () => {
      return listUserTodos()
    },
  })

  // Toggle done mutation with optimistic update & triggering syllabus revision gap schedules
  const toggleDoneMutation = useMutation<
    unknown,
    Error,
    {
      id: string
      done: boolean
      topicId?: string | null
      subtopicId?: string | null
    },
    { previousTodos?: TodoItem[] }
  >({
    onMutate: async ({ id, done }) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] })
      const previousTodos = queryClient.getQueryData<TodoItem[]>(['todos'])

      const todayStr = getKolkataTodayString()

      queryClient.setQueryData<TodoItem[]>(['todos'], (old = []) =>
        old.map((item) =>
          item.id === id
            ? {
                ...item,
                done,
                done_on: done ? todayStr : null,
              }
            : item
        )
      )

      return { previousTodos }
    },
    mutationFn: async ({ id, done, topicId, subtopicId }) => {
      const supabase = createClient()

      // 1. Update the todo item in the todos table
      await setTodoDone(id, done, supabase)

      // 2. Trigger the revision gap schedule and syllabus completion
      // using the exact same RPCs as the syllabus page
      if (subtopicId) {
        const { error: sErr } = await setSubtopicDoneRpc(supabase, {
          p_subtopic_id: subtopicId,
          p_done: done,
        })
        if (sErr) throw sErr
      } else if (topicId) {
        const { error: tErr } = await setTopicDoneRpc(supabase, {
          p_topic_id: topicId,
          p_done: done,
        })
        if (tErr) throw tErr
      }
    },
    onError: (err, _vars, context) => {
      showError(err, 'Update to-do')
      if (context?.previousTodos) {
        queryClient.setQueryData(['todos'], context.previousTodos)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['syllabus'] })
      queryClient.invalidateQueries({ queryKey: ['revisions_data'] })
      queryClient.invalidateQueries({ queryKey: ['todos-topic-options'] })
    },
  })

  // Delete mutation with optimistic update
  const deleteMutation = useMutation<
    unknown,
    Error,
    { id: string },
    { previousTodos?: TodoItem[] }
  >({
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] })
      const previousTodos = queryClient.getQueryData<TodoItem[]>(['todos'])

      queryClient.setQueryData<TodoItem[]>(['todos'], (old = []) =>
        old.filter((item) => item.id !== id)
      )

      return { previousTodos }
    },
    mutationFn: async ({ id }) => {
      return deleteTodo(id)
    },
    onError: (err, _vars, context) => {
      showError(err, 'Delete to-do')
      if (context?.previousTodos) {
        queryClient.setQueryData(['todos'], context.previousTodos)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  return {
    ...query,
    todos: query.data || [],
    toggleDone: toggleDoneMutation.mutateAsync,
    isToggling: toggleDoneMutation.isPending,
    deleteTodo: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  }
}
