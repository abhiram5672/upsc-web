import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  canEditGroup,
  validateGroupName,
  MAX_GROUP_NAME_LENGTH,
} from '../src/lib/groups/validation'
import {
  recalculateDuration,
  calculateEndTimeFromDuration,
  isEndAfterStart,
  checkSessionOverlap,
  validateTimeLogSession,
  dateToTimeString,
  updateDateWithTimeString,
} from '../src/lib/focus/time-log-edit'

describe('Feature 1: Edit Group Name & Permissions', () => {
  it('allows group admin to see edit control when role is admin', () => {
    const group = { id: 'g1', role: 'admin' as const }
    assert.equal(canEditGroup(group, 'user-123'), true)
  })

  it('allows group creator/admin when admin_id or created_by matches current user', () => {
    const groupWithAdminId = { id: 'g1', admin_id: 'user-admin' }
    assert.equal(canEditGroup(groupWithAdminId, 'user-admin'), true)

    const groupWithCreatedBy = { id: 'g2', created_by: 'user-creator' }
    assert.equal(canEditGroup(groupWithCreatedBy, 'user-creator'), true)
  })

  it('prevents non-admin member from seeing group edit control', () => {
    const memberGroup = {
      id: 'g1',
      role: 'member' as const,
      admin_id: 'other-user',
      created_by: 'other-user',
    }
    assert.equal(canEditGroup(memberGroup, 'user-regular'), false)
  })

  it('prevents unauthorized access when user or group is missing', () => {
    assert.equal(canEditGroup(null, 'user-123'), false)
    assert.equal(canEditGroup(undefined, 'user-123'), false)
    assert.equal(canEditGroup({ id: 'g1' }, null), false)
    assert.equal(canEditGroup({ id: 'g1' }, undefined), false)
  })

  it('validates group name: requires non-empty trimmed name', () => {
    const emptyResult = validateGroupName('')
    assert.equal(emptyResult.valid, false)
    assert.equal(emptyResult.error, 'Group name is required.')

    const whitespaceResult = validateGroupName('   ')
    assert.equal(whitespaceResult.valid, false)
    assert.equal(whitespaceResult.error, 'Group name is required.')

    const validResult = validateGroupName('  UPSC Mains Prep 2026  ')
    assert.equal(validResult.valid, true)
    assert.equal(validResult.trimmed, 'UPSC Mains Prep 2026')
  })

  it('validates group name: enforces maximum character length (100 chars)', () => {
    assert.equal(MAX_GROUP_NAME_LENGTH, 100)

    const exactLimitName = 'A'.repeat(100)
    assert.equal(validateGroupName(exactLimitName).valid, true)

    const overLimitName = 'B'.repeat(101)
    const overResult = validateGroupName(overLimitName)
    assert.equal(overResult.valid, false)
    assert.equal(overResult.error, 'Group name must be at most 100 characters.')
  })
})

