import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import {
  parseAppSettings,
  DEFAULT_STUDY_SECTIONS,
  MIN_STUDY_SECTIONS,
  MAX_STUDY_SECTIONS,
  getStudySections,
  getActivityLabels,
  type StudySection,
} from '../src/lib/settings'
import { allocationFor, Allocation } from '../src/lib/allocation'

describe('Study Sections Feature Suite: 3 Default, 10 Maximum & Allocation Logic', () => {
  it('1. verifies default study sections are exactly 3 (CA, AW, Rev)', () => {
    assert.strictEqual(DEFAULT_STUDY_SECTIONS.length, 3)
    assert.deepStrictEqual(DEFAULT_STUDY_SECTIONS.map((s) => s.id), ['ca', 'aw', 'rev'])
    assert.strictEqual(MIN_STUDY_SECTIONS, 3)
    assert.strictEqual(MAX_STUDY_SECTIONS, 10)
  })

  it('2. parses null or empty settings into 3 default sections', () => {
    const s1 = parseAppSettings(null)
    assert.strictEqual(s1.sections?.length, 3)
    assert.deepStrictEqual(s1.sections?.map((s) => s.id), ['ca', 'aw', 'rev'])

    const s2 = parseAppSettings({})
    assert.strictEqual(s2.sections?.length, 3)
    assert.deepStrictEqual(s2.sections?.map((s) => s.id), ['ca', 'aw', 'rev'])
  })

  it('3. enforces maximum limit of 10 sections when parsing user settings', () => {
    const elevenSections: StudySection[] = Array.from({ length: 12 }, (_, i) => ({
      id: `sec_${i + 1}`,
      name: `Study Section ${i + 1}`,
    }))

    const parsed = parseAppSettings({
      sections: elevenSections,
      mandatory_rules: [
        {
          from_hours: 0,
          ca: 2,
          aw: 1,
          rev: 0.5,
          allocations: elevenSections.reduce((acc, s) => ({ ...acc, [s.id]: 0.5 }), {}),
        },
      ],
    })

    assert.strictEqual(parsed.sections?.length, 10, 'Must cap sections at maximum 10')
    assert.strictEqual(parsed.sections?.[9].id, 'sec_10')
  })

  it('4. saves and loads a per-user list of 5 sections with tier hours', () => {
    const customSections: StudySection[] = [
      { id: 'ca', name: 'Current Affairs Digest' },
      { id: 'aw', name: 'GS Mains Answer Writing' },
      { id: 'rev', name: 'Spaced Topic Revision' },
      { id: 'sec_optional', name: 'Sociology Optional' },
      { id: 'sec_csat', name: 'CSAT Math & Logic' },
    ]

    const dbPayload = {
      mandatory_rules: [
        {
          from_hours: 0,
          ca: 2.0,
          aw: 1.5,
          rev: 0.5,
          sec_optional: 2.0,
          sec_csat: 1.0,
          sections: customSections,
          allocations: {
            ca: 2.0,
            aw: 1.5,
            rev: 0.5,
            sec_optional: 2.0,
            sec_csat: 1.0,
          },
        },
        {
          from_hours: 4,
          ca: 1.5,
          aw: 1.0,
          rev: 0.5,
          sec_optional: 1.5,
          sec_csat: 0.5,
          allocations: {
            ca: 1.5,
            aw: 1.0,
            rev: 0.5,
            sec_optional: 1.5,
            sec_csat: 0.5,
          },
        },
      ],
    }

    const loaded = parseAppSettings(dbPayload)
    assert.strictEqual(loaded.sections?.length, 5)
    assert.strictEqual(loaded.sections?.[3].name, 'Sociology Optional')
    assert.strictEqual(loaded.sections?.[4].name, 'CSAT Math & Logic')

    // Allocation calculation for 0 class hours tier
    const allocTier0 = allocationFor(0, loaded)
    assert.strictEqual(allocTier0.ca, 2.0)
    assert.strictEqual(allocTier0.aw, 1.5)
    assert.strictEqual(allocTier0.rev, 0.5)
    assert.strictEqual(allocTier0.get('sec_optional'), 2.0)
    assert.strictEqual(allocTier0.get('sec_csat'), 1.0)
    assert.strictEqual(allocTier0.total, 7.0, 'Total study target should be sum of all 5 sections')

    // Allocation calculation for 5 class hours tier (matches tier from_hours: 4)
    const allocTier4 = allocationFor(5, loaded)
    assert.strictEqual(allocTier4.ca, 1.5)
    assert.strictEqual(allocTier4.aw, 1.0)
    assert.strictEqual(allocTier4.rev, 0.5)
    assert.strictEqual(allocTier4.get('sec_optional'), 1.5)
    assert.strictEqual(allocTier4.get('sec_csat'), 0.5)
    assert.strictEqual(allocTier4.total, 5.0)
  })

  it('5. backwards compatibility: existing users without custom sections keep exact 3 sections and same times', () => {
    const oldUserDb = {
      mandatory_rules: [
        { from_hours: 0, ca: 3.0, aw: 2.0, rev: 1.0 },
        { from_hours: 6, ca: 1.5, aw: 1.0, rev: 0.5 },
      ],
      mandatory_rule_labels: {
        ca: 'Newspaper Analysis',
        aw: 'Daily Mains Practice',
        rev: 'Daily Revisions',
      },
    }

    const settings = parseAppSettings(oldUserDb)
    assert.strictEqual(settings.sections?.length, 3)
    assert.strictEqual(settings.sections?.[0].name, 'Newspaper Analysis')
    assert.strictEqual(settings.sections?.[1].name, 'Daily Mains Practice')
    assert.strictEqual(settings.sections?.[2].name, 'Daily Revisions')

    const alloc0 = allocationFor(0, settings)
    assert.strictEqual(alloc0.ca, 3.0)
    assert.strictEqual(alloc0.aw, 2.0)
    assert.strictEqual(alloc0.rev, 1.0)
    assert.strictEqual(alloc0.total, 6.0)

    const alloc6 = allocationFor(6, settings)
    assert.strictEqual(alloc6.ca, 1.5)
    assert.strictEqual(alloc6.aw, 1.0)
    assert.strictEqual(alloc6.rev, 0.5)
    assert.strictEqual(alloc6.total, 3.0)
  })

  it('6. Allocation class calculates total across any number of sections', () => {
    const tenSectionsMap: Record<string, number> = {
      ca: 1.0,
      aw: 1.0,
      rev: 0.5,
      sec_4: 0.5,
      sec_5: 0.5,
      sec_6: 0.5,
      sec_7: 0.5,
      sec_8: 0.5,
      sec_9: 0.5,
      sec_10: 0.5,
    }
    const alloc = new Allocation(1.0, 1.0, 0.5, tenSectionsMap)
    assert.strictEqual(alloc.ca, 1.0)
    assert.strictEqual(alloc.aw, 1.0)
    assert.strictEqual(alloc.rev, 0.5)
    assert.strictEqual(alloc.get('sec_10'), 0.5)
    assert.strictEqual(alloc.total, 6.0)
  })

  it('7. verifies getStudySections helper returns fallback when no sections set', () => {
    assert.strictEqual(getStudySections(null).length, 3)
    assert.strictEqual(getStudySections(undefined).length, 3)
    assert.strictEqual(getStudySections({}).length, 3)
  })

  it('8. verifies getActivityLabels includes dynamic sections as well as ca, aw, rev', () => {
    const labels = getActivityLabels({
      sections: [
        { id: 'ca', name: 'CA Custom' },
        { id: 'aw', name: 'AW Custom' },
        { id: 'rev', name: 'Rev Custom' },
        { id: 'sec_extra', name: 'Extra Section' },
      ],
    })
    assert.strictEqual(labels.ca, 'CA Custom')
    assert.strictEqual(labels.aw, 'AW Custom')
    assert.strictEqual(labels.rev, 'Rev Custom')
    assert.strictEqual((labels as Record<string, string>)['sec_extra'], 'Extra Section')
  })
})

