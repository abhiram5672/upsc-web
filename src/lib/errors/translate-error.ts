import { ZodError } from 'zod'

export interface TranslatedError {
  title: string
  message: string
  action?: string
}

/**
 * Translates unknown, database, network, auth, and validation errors into
 * plain-English, friendly messages with next steps.
 * Always logs the full original error with context for debugging.
 */
export function translateError(error: unknown, context?: string): TranslatedError {
  // Always log the full original error with context
  if (context) {
    console.error(`[Error in ${context}]`, error)
  } else {
    console.error('[Error]', error)
  }

  // 1. Network and server errors
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      title: 'No connection',
      message: 'Check your internet connection and try again.',
      action: 'Check your Wi-Fi or mobile data.',
    }
  }

  const rawMsg =
    typeof error === 'string'
      ? error
      : (error as { message?: string; error_description?: string; details?: string })?.message ||
        (error as { message?: string; error_description?: string; details?: string })?.error_description ||
        (error as { message?: string; error_description?: string; details?: string })?.details ||
        ''
  const lowerMsg = String(rawMsg).toLowerCase()
  const errorName = (error as { name?: string })?.name || ''
  const isTypeError = error instanceof TypeError || errorName === 'TypeError'

  if (
    (isTypeError && (lowerMsg.includes('fetch') || lowerMsg.includes('failed to fetch'))) ||
    lowerMsg.includes('failed to fetch') ||
    lowerMsg.includes('network request failed') ||
    lowerMsg.includes('networkerror') ||
    lowerMsg.includes('load failed')
  ) {
    return {
      title: 'No connection',
      message: 'Check your internet connection and try again.',
      action: 'Check your Wi-Fi or mobile data.',
    }
  }

  if (
    errorName === 'AbortError' ||
    lowerMsg.includes('timeout') ||
    lowerMsg.includes('timed out') ||
    lowerMsg.includes('aborterror')
  ) {
    return {
      title: 'Taking too long',
      message: "The server didn't respond. Try again in a moment.",
      action: 'Try again in a moment.',
    }
  }

  const status = (error as { status?: number; statusCode?: number })?.status ||
    (error as { status?: number; statusCode?: number })?.statusCode
  if (typeof status === 'number' && status >= 500) {
    return {
      title: 'Server problem',
      message: 'Something went wrong on our side. Try again shortly.',
      action: 'Try again shortly.',
    }
  }
  if (
    lowerMsg.includes('500') ||
    lowerMsg.includes('502') ||
    lowerMsg.includes('503') ||
    lowerMsg.includes('504') ||
    lowerMsg.includes('internal server error') ||
    lowerMsg.includes('bad gateway') ||
    lowerMsg.includes('service unavailable')
  ) {
    return {
      title: 'Server problem',
      message: 'Something went wrong on our side. Try again shortly.',
      action: 'Try again shortly.',
    }
  }

  // 2. Validation errors (Zod)
  if (
    error instanceof ZodError ||
    (error && typeof error === 'object' && 'issues' in error && Array.isArray((error as { issues: unknown[] }).issues))
  ) {
    const issues = (error as { issues: Array<{ path: Array<string | number>; message: string }> }).issues
    if (issues && issues.length > 0) {
      const issue = issues[0]
      const pathArray = Array.isArray(issue.path) ? issue.path : []
      const rawFieldName = pathArray.length > 0 ? String(pathArray[pathArray.length - 1]) : ''

      let fieldName = ''
      if (rawFieldName) {
        const words = rawFieldName
          .replace(/([A-Z])/g, ' $1')
          .replace(/_/g, ' ')
          .trim()
        fieldName = words.charAt(0).toUpperCase() + words.slice(1).toLowerCase()
      }

      const issueMessage = issue.message || 'Invalid value'
      let message = issueMessage
      if (fieldName && !issueMessage.toLowerCase().startsWith(fieldName.toLowerCase())) {
        message = `${fieldName}: ${issueMessage}`
      }

      return {
        title: 'Validation error',
        message,
        action: 'Please check your inputs and try again.',
      }
    }
  }

  // 3. Database errors (match on error.code or message)
  const rawCode = (error as { code?: string | number })?.code || ''
  const code = String(rawCode).trim()

  if (
    code === '23505' ||
    lowerMsg.includes('23505') ||
    lowerMsg.includes('unique constraint') ||
    lowerMsg.includes('duplicate key')
  ) {
    return {
      title: 'Already exists',
      message: 'This item already exists. Check the name and try again.',
      action: 'Check the name and try again.',
    }
  }

  if (
    code === '23514' ||
    lowerMsg.includes('23514') ||
    lowerMsg.includes('check constraint')
  ) {
    return {
      title: 'Value not allowed',
      message: 'One of the values is outside the allowed range. Check the fields.',
      action: 'Check the fields.',
    }
  }

  if (
    code === '23503' ||
    lowerMsg.includes('23503') ||
    lowerMsg.includes('foreign key')
  ) {
    return {
      title: 'Related item missing',
      message: 'This item refers to something that no longer exists. Refresh and try again.',
      action: 'Refresh and try again.',
    }
  }

  if (
    code === 'PGRST205' ||
    code === '42P01' ||
    lowerMsg.includes('pgrst205') ||
    lowerMsg.includes('42p01') ||
    lowerMsg.includes('could not find the table') ||
    (lowerMsg.includes('relation') && lowerMsg.includes('does not exist'))
  ) {
    return {
      title: 'Feature not set up yet',
      message: 'The Try Again tables are not set up yet. Ask the project owner to run migration 016.',
      action: 'Run supabase/migrations/016_pdf_quiz.sql in Supabase, then refresh this page.',
    }
  }

  if (
    code === '42501' ||
    lowerMsg.includes('42501') ||
    lowerMsg.includes('permission denied') ||
    lowerMsg.includes('row-level security')
  ) {
    return {
      title: 'Not allowed',
      message: "You don't have permission to access this data. Try signing in again.",
      action: 'Make sure you are signed in with the account that owns this item.',
    }
  }

  if (
    code === 'PGRST116' ||
    lowerMsg.includes('pgrst116') ||
    lowerMsg.includes('0 rows')
  ) {
    return {
      title: 'Not found',
      message: 'This item could not be found. It may have been deleted.',
      action: 'Refresh the list to view current items.',
    }
  }

  // 3b. Paused exam revisions
  if (
    lowerMsg.includes('this exam is over, so this revision is paused') ||
    lowerMsg.includes('this exam is over') ||
    lowerMsg.includes('cannot revise topic: test is marked as completed') ||
    lowerMsg.includes('test is marked as completed')
  ) {
    return {
      title: 'Revision paused',
      message: 'This exam is over, so this revision is paused.',
      action: 'This revision schedule is paused because the exam date has passed or the exam is completed.',
    }
  }

  // 4. Auth errors (match on error.message, case-insensitive)
  if (
    lowerMsg.includes('invalid login credentials') ||
    lowerMsg.includes('invalid credentials')
  ) {
    return {
      title: 'Sign-in failed',
      message: 'The email or password is incorrect.',
      action: 'Check your details or use Forgot password.',
    }
  }

  if (lowerMsg.includes('email not confirmed')) {
    return {
      title: 'Account not confirmed in database',
      message: 'This user was registered before email confirmation was turned off.',
      action: 'In Supabase: go to Authentication > Users > click "..." next to the user > "Confirm User".',
    }
  }

  if (
    lowerMsg.includes('user already registered') ||
    lowerMsg.includes('user already exists')
  ) {
    return {
      title: 'Account already exists',
      message: 'An account with this email already exists. Try signing in instead.',
      action: 'Try signing in instead.',
    }
  }

  if (
    lowerMsg.includes('password should be at least') ||
    lowerMsg.includes('password must be at least') ||
    (lowerMsg.includes('password') && lowerMsg.includes('at least 6'))
  ) {
    return {
      title: 'Password too short',
      message: 'Use at least 6 characters.',
      action: 'Use at least 6 characters.',
    }
  }

  const isResetContext =
    (context && context.toLowerCase().includes('reset')) ||
    lowerMsg.includes('recovery') ||
    lowerMsg.includes('reset')
  if (
    lowerMsg.includes('token has expired') ||
    (isResetContext && (lowerMsg.includes('token') || lowerMsg.includes('invalid') || lowerMsg.includes('expired')))
  ) {
    return {
      title: 'This link has expired',
      message: 'Request a new reset link.',
      action: 'Request a new reset link.',
    }
  }

  if (
    lowerMsg.includes('rate limit') ||
    lowerMsg.includes('only request this after') ||
    lowerMsg.includes('for security purposes') ||
    lowerMsg.includes('over_email_send_rate_limit')
  ) {
    const match = rawMsg.match(/after (\d+) seconds?/i)
    const seconds = match ? match[1] : null
    return {
      title: 'Rate limit reached',
      message: seconds
        ? `For security purposes, please wait ${seconds} seconds before trying again.`
        : 'Too many attempts. Please wait a moment before trying again.',
      action: seconds
        ? `Wait ${seconds}s and try again.`
        : 'Wait a moment and try again.',
    }
  }

  if (
    lowerMsg.includes('unable to validate email address') ||
    lowerMsg.includes('invalid email')
  ) {
    return {
      title: 'Invalid email',
      message: 'Enter a valid email address.',
      action: 'Enter a valid email address.',
    }
  }

  // 5. Fallback
  return {
    title: 'Something went wrong',
    message: "We couldn't complete that action.",
    action: 'Try again. If it keeps happening, note the time and tell the admin.',
  }
}
