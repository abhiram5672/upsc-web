import { describe, it } from 'node:test'
import assert from 'node:assert'
import {
  getNotificationPayload,
  type NotificationType,
} from './notificationHelper'

describe('Notification Helper & Templates', () => {
  it('1. correctly interpolates MORNING_REVISION template with count', () => {
    const payload = getNotificationPayload('MORNING_REVISION', { count: 5 }, 'morn_01')
    assert.strictEqual(payload.type, 'MORNING_REVISION')
    assert(payload.title.length > 0)
    assert(payload.body.includes('5 revisions'))
    assert.strictEqual(payload.priority, 'normal')
  })

  it('2. correctly interpolates INACTIVITY_6PM template', () => {
    const payload = getNotificationPayload('INACTIVITY_6PM', {}, 'inact_01')
    assert.strictEqual(payload.type, 'INACTIVITY_6PM')
    assert.strictEqual(payload.priority, 'high')
    assert(payload.body.includes('6 PM'))
  })

  it('3. correctly interpolates PENDING_8PM template with task_name', () => {
    const payload = getNotificationPayload(
      'PENDING_8PM',
      { task_name: 'Polity Revision 02' },
      'pend_01'
    )
    assert.strictEqual(payload.type, 'PENDING_8PM')
    assert.strictEqual(payload.priority, 'urgent')
    assert(payload.body.includes('Polity Revision 02'))
  })

  it('4. correctly interpolates STUDY_BREAK_3HR template', () => {
    const payload = getNotificationPayload('STUDY_BREAK_3HR', {}, 'brk_02')
    assert.strictEqual(payload.type, 'STUDY_BREAK_3HR')
    assert(payload.body.includes('15-minute') || payload.body.includes('3 hours'))
  })

  it('5. correctly interpolates GROUP_WAKEUP_POKE template with sender_name', () => {
    const payload = getNotificationPayload(
      'GROUP_WAKEUP_POKE',
      { sender_name: 'Anjali' },
      'poke_01'
    )
    assert.strictEqual(payload.type, 'GROUP_WAKEUP_POKE')
    assert.strictEqual(payload.priority, 'urgent')
    assert(payload.title.includes('Anjali') || payload.body.includes('Anjali'))
  })

  it('6. throws error for invalid notification type', () => {
    assert.throws(() => {
      getNotificationPayload('INVALID_TYPE' as NotificationType)
    }, /No notification templates found/)
  })
})