describe('Settings View UI Audit: Add Section, 10 Limit & 390px Mobile Stack', () => {
  const settingsSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/features/settings/settings-view.tsx'),
    'utf8'
  )

  it('1. verifies "Add section" button is conditionally hidden at MAX_STUDY_SECTIONS (10)', () => {
    assert.ok(
      settingsSource.includes('sections.length < MAX_STUDY_SECTIONS') ||
      settingsSource.includes('sections.length < 10'),
      'Add section button must be hidden when sections.length reaches 10'
    )
    assert.ok(
      settingsSource.includes('+ Add section'),
      'Must contain "+ Add section" button label'
    )
  })

  it('2. verifies sections can be removed with handleRemoveSection', () => {
    assert.ok(
      settingsSource.includes('handleRemoveSection'),
      'Must define handleRemoveSection handler'
    )
    assert.ok(
      settingsSource.includes('handleRemoveSection(section.id)'),
      'Must bind handleRemoveSection to section remove button'
    )
  })

  it('3. verifies 390px mobile layout stacks fields with full-width inputs and 44px buttons', () => {
    // Mobile stacked container
    assert.ok(
      settingsSource.includes('block sm:hidden'),
      'Must have responsive mobile-only stacked tier container'
    )
    // Full width inputs
    assert.ok(
      settingsSource.includes('w-full min-h-[44px] h-[44px]'),
      'Mobile inputs must be full-width with at least 44px height'
    )
    // 44px touch-target buttons
    assert.ok(
      settingsSource.includes('min-h-[44px]'),
      'Touch buttons must have minimum 44px height'
    )
  })

  it('4. verifies duplicate-tier validation and locked 0h tier row are preserved', () => {
    assert.ok(
      settingsSource.includes('disabled={index === 0}'),
      'First tier row must be disabled at 0h'
    )
    assert.ok(
      settingsSource.includes('readOnly={index === 0}'),
      'First tier row must be readOnly at 0h'
    )
    assert.ok(
      settingsSource.includes('hasDuplicateClassHours(rules)'),
      'Duplicate validation must remain active'
    )
  })
})

