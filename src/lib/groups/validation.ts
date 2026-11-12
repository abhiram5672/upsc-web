export const MAX_GROUP_NAME_LENGTH = 100

export interface ValidateGroupNameResult {
  valid: boolean
  error?: string
  trimmed: string
}

/**
 * Validates a group name: required, trimmed, and within max length.
 */
export function validateGroupName(name: string): ValidateGroupNameResult {
  const trimmed = (name || '').trim()
  if (!trimmed) {
    return {
      valid: false,
      error: 'Group name is required.',
      trimmed,
    }
  }

  if (trimmed.length > MAX_GROUP_NAME_LENGTH) {
    return {
      valid: false,
      error: `Group name must be at most ${MAX_GROUP_NAME_LENGTH} characters.`,
      trimmed,
    }
  }

  return {
    valid: true,
    trimmed,
  }
}

export interface GroupLike {
  id?: string | null
  name?: string | null
  role?: string | null
  admin_id?: string | null
  created_by?: string | null
  invite_code?: string | null
  member_count?: number | null
}

/**
 * Checks whether the current user is an admin of the group and allowed to edit it.
 */
export function canEditGroup(
  group: GroupLike | null | undefined,
  currentUserId?: string | null
): boolean {
  if (!group) return false
  if (group.role === 'admin') return true
  if (currentUserId && (group.admin_id === currentUserId || group.created_by === currentUserId)) {
    return true
  }
  return false
}
