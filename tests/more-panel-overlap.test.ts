import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  floatingActionsDisplayClass,
  shouldShowFloatingActions,
} from '../src/components/layout/mobile-nav-context'

describe('Mobile More Panel Overlap: floating action visibility', () => {
  it('hides floating action buttons on mobile when the More panel is open', () => {
    assert.strictEqual(
      shouldShowFloatingActions({ moreOpen: true, isMobile: true }),
      false
    )
    assert.strictEqual(floatingActionsDisplayClass(true), 'hidden lg:flex')
  })

  it('shows floating action buttons on mobile when the More panel is closed', () => {
    assert.strictEqual(
      shouldShowFloatingActions({ moreOpen: false, isMobile: true }),
      true
    )
    assert.strictEqual(floatingActionsDisplayClass(false), 'flex')
  })

  it('keeps floating action buttons visible on desktop regardless of moreOpen', () => {
    assert.strictEqual(
      shouldShowFloatingActions({ moreOpen: true, isMobile: false }),
      true
    )
    assert.strictEqual(
      shouldShowFloatingActions({ moreOpen: false, isMobile: false }),
      true
    )
  })
})
