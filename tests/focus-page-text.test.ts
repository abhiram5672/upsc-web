import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

describe('Focus Page Header Text Removal & Layout Audit', () => {
  const focusViewSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/features/focus/focus-view.tsx'),
    'utf8'
  )

  it('1. verifies "DEEP WORK & POMODORO ENGINE" label has been removed', () => {
    assert.strictEqual(
      focusViewSource.includes('Deep Work &amp; Pomodoro Engine'),
      false,
      '"Deep Work & Pomodoro Engine" label should not exist in focus-view.tsx'
    )
    assert.strictEqual(
      focusViewSource.toLowerCase().includes('pomodoro'),
      false,
      'No Pomodoro text should remain in focus-view.tsx'
    )
  })

  it('2. verifies the "Logged Today" teal pill has been removed from the header', () => {
    assert.strictEqual(
      focusViewSource.includes('Logged Today'),
      false,
      '"Logged Today" header pill should not exist in focus-view.tsx'
    )
  })

  it('3. verifies "Zero-distraction study sessions synced across devices" subtitle has been removed', () => {
    assert.strictEqual(
      focusViewSource.includes('Zero-distraction study sessions synced across devices'),
      false,
      'Zero-distraction subtitle should not exist in focus-view.tsx'
    )
  })

  it('4. verifies "Focus Timer" heading remains with a clean, sensible header layout without empty space', () => {
    assert.ok(
      focusViewSource.includes('Focus Timer'),
      '"Focus Timer" heading must remain'
    )
    // Check clean header block structure
    const expectedCleanHeader = [
      '{/* Header Block */}',
      '<div className="mb-[16px]">',
      '<h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">',
      'Focus Timer',
      '</h1>',
      '</div>',
    ]
    const normalizedSource = focusViewSource.replace(/\r\n/g, '\n').replace(/\s+/g, ' ')
    const expectedNormalized = expectedCleanHeader.join(' ').replace(/\s+/g, ' ')
    assert.ok(
      normalizedSource.includes(expectedNormalized),
      'Header block must cleanly contain only the Focus Timer heading inside mb-[16px]'
    )
  })

  it('5. verifies Select Focus Activity, target stats, activity cards, and logged sessions are intact', () => {
    assert.ok(
      focusViewSource.includes('Select Focus Activity'),
      '"Select Focus Activity" line must remain unchanged'
    )
    assert.ok(
      focusViewSource.includes('Class hours today'),
      '"Class hours today" stat must remain unchanged'
    )
    assert.ok(
      focusViewSource.includes('Daily target'),
      '"Daily target" stat must remain unchanged'
    )
    assert.ok(
      focusViewSource.includes('Studied so far'),
      '"Studied so far" stat must remain unchanged'
    )
    assert.ok(
      focusViewSource.includes('Start Session'),
      '"Start Session" button must remain unchanged'
    )
    assert.ok(
      focusViewSource.includes('ACTIVE FOCUS SESSION'),
      'Running timer active hero card must remain unchanged'
    )
    assert.ok(
      focusViewSource.includes('Today&apos;s Focus Sessions') ||
      focusViewSource.includes("Today's Focus Sessions"),
      'Logged sessions list must remain unchanged'
    )
  })

  it('6. verifies totalSecondsToday remains available in useFocusTimer hook', () => {
    const hookSource = fs.readFileSync(
      path.join(process.cwd(), 'src/hooks/use-focus-timer.ts'),
      'utf8'
    )
    assert.ok(
      hookSource.includes('totalSecondsToday,'),
      'totalSecondsToday must still be exported from useFocusTimer hook'
    )
  })
})
