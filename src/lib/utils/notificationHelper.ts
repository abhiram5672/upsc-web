import templatesData from '@/lib/constants/notificationTemplates.json'

export type NotificationType =
  | 'MORNING_REVISION'
  | 'INACTIVITY_6PM'
  | 'PENDING_8PM'
  | 'STUDY_BREAK_3HR'
  | 'GROUP_WAKEUP_POKE'

export interface NotificationTemplate {
  id: string
  title: string
  body: string
  action_route: string
  priority: 'normal' | 'high' | 'urgent'
}

export interface NotificationVariables {
  count?: number | string
  task_name?: string
  sender_name?: string
  [key: string]: string | number | undefined
}

export interface NotificationPayload extends NotificationTemplate {
  type: NotificationType
}

/**
 * Randomly picks a template matching the given notification type
 * and replaces template variables: {{count}}, {{task_name}}, and {{sender_name}}.
 */
export function getNotificationPayload(
  type: NotificationType,
  variables: NotificationVariables = {}
): NotificationPayload {
  const templates = templatesData.notification_templates[type] as
    | NotificationTemplate[]
    | undefined

  if (!templates || templates.length === 0) {
    throw new Error(`No notification templates found for type: "${type}"`)
  }

  // Randomly select one template from the list
  const selected = templates[Math.floor(Math.random() * templates.length)]

  // Interpolation helper for {{key}} placeholders
  const interpolate = (text: string): string => {
    return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
      if (key === 'count') {
        return variables.count !== undefined ? String(variables.count) : '0'
      }
      if (key === 'task_name') {
        return variables.task_name !== undefined
          ? String(variables.task_name)
          : 'scheduled task'
      }
      if (key === 'sender_name') {
        return variables.sender_name !== undefined
          ? String(variables.sender_name)
          : 'A peer'
      }
      if (variables[key] !== undefined) {
        return String(variables[key])
      }
      return match
    })
  }

  return {
    id: selected.id,
    type,
    title: interpolate(selected.title),
    body: interpolate(selected.body),
    action_route: selected.action_route,
    priority: selected.priority,
  }
}