describe('Today & Focus Views Integration Audit: Expandable Sections & All Activities', () => {
  const todaySource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/features/today/today-view.tsx'),
    'utf8'
  )
  const focusSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/features/focus/focus-view.tsx'),
    'utf8'
  )

  it('1. Today page shows first 3 sections in top grid', () => {
    assert.ok(
      todaySource.includes('activityLabels.ca'),
      'Today page must render Section 1 (CA)'
    )
    assert.ok(
      todaySource.includes('activityLabels.aw'),
      'Today page must render Section 2 (AW)'
    )
    assert.ok(
      todaySource.includes('activityLabels.rev'),
      'Today page must render Section 3 (Rev)'
    )
  })

  it('2. Today page conditionally shows "Show more" / "Show less" when sections > 3 and expands inline', () => {
    assert.ok(
      todaySource.includes('sections.length > 3'),
      'Must check if sections.length > 3 to render toggle and expand view'
    )
    assert.ok(
      todaySource.includes('showAllSections') &&
        todaySource.includes("'Show less'") &&
        todaySource.includes('sections.length - 3'),
      'Must display "Show X more" when collapsed and "Show less" when expanded'
    )
    assert.ok(
      todaySource.includes('sections.slice(3).map'),
      'Must render sections beyond the first 3 on expand'
    )
  })

  it('3. Focus page activity selector renders all sections dynamically', () => {
    assert.ok(
      focusSource.includes('sections.map((section) =>'),
      'Focus page must iterate over all sections in activity selector'
    )
    assert.ok(
      focusSource.includes('ActivityCard'),
      'Focus page must render an ActivityCard for each section'
    )
    assert.ok(
      focusSource.includes('allocation.get(section.id)'),
      'Focus page must retrieve target hours for each section from allocation'
    )
  })
})
