import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

describe('Today Clickable Cards & Settings Navigation Audit', () => {
  const todayViewPath = path.join(
    process.cwd(),
    'src/components/features/today/today-view.tsx'
  )
  const settingsViewPath = path.join(
    process.cwd(),
    'src/components/features/settings/settings-view.tsx'
  )

  const todayContent = fs.readFileSync(todayViewPath, 'utf8')
  const settingsContent = fs.readFileSync(settingsViewPath, 'utf8')

  it('1. verifies CA and AW cards link to /focus with prefetch={false}', () => {
    // Target route /focus page exists
    const focusPagePath = path.join(process.cwd(), 'src/app/(app)/focus/page.tsx')
    assert.ok(fs.existsSync(focusPagePath), 'Focus page route (/focus) must exist')

    // Current Affairs
    assert.match(
      todayContent,
      /<Link[^>]*href="\/focus"[^>]*prefetch=\{false\}[^>]*aria-label=\{`\${activityLabels\.ca} focus session`\}/,
      'Current Affairs card must link to /focus with prefetch={false} and an accessible aria-label'
    )

    // Answer Writing
    assert.match(
      todayContent,
      /<Link[^>]*href="\/focus"[^>]*prefetch=\{false\}[^>]*aria-label=\{`\${activityLabels\.aw} focus session`\}/,
      'Answer Writing card must link to /focus with prefetch={false} and an accessible aria-label'
    )
  })

  it('2. verifies Revision card links to /revise with prefetch={false}', () => {
    // Target route /revise page exists
    const revisePagePath = path.join(process.cwd(), 'src/app/(app)/revise/page.tsx')
    assert.ok(fs.existsSync(revisePagePath), 'Revise page route (/revise) must exist')

    assert.match(
      todayContent,
      /<Link[^>]*href="\/revise"[^>]*prefetch=\{false\}[^>]*aria-label=\{`\${activityLabels\.rev} revisions`\}/,
      'Revision card must link to /revise with prefetch={false} and an accessible aria-label'
    )
  })

  it('3. verifies Classes today header links to /classes with prefetch={false}', () => {
    // Target route /classes page exists
    const classesPagePath = path.join(process.cwd(), 'src/app/(app)/classes/page.tsx')
    assert.ok(fs.existsSync(classesPagePath), 'Classes page route (/classes) must exist')

    assert.match(
      todayContent,
      /<Link[^>]*href="\/classes"[^>]*prefetch=\{false\}[^>]*aria-label="Classes today"/,
      'Classes today header must link to /classes with prefetch={false} and an accessible aria-label'
    )
  })

  it('4. verifies Classes status dropdown is NOT inside the header link', () => {
    // Extract the header link block for /classes
    const headerLinkMatch = todayContent.match(
      /<Link[^>]*href="\/classes"[^>]*>([\s\S]*?)<\/Link>/
    )
    assert.ok(headerLinkMatch, 'Classes header Link must exist and be properly closed')

    const headerLinkBody = headerLinkMatch[1]
    assert.ok(
      !headerLinkBody.includes('CustomSelect'),
      'Classes header Link must NOT contain CustomSelect'
    )
    assert.ok(
      !headerLinkBody.includes('<button'),
      'Classes header Link must NOT contain any button elements'
    )
    assert.ok(
      !headerLinkBody.includes('handleSetClassStatus'),
      'Classes header Link must NOT contain class status handlers'
    )

    // Ensure CustomSelect exists outside the link in the card
    assert.ok(
      todayContent.includes('<CustomSelect'),
      'Classes card must still contain CustomSelect for status changes'
    )
  })

  it('5. verifies "Set your time allocation" link exists in the top card itself with highlighting color and links to /settings#mandatory-time-rules with prefetch={false}', () => {
    // Target route /settings page exists
    const settingsPagePath = path.join(process.cwd(), 'src/app/(app)/settings/page.tsx')
    assert.ok(fs.existsSync(settingsPagePath), 'Settings page route (/settings) must exist')

    // Extract top card content (data-testid="today-top-card")
    const topCardMatch = todayContent.match(
      /<GlassCard[^>]*data-testid="today-top-card"[^>]*>([\s\S]*?)<\/GlassCard>/
    )
    assert.ok(topCardMatch, 'Top card (Today\'s Allocation) must exist')

    const topCardContent = topCardMatch[1]
    assert.match(
      topCardContent,
      /<Link[^>]*href="\/settings#mandatory-time-rules"[^>]*prefetch=\{false\}[^>]*style=\{\{\s*color:\s*currentAccentColor\s*\}\}[^>]*>[\s\S]*?Set your time allocation[\s\S]*?<\/Link>/,
      '"Set your time allocation" must be in the top card, have highlighting color currentAccentColor, and link to /settings#mandatory-time-rules with prefetch={false}'
    )
    assert.ok(
      topCardContent.includes('ArrowRight'),
      'Top card time allocation link must display an ArrowRight icon'
    )
  })

  it('6. verifies the Mandatory time rules card in Settings has id="mandatory-time-rules"', () => {
    assert.match(
      settingsContent,
      /<GlassCard[^>]*id="mandatory-time-rules"[^>]*>[\s\S]*?Mandatory time rules/,
      'Mandatory time rules card in settings-view.tsx must have id="mandatory-time-rules"'
    )
  })

  it('7. verifies visible arrow icons and interactive states on all clickable cards', () => {
    // Arrow icons: ChevronRight in CA, AW, Rev, Classes cards
    const caMatch = todayContent.match(
      /\{activityLabels\.ca\}[\s\S]*?<ChevronRight[\s\S]*?<\/Link>/
    )
    assert.ok(caMatch, 'CA card must contain a visible ChevronRight arrow')

    const awMatch = todayContent.match(
      /\{activityLabels\.aw\}[\s\S]*?<ChevronRight[\s\S]*?<\/Link>/
    )
    assert.ok(awMatch, 'AW card must contain a visible ChevronRight arrow')

    const revMatch = todayContent.match(
      /\{activityLabels\.rev\}[\s\S]*?<ChevronRight[\s\S]*?<\/Link>/
    )
    assert.ok(revMatch, 'Revision card must contain a visible ChevronRight arrow')

    const classesMatch = todayContent.match(
      /Classes Today[\s\S]*?<ChevronRight[\s\S]*?<\/Link>/
    )
    assert.ok(classesMatch, 'Classes header must contain a visible ChevronRight arrow')

    // Interactive states on cards:
    // Hover lift: motion-safe:hover:-translate-y-0.5
    // Pressed state: active:scale-[0.98]
    // Keyboard focus ring: focus-visible:ring-[var(--app-accent)]
    const cardLinks = [
      /<Link[^>]*href="\/focus"[^>]*aria-label=\{`\${activityLabels\.ca}[^>]*>/,
      /<Link[^>]*href="\/focus"[^>]*aria-label=\{`\${activityLabels\.aw}[^>]*>/,
      /<Link[^>]*href="\/revise"[^>]*aria-label=\{`\${activityLabels\.rev}[^>]*>/,
      /<Link[^>]*href="\/classes"[^>]*aria-label="Classes today"[^>]*>/,
    ]

    for (const pattern of cardLinks) {
      const match = todayContent.match(pattern)
      assert.ok(match, `Card link pattern ${pattern} must exist`)
      const tagStr = match[0]

      assert.ok(
        tagStr.includes('motion-safe:hover:-translate-y-0.5'),
        `Card link must include motion-safe:hover:-translate-y-0.5: ${tagStr}`
      )
      assert.ok(
        tagStr.includes('active:scale-[0.98]'),
        `Card link must include active:scale-[0.98]: ${tagStr}`
      )
      assert.ok(
        tagStr.includes('focus-visible:ring-2') &&
          tagStr.includes('focus-visible:ring-[var(--app-accent)]'),
        `Card link must include focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]: ${tagStr}`
      )
    }
  })

  it('8. verifies no interactive element is nested inside card links', () => {
    const linkMatches = [
      ...todayContent.matchAll(/<Link\b([^>]*)>([\s\S]*?)<\/Link>/g),
    ]

    for (const match of linkMatches) {
      const [, attrs, innerHtml] = match
      if (
        attrs.includes('href="/focus"') ||
        attrs.includes('href="/revise"') ||
        attrs.includes('href="/classes"') ||
        attrs.includes('href="/settings#mandatory-time-rules"')
      ) {
        assert.ok(
          !innerHtml.includes('<button'),
          `Link with attrs "${attrs}" must not contain <button>`
        )
        assert.ok(
          !innerHtml.includes('<a '),
          `Link with attrs "${attrs}" must not contain nested <a>`
        )
        assert.ok(
          !innerHtml.includes('<input'),
          `Link with attrs "${attrs}" must not contain <input>`
        )
        assert.ok(
          !innerHtml.includes('<select'),
          `Link with attrs "${attrs}" must not contain <select>`
        )
        assert.ok(
          !innerHtml.includes('CustomSelect'),
          `Link with attrs "${attrs}" must not contain CustomSelect`
        )
      }
    }
  })

  it('9. verifies light mode, dark mode, and mobile responsive classes', () => {
    // Checks that cards support light and dark theme borders and responsive grid
    assert.ok(
      todayContent.includes('grid-cols-1 sm:grid-cols-3'),
      'Allocation breakdown must be responsive (1 column on phone, 3 on sm+)'
    )
    assert.ok(
      todayContent.includes('dark:border-white/10') &&
        todayContent.includes('border-black/5'),
      'Card borders must support both light and dark mode'
    )
    assert.ok(
      todayContent.includes('dark:hover:border-white/25') &&
        todayContent.includes('hover:border-black/20'),
      'Card hover borders must support both light and dark mode'
    )
    assert.ok(
      todayContent.includes('dark:focus-visible:ring-offset-slate-900'),
      'Focus offset must support dark mode'
    )
  })
})
