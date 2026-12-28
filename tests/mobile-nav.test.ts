import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { NAV_ITEMS, type NavItem } from '../src/components/layout/app-layout'
import {
  MOBILE_PRIMARY_NAV_IDS,
  splitMobileNavItems,
} from '../src/components/layout/mobile-bottom-nav'

describe('Mobile Bottom Navigation: splitMobileNavItems', () => {
  it('splits NAV_ITEMS into the 4 default primary items (Today, Focus, CA, Revise) and all remaining overflow items', () => {
    const { primary, overflow } = splitMobileNavItems(NAV_ITEMS)

    assert.strictEqual(primary.length, 4)
    assert.deepStrictEqual(
      primary.map((i) => i.id),
      [...MOBILE_PRIMARY_NAV_IDS]
    )
    assert.deepStrictEqual(
      primary.map((i) => i.label),
      ['Today', 'Focus', 'CA', 'Revise']
    )
    assert.ok(overflow.some((i) => i.id === 'quiz' && i.label === 'Try Again'))

    assert.strictEqual(overflow.length, NAV_ITEMS.length - 4)

    // No item appears in both primary and overflow
    const primaryIds = new Set(primary.map((i) => i.id))
    const overflowIds = new Set(overflow.map((i) => i.id))
    for (const id of primaryIds) {
      assert.strictEqual(overflowIds.has(id), false, `Item "${id}" appeared in both lists`)
    }

    // No item from NAV_ITEMS is missing
    const combinedIds = new Set([...primaryIds, ...overflowIds])
    assert.strictEqual(combinedIds.size, NAV_ITEMS.length)
    for (const item of NAV_ITEMS) {
      assert.strictEqual(
        combinedIds.has(item.id),
        true,
        `Item "${item.id}" missing after split`
      )
    }
  })

  it('automatically places any future item added to NAV_ITEMS into overflow', () => {
    const extended: NavItem[] = [
      ...NAV_ITEMS,
      {
        id: 'mock-future-page',
        label: 'Flashcards',
        href: '/flashcards',
        icon: NAV_ITEMS[0].icon,
      },
    ]

    const { primary, overflow } = splitMobileNavItems(extended)
    assert.strictEqual(primary.length, 4)
    assert.strictEqual(overflow.length, extended.length - 4)
    assert.ok(overflow.some((i) => i.id === 'mock-future-page' && i.label === 'Flashcards'))
    assert.ok(!primary.some((i) => i.id === 'mock-future-page'))
  })
})
