import { translateError } from '../errors/translate-error'

export interface DeleteConfirmTarget {
  id: string
  title: string
  questionCount: number
}

export interface DeleteConfirmError {
  title?: string
  message: string
  action?: string
}

export interface DeleteConfirmState {
  target: DeleteConfirmTarget | null
  isDeleting: boolean
  error: DeleteConfirmError | null
}

export const INITIAL_DELETE_CONFIRM_STATE: DeleteConfirmState = {
  target: null,
  isDeleting: false,
  error: null,
}

/**
 * Opens the delete confirmation dialog for the given quiz set without deleting.
 */
export function openDeleteConfirm(
  _state: DeleteConfirmState,
  target: DeleteConfirmTarget
): DeleteConfirmState {
  return {
    target,
    isDeleting: false,
    error: null,
  }
}

/**
 * Closes the dialog cleanly when no delete request is in flight.
 */
export function cancelDeleteConfirm(state: DeleteConfirmState): DeleteConfirmState {
  if (state.isDeleting) return state
  return INITIAL_DELETE_CONFIRM_STATE
}

/**
 * Transitions the dialog into the in-flight deleting state.
 */
export function startDeleteConfirm(state: DeleteConfirmState): DeleteConfirmState {
  if (!state.target || state.isDeleting) return state
  return {
    ...state,
    isDeleting: true,
    error: null,
  }
}

/**
 * Keeps the dialog open and attaches a user-friendly translated error on failure.
 */
export function failDeleteConfirm(
  state: DeleteConfirmState,
  err: unknown
): DeleteConfirmState {
  if (!state.target) return INITIAL_DELETE_CONFIRM_STATE
  return {
    target: state.target,
    isDeleting: false,
    error: translateError(err, 'deleteQuiz'),
  }
}

/**
 * Executes the delete callback once for the open confirmation target,
 * returning the resulting dialog state without throwing.
 */
export async function executeDeleteConfirm(
  state: DeleteConfirmState,
  onDelete: (quizId: string, title: string) => Promise<void> | void
): Promise<DeleteConfirmState> {
  if (!state.target || state.isDeleting) return state
  const target = state.target
  try {
    await onDelete(target.id, target.title)
    return INITIAL_DELETE_CONFIRM_STATE
  } catch (err) {
    return failDeleteConfirm({ target, isDeleting: true, error: null }, err)
  }
}
