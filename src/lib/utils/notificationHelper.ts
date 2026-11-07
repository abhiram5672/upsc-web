import templatesData from '@/lib/constants/notificationTemplates.json'

export type NotificationType =
  | 'MORNING_REVISION'
  | 'INACTIVITY_6PM'
  | 'PENDING_8PM'
  | 'STUDY_BREAK_3HR'
  | 'GROUP_WAKEUP_POKE'
  | 'DAILY_FOCUS_COMPLETE'
  | 'REVISION_DUE_TOMORROW'
  | 'TEST_REMINDER_1DAY'
  | 'SYLLABUS_MILESTONE'
  | 'NCERT_PROGRESS'
  | 'TEST_RESULT_HIGH'
  | 'TEST_RESULT_LOW'
  | 'STREAK_MILESTONE'
  | 'WEEKLY_ANALYTICS_AUDIT'

export const ALL_NOTIFICATION_TYPES: NotificationType[] = [
  'MORNING_REVISION',
  'INACTIVITY_6PM',
  'PENDING_8PM',
  'STUDY_BREAK_3HR',
  'GROUP_WAKEUP_POKE',
  'DAILY_FOCUS_COMPLETE',
  'REVISION_DUE_TOMORROW',
  'TEST_REMINDER_1DAY',
  'SYLLABUS_MILESTONE',
  'NCERT_PROGRESS',
  'TEST_RESULT_HIGH',
  'TEST_RESULT_LOW',
  'STREAK_MILESTONE',
  'WEEKLY_ANALYTICS_AUDIT',
]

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
  subject_name?: string
  chapter_name?: string
  test_name?: string
  score?: string | number
  [key: string]: string | number | undefined
}

export interface NotificationPayload extends NotificationTemplate {
  type: NotificationType
}

/**
 * Randomly picks a template matching the given notification type
 * and replaces template variables.
 */
export function getNotificationPayload(
  type: NotificationType,
  variables: NotificationVariables = {},
  variantId?: string
): NotificationPayload {
  const templates = (templatesData.notification_templates as Record<string, NotificationTemplate[]>)[type]

  if (!templates || templates.length === 0) {
    throw new Error(`No notification templates found for type: "${type}"`)
  }

  // Select specified variant ID if provided, otherwise pick randomly
  const selected = variantId
    ? templates.find((t) => t.id === variantId) || templates[0]
    : templates[Math.floor(Math.random() * templates.length)]

  // Interpolation helper for {{key}} placeholders
  const interpolate = (text: string): string => {
    return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
      if (key === 'count') {
        return variables.count !== undefined ? String(variables.count) : '5'
      }
      if (key === 'task_name') {
        return variables.task_name !== undefined
          ? String(variables.task_name)
          : 'Indian Polity Revision'
      }
      if (key === 'sender_name') {
        return variables.sender_name !== undefined
          ? String(variables.sender_name)
          : 'Study Partner'
      }
      if (key === 'subject_name') {
        return variables.subject_name !== undefined
          ? String(variables.subject_name)
          : 'Modern Indian History'
      }
      if (key === 'chapter_name') {
        return variables.chapter_name !== undefined
          ? String(variables.chapter_name)
          : 'NCERT Class 11 Chapter 4'
      }
      if (key === 'test_name') {
        return variables.test_name !== undefined
          ? String(variables.test_name)
          : 'PTS Full Mock 01'
      }
      if (key === 'score') {
        return variables.score !== undefined ? String(variables.score) : '82%'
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
