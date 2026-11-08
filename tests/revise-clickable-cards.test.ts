import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

describe('Revise Page Clickable Summary Cards & Section Anchors', () => {
  const reviseViewSrc = fs
    .readFileSync(
      path.join(process.cwd(), 'src/components/features/revise/revise-view.tsx'),
      'utf8'
    )
    .replace(/\r\n/g, '\n')

  it('1. Overdue card links to #revise-overdue with prefetch={false} and accessible aria-label', () => {
    assert.ok(
      reviseViewSrc.includes('href="#revise-overdue"'),
      'Overdue card must link to #revise-overdue'
    )
    assert.ok(
      reviseViewSrc.includes('prefetch={false}'),
      'Links must have prefetch={false}'
    )
    assert.match(
      reviseViewSrc,
      /aria-label=\{`Overdue, \$\{overdueList\.length\} items\. Go to overdue section`\}/,
      'Overdue link must have accessible aria-label with count'
    )
  })

  it('2. Due Today card links to #revise-due-today with prefetch={false} and accessible aria-label', () => {
    assert.ok(
      reviseViewSrc.includes('href="#revise-due-today"'),
      'Due Today card must link to #revise-due-today'
    )
    assert.match(
      reviseViewSrc,
      /aria-label=\{`Due Today, \$\{dueTodayList\.length\} items\. Go to due today section`\}/,
      'Due Today link must have accessible aria-label with count'
    )
  })

  it('3. Next 7 Days card links to #revise-next-7-days with prefetch={false} and accessible aria-label', () => {
    assert.ok(
      reviseViewSrc.includes('href="#revise-next-7-days"'),
      'Next 7 Days card must link to #revise-next-7-days'
    )
    assert.match(
      reviseViewSrc,
      /aria-label=\{`Next 7 Days, \$\{upcomingList\.length\} items\. Go to next 7 days section`\}/,
      'Next 7 Days link must have accessible aria-label with count'
    )
  })

  it('4. Completed Topics card remains a plain non-clickable GlassCard without Link or ChevronRight', () => {
    // Completed Topics should not have an enclosing Link or ChevronRight
    const completedTopicsMatch = reviseViewSrc.match(
      /\{\/\* Mastered \*\/\}\n\s*<GlassCard[\s\S]*?Completed Topics[\s\S]*?<\/GlassCard>/
    )
    assert.ok(completedTopicsMatch, 'Completed Topics card must exist')
    const completedCard = completedTopicsMatch[0]
    assert.strictEqual(
      completedCard.includes('<Link'),
      false,
      'Completed Topics card must not be wrapped in a Link'
    )
    assert.strictEqual(
      completedCard.includes('ChevronRight'),
      false,
      'Completed Topics card must not have ChevronRight arrow'
    )
  })

  it('5. Each of the three clickable cards contains a ChevronRight arrow icon', () => {
    // Check that ChevronRight is rendered within the summary cards section
    const summaryCardsBlock = reviseViewSrc.match(
      /\{\/\* 1\. TOP 4 SUMMARY METRIC CARDS \*\/\}[\s\S]*?\{\/\* Mastered \*\/\}/
    )
    assert.ok(summaryCardsBlock, 'Summary cards block must exist')
    const matches = summaryCardsBlock[0].match(/<ChevronRight/g)
    assert.strictEqual(
      matches?.length,
      3,
      'Must contain exactly 3 ChevronRight icons in the 3 clickable cards'
    )
  })

  it('6. Clickable cards have hover lift (motion-safe), active scale, focus-visible ring, and accent color', () => {
    assert.ok(
      reviseViewSrc.includes('motion-safe:hover:-translate-y-0.5'),
      'Must use motion-safe hover lift'
    )
    assert.ok(
      reviseViewSrc.includes('active:scale-[0.98]'),
      'Must use active:scale-[0.98] pressed state'
    )
    assert.ok(
      reviseViewSrc.includes('focus-visible:ring-2'),
      'Must use focus-visible:ring-2 focus ring'
    )
    assert.ok(
      reviseViewSrc.includes('currentAccentColor'),
      'Must use currentAccentColor'
    )
  })

  it('7. Each section has a unique id and scroll-mt-24', () => {
    assert.ok(
      reviseViewSrc.includes('id="revise-overdue"') &&
        reviseViewSrc.includes('scroll-mt-24'),
      '#revise-overdue section with scroll-mt-24 must exist'
    )
    assert.ok(
      reviseViewSrc.includes('id="revise-due-today"') &&
        reviseViewSrc.includes('scroll-mt-24'),
      '#revise-due-today section with scroll-mt-24 must exist'
    )
    assert.ok(
      reviseViewSrc.includes('id="revise-next-7-days"') &&
        reviseViewSrc.includes('scroll-mt-24'),
      '#revise-next-7-days section with scroll-mt-24 must exist'
    )
  })

  it('8. No interactive button elements are nested inside any card Link', () => {
    const summaryCardsBlock = reviseViewSrc.match(
      /\{\/\* 1\. TOP 4 SUMMARY METRIC CARDS \*\/\}[\s\S]*?\{\/\* Error state \*\/\}/
    )
    assert.ok(summaryCardsBlock, 'Summary cards block must exist')
    assert.strictEqual(
      summaryCardsBlock[0].includes('<button'),
      false,
      'No button may be nested inside the summary cards block'
    )
  })
})
