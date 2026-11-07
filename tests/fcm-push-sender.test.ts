import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert'
import admin from 'firebase-admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  sendWebPushToUser,
  isInvalidFcmTokenError,
} from '../src/lib/utils/sendWebPush'

describe('FCM Push Sender & Invalid Token Handling', () => {
  const originalEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON

  beforeEach(() => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    delete (admin as Record<string, unknown>).apps
    delete (admin as Record<string, unknown>).messaging
  })

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON = originalEnv
    } else {
      delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    }
    delete (admin as Record<string, unknown>).apps
    delete (admin as Record<string, unknown>).messaging
  })

  it('1. missing env var (no crash): skips sending gracefully when FIREBASE_SERVICE_ACCOUNT_JSON is missing', async () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON

    const mockSupabase = {
      from: (table: string) => {
        if (table === 'device_tokens') {
          return {
            select: () => ({
              eq: () =>
                Promise.resolve({
                  data: [{ token: 'device-token-123', user_id: 'user-abc' }],
                  error: null,
                }),
            }),
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient

    // Must not crash or throw, and returns { sent: 0, failed: 0 }
    const result = await sendWebPushToUser(
      'user-abc',
      { title: 'Morning Revision', body: 'You have 3 topics due.' },
      mockSupabase
    )

    assert.deepStrictEqual(result, { sent: 0, failed: 0 })
  })

  it('2. a token marked invalid is deleted only with matching user_id', async () => {
    // Setup mock admin app & messaging to throw invalid token error
    Object.defineProperty(admin, 'apps', {
      value: [{ name: 'mock-firebase-app' }],
      configurable: true,
      writable: true,
    })

    const registrationError = Object.assign(new Error('Token not registered'), {
      code: 'messaging/registration-token-not-registered',
    })

    Object.defineProperty(admin, 'messaging', {
      value: () => ({
        send: async () => {
          throw registrationError
        },
      }),
      configurable: true,
      writable: true,
    })

    let deleteCalled = false
    const deleteFilters: Record<string, string> = {}

    const mockSupabase = {
      from: (table: string) => {
        if (table === 'device_tokens') {
          return {
            select: () => ({
              eq: () =>
                Promise.resolve({
                  data: [{ token: 'invalid-token-xyz', user_id: 'user-target-456' }],
                  error: null,
                }),
            }),
            delete: () => {
              deleteCalled = true
              const filterBuilder = {
                eq: (column: string, value: string) => {
                  deleteFilters[column] = value
                  return filterBuilder
                },
              }
              return filterBuilder
            },
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient

    const result = await sendWebPushToUser(
      'user-target-456',
      { title: 'Test Alert', body: 'Time to study' },
      mockSupabase
    )

    // Send failed due to invalid token
    assert.strictEqual(result.sent, 0)
    assert.strictEqual(result.failed, 1)

    // Verification: token was deleted ONLY with matching user_id
    assert.strictEqual(deleteCalled, true)
    assert.strictEqual(deleteFilters['token'], 'invalid-token-xyz')
    assert.strictEqual(deleteFilters['user_id'], 'user-target-456')
  })

  it('3. also prunes token when error code is messaging/invalid-registration-token', async () => {
    Object.defineProperty(admin, 'apps', {
      value: [{ name: 'mock-firebase-app' }],
      configurable: true,
      writable: true,
    })

    const invalidTokenError = Object.assign(new Error('Invalid token structure'), {
      code: 'messaging/invalid-registration-token',
    })

    Object.defineProperty(admin, 'messaging', {
      value: () => ({
        send: async () => {
          throw invalidTokenError
        },
      }),
      configurable: true,
      writable: true,
    })

    let deleteCalled = false
    const deleteFilters: Record<string, string> = {}

    const mockSupabase = {
      from: (table: string) => {
        if (table === 'device_tokens') {
          return {
            select: () => ({
              eq: () =>
                Promise.resolve({
                  data: [{ token: 'malformed-token-789', user_id: 'user-id-789' }],
                  error: null,
                }),
            }),
            delete: () => {
              deleteCalled = true
              const filterBuilder = {
                eq: (column: string, value: string) => {
                  deleteFilters[column] = value
                  return filterBuilder
                },
              }
              return filterBuilder
            },
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient

    const result = await sendWebPushToUser(
      'user-id-789',
      { title: 'Study Break', body: 'Take 5 minutes' },
      mockSupabase
    )

    assert.strictEqual(result.sent, 0)
    assert.strictEqual(result.failed, 1)
    assert.strictEqual(deleteCalled, true)
    assert.strictEqual(deleteFilters['token'], 'malformed-token-789')
    assert.strictEqual(deleteFilters['user_id'], 'user-id-789')
  })

  it('4. no delete when the send succeeds', async () => {
    Object.defineProperty(admin, 'apps', {
      value: [{ name: 'mock-firebase-app' }],
      configurable: true,
      writable: true,
    })

    Object.defineProperty(admin, 'messaging', {
      value: () => ({
        send: async () => 'projects/my-app/messages/msg-12345',
      }),
      configurable: true,
      writable: true,
    })

    let deleteCalled = false

    const mockSupabase = {
      from: (table: string) => {
        if (table === 'device_tokens') {
          return {
            select: () => ({
              eq: () =>
                Promise.resolve({
                  data: [{ token: 'valid-active-token', user_id: 'user-active-999' }],
                  error: null,
                }),
            }),
            delete: () => {
              deleteCalled = true
              return {
                eq: () => ({ eq: () => Promise.resolve() }),
              }
            },
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient

    const result = await sendWebPushToUser(
      'user-active-999',
      { title: 'Good Morning', body: 'Ready for revisions!' },
      mockSupabase
    )

    // Verification: succeeded, no row deletion
    assert.strictEqual(result.sent, 1)
    assert.strictEqual(result.failed, 0)
    assert.strictEqual(deleteCalled, false)
  })

  it('5. no delete when send fails with a non-invalid error (e.g. server unavailable)', async () => {
    Object.defineProperty(admin, 'apps', {
      value: [{ name: 'mock-firebase-app' }],
      configurable: true,
      writable: true,
    })

    const networkError = Object.assign(new Error('Firebase service temporarily unavailable'), {
      code: 'messaging/server-unavailable',
    })

    Object.defineProperty(admin, 'messaging', {
      value: () => ({
        send: async () => {
          throw networkError
        },
      }),
      configurable: true,
      writable: true,
    })

    let deleteCalled = false

    const mockSupabase = {
      from: (table: string) => {
        if (table === 'device_tokens') {
          return {
            select: () => ({
              eq: () =>
                Promise.resolve({
                  data: [{ token: 'token-with-network-error', user_id: 'user-net-111' }],
                  error: null,
                }),
            }),
            delete: () => {
              deleteCalled = true
              return {
                eq: () => ({ eq: () => Promise.resolve() }),
              }
            },
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    } as unknown as SupabaseClient

    const result = await sendWebPushToUser(
      'user-net-111',
      { title: 'Reminder', body: 'Check your syllabus' },
      mockSupabase
    )

    assert.strictEqual(result.sent, 0)
    assert.strictEqual(result.failed, 1)
    // Non-invalid errors must NOT delete the token
    assert.strictEqual(deleteCalled, false)
  })

  it('6. isInvalidFcmTokenError correctly identifies invalid registration errors', () => {
    assert.strictEqual(
      isInvalidFcmTokenError({ code: 'messaging/registration-token-not-registered' }),
      true
    )
    assert.strictEqual(
      isInvalidFcmTokenError({ code: 'messaging/invalid-registration-token' }),
      true
    )
    assert.strictEqual(
      isInvalidFcmTokenError({
        errorInfo: { code: 'messaging/registration-token-not-registered' },
      }),
      true
    )
    assert.strictEqual(
      isInvalidFcmTokenError(new Error('Token is invalid-registration-token')),
      true
    )
    assert.strictEqual(
      isInvalidFcmTokenError({ code: 'messaging/internal-error' }),
      false
    )
    assert.strictEqual(
      isInvalidFcmTokenError(null),
      false
    )
    assert.strictEqual(
      isInvalidFcmTokenError(undefined),
      false
    )
  })
})
