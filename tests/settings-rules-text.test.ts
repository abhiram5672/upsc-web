import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import {
  hasDuplicateClassHours,
  getDuplicateClassHoursIndices,
} from '../src/components/features/settings/settings-view'

const EXPECTED_DESCRIPTION =
  'You can change the class hours, the study time for each section, and the names of the sections to suit your schedule. The first row (0) is for days with no class and stays fixed. Your study time for the day is picked automatically: the app adds up the class time you attend in the Classes section, and uses the last row whose class hours are at or below that total. Use a different number for each row.'

describe('Settings Mandatory Time Rules: Text, Validation & Behavior', () => {
  const settingsSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/features/settings/settings-view.tsx'),
    'utf8'
  )

  it('1. Description text matches exact required wording', () => {
    assert.ok(
      settingsSource.includes(EXPECTED_DESCRIPTION),
      'Settings card description must match the exact required wording'
    )
  })

  it('2. hasDuplicateClassHours detects duplicate class hours', () => {
    // Duplicate with 0 (row 0 is 0)
    assert.strictEqual(
      hasDuplicateClassHours([
        { fromHours: 0 },
        { fromHours: 0 },
        { fromHours: 4 },
      ]),
      true,
      'Duplicate 0 across rows should be detected'
    )

    // Duplicate non-zero rows
    assert.strictEqual(
      hasDuplicateClassHours([
        { fromHours: 0 },
        { fromHours: 4 },
        { fromHours: 4 },
      ]),
      true,
      'Duplicate 4 across rows should be detected'
    )

    // Duplicate with string input numbers
    assert.strictEqual(
      hasDuplicateClassHours([
        { fromHours: 0 },
        { fromHours: '6' },
        { fromHours: 6 },
      ]),
      true,
      'Duplicate string and number should be detected'
    )
  })

  it('3. getDuplicateClassHoursIndices returns all duplicate row indices', () => {
    const indices1 = getDuplicateClassHoursIndices([
      { fromHours: 0 },
      { fromHours: 0 },
      { fromHours: 4 },
    ])
    assert.ok(indices1.has(0) && indices1.has(1), 'Indices 0 and 1 should be flagged as duplicates')
    assert.strictEqual(indices1.has(2), false, 'Index 2 should not be flagged')

    const indices2 = getDuplicateClassHoursIndices([
      { fromHours: 0 },
      { fromHours: 3 },
      { fromHours: 5 },
      { fromHours: 3 },
    ])
    assert.ok(indices2.has(1) && indices2.has(3), 'Indices 1 and 3 should be flagged')
    assert.strictEqual(indices2.has(0), false)
    assert.strictEqual(indices2.has(2), false)
  })

  it('4. Unique class hours clear error and return false', () => {
    const uniqueRows = [
      { fromHours: 0 },
      { fromHours: 2 },
      { fromHours: 4 },
      { fromHours: 6 },
    ]
    assert.strictEqual(hasDuplicateClassHours(uniqueRows), false)
    assert.strictEqual(getDuplicateClassHoursIndices(uniqueRows).size, 0)
  })

  it('5. Empty input values do not falsely trigger duplicate error', () => {
    const rowsWithEmpty = [
      { fromHours: 0 },
      { fromHours: '' },
      { fromHours: '' },
    ]
    assert.strictEqual(
      hasDuplicateClassHours(rowsWithEmpty),
      false,
      'Empty strings while user is editing should not trigger duplicate class hours error'
    )
    assert.strictEqual(getDuplicateClassHoursIndices(rowsWithEmpty).size, 0)
  })

  it('6. Save button is disabled when duplicates exist', () => {
    assert.ok(
      settingsSource.includes('disabled={isSavingRules || isLoading || hasDuplicateFromHours}'),
      'Save button must have disabled condition including hasDuplicateFromHours'
    )
  })

  it('7. Duplicates are rejected in handleSaveRules before the Map safety net', () => {
    const duplicateCheckIndex = settingsSource.indexOf('if (hasDuplicateClassHours(rules))')
    const mapIndex = settingsSource.indexOf('const ruleMap = new Map<number')
    assert.ok(duplicateCheckIndex > -1, 'Duplicate check must exist in handleSaveRules')
    assert.ok(mapIndex > -1, 'Map safety net must exist in handleSaveRules')
    assert.ok(
      duplicateCheckIndex < mapIndex,
      'Duplicate check must be executed before the Map safety net to prevent silent collapse'
    )

    // Check error message in handleSaveRules
    assert.ok(
      settingsSource.includes("message: 'Each row needs a different number of class hours.'"),
      'Save validation must show exact error message'
    )
  })

  it('8. Inline error element is present near table with exact error message', () => {
    assert.ok(
      settingsSource.includes('{hasDuplicateFromHours &&'),
      'Inline error condition must check hasDuplicateFromHours'
    )
    assert.ok(
      settingsSource.includes('Each row needs a different number of class hours.'),
      'Inline error must display the exact message text'
    )
    assert.ok(
      settingsSource.includes('role="alert"'),
      'Inline error must have role="alert" for accessibility'
    )
  })

  it('9. Row 0 remains locked at 0 and cannot be edited or removed', () => {
    // Check locked styling and disabled/readonly attributes for row 0
    assert.ok(
      settingsSource.includes('disabled={index === 0}'),
      'Row 0 fromHours input must be disabled'
    )
    assert.ok(
      settingsSource.includes('readOnly={index === 0}'),
      'Row 0 fromHours input must be readOnly'
    )
    // Check handleRuleChange guard
    assert.ok(
      settingsSource.includes("if (index === 0 && field === 'fromHours')"),
      'handleRuleChange must explicitly guard row 0 fromHours'
    )
    // Check handleRemoveRule guard
    assert.ok(
      settingsSource.includes('if (index === 0) return'),
      'handleRemoveRule must not allow removing row 0'
    )
    // Check remove button only rendered for rows after index 0 (index === 0 renders an empty spacer div)
    assert.ok(
      settingsSource.includes('index === 0 ? (') &&
        settingsSource.includes('<div className="size-8 shrink-0" aria-hidden="true" />'),
      'X button must not be rendered for row 0'
    )
  })
})