describe('Feature 2: Edit Logged Time & Overlap Validation', () => {
  const baseDay = '2026-11-12'

  it('duration is recalculated from start and end times', () => {
    const start = `${baseDay}T09:00:00.000Z`
    const end = `${baseDay}T09:45:00.000Z`

    const { durationMinutes, durationSeconds } = recalculateDuration(start, end)
    assert.equal(durationMinutes, 45)
    assert.equal(durationSeconds, 2700)

    const partialStart = `${baseDay}T10:00:00.000Z`
    const partialEnd = `${baseDay}T11:30:00.000Z`
    const dur = recalculateDuration(new Date(partialStart), new Date(partialEnd))
    assert.equal(dur.durationMinutes, 90)
    assert.equal(dur.durationSeconds, 5400)
  })

  it('calculates end time from duration in minutes', () => {
    const start = new Date(`${baseDay}T09:00:00.000Z`)
    const resultEnd = calculateEndTimeFromDuration(start, 75) // 1h 15m
    assert.equal(resultEnd.toISOString(), `${baseDay}T10:15:00.000Z`)
  })

  it('rejects end time before start time', () => {
    const start = `${baseDay}T10:00:00.000Z`
    const endBefore = `${baseDay}T09:30:00.000Z`

    assert.equal(isEndAfterStart(start, endBefore), false)

    const result = validateTimeLogSession({
      startTime: start,
      endTime: endBefore,
      otherSessions: [],
    })
    assert.equal(result.valid, false)
    assert.equal(result.error, 'End time must be after start time.')
  })

  it('rejects end time equal to start time', () => {
    const sameTime = `${baseDay}T10:00:00.000Z`

    assert.equal(isEndAfterStart(sameTime, sameTime), false)

    const result = validateTimeLogSession({
      startTime: sameTime,
      endTime: sameTime,
      otherSessions: [],
    })
    assert.equal(result.valid, false)
    assert.equal(result.error, 'End time must be after start time.')
  })

  it('rejects session that overlaps another saved session on the same day', () => {
    const existingSessions = [
      {
        id: 's1',
        start_time: `${baseDay}T10:00:00.000Z`,
        end_time: `${baseDay}T11:00:00.000Z`,
      },
      {
        id: 's2',
        start_time: `${baseDay}T14:00:00.000Z`,
        end_time: `${baseDay}T15:30:00.000Z`,
      },
    ]

    // 1. Completely inside existing session [10:15 - 10:45]
    assert.equal(
      checkSessionOverlap(
        { id: 's-new', startTime: `${baseDay}T10:15:00.000Z`, endTime: `${baseDay}T10:45:00.000Z` },
        existingSessions
      ),
      true
    )
    const inside = validateTimeLogSession({
      id: 's-new',
      startTime: `${baseDay}T10:15:00.000Z`,
      endTime: `${baseDay}T10:45:00.000Z`,
      otherSessions: existingSessions,
    })
    assert.equal(inside.valid, false)
    assert.equal(inside.error, 'Session overlaps with another saved session on this day.')

    // 2. Overlapping left boundary [09:30 - 10:30]
    const leftOverlap = validateTimeLogSession({
      id: 's-new',
      startTime: `${baseDay}T09:30:00.000Z`,
      endTime: `${baseDay}T10:30:00.000Z`,
      otherSessions: existingSessions,
    })
    assert.equal(leftOverlap.valid, false)
    assert.equal(leftOverlap.error, 'Session overlaps with another saved session on this day.')

    // 3. Overlapping right boundary [10:45 - 11:30]
    const rightOverlap = validateTimeLogSession({
      id: 's-new',
      startTime: `${baseDay}T10:45:00.000Z`,
      endTime: `${baseDay}T11:30:00.000Z`,
      otherSessions: existingSessions,
    })
    assert.equal(rightOverlap.valid, false)
    assert.equal(rightOverlap.error, 'Session overlaps with another saved session on this day.')

    // 4. Engulfing existing session [09:30 - 11:30]
    const engulf = validateTimeLogSession({
      id: 's-new',
      startTime: `${baseDay}T09:30:00.000Z`,
      endTime: `${baseDay}T11:30:00.000Z`,
      otherSessions: existingSessions,
    })
    assert.equal(engulf.valid, false)
    assert.equal(engulf.error, 'Session overlaps with another saved session on this day.')
  })

  it('allows editing session without false-positive self-overlap', () => {
    const existingSessions = [
      {
        id: 's1',
        start_time: `${baseDay}T10:00:00.000Z`,
        end_time: `${baseDay}T11:00:00.000Z`,
      },
    ]

    // Editing 's1' to [10:00 - 11:15] matches its own id and must not conflict
    const selfEdit = validateTimeLogSession({
      id: 's1',
      startTime: `${baseDay}T10:00:00.000Z`,
      endTime: `${baseDay}T11:15:00.000Z`,
      otherSessions: existingSessions,
    })
    assert.equal(selfEdit.valid, true)
    assert.equal(selfEdit.error, undefined)
  })

  it('allows non-overlapping adjacent or separated sessions', () => {
    const existingSessions = [
      {
        id: 's1',
        start_time: `${baseDay}T10:00:00.000Z`,
        end_time: `${baseDay}T11:00:00.000Z`,
      },
    ]

    // Adjacent immediately before: [09:00 - 10:00]
    const adjacentBefore = validateTimeLogSession({
      id: 's2',
      startTime: `${baseDay}T09:00:00.000Z`,
      endTime: `${baseDay}T10:00:00.000Z`,
      otherSessions: existingSessions,
    })
    assert.equal(adjacentBefore.valid, true)

    // Adjacent immediately after: [11:00 - 12:00]
    const adjacentAfter = validateTimeLogSession({
      id: 's3',
      startTime: `${baseDay}T11:00:00.000Z`,
      endTime: `${baseDay}T12:00:00.000Z`,
      otherSessions: existingSessions,
    })
    assert.equal(adjacentAfter.valid, true)

    // Separated by gap: [12:00 - 13:00]
    const separated = validateTimeLogSession({
      id: 's4',
      startTime: `${baseDay}T12:00:00.000Z`,
      endTime: `${baseDay}T13:00:00.000Z`,
      otherSessions: existingSessions,
    })
    assert.equal(separated.valid, true)
  })

  it('converts time strings and preserves dates', () => {
    const base = new Date('2026-11-12T00:00:00.000Z')
    const updated = updateDateWithTimeString(base, '14:35')
    assert.equal(dateToTimeString(updated), '14:35')
  })
})
