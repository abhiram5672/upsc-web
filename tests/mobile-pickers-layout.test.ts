import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

describe('Mobile Date & Time Picker Layout & Collision Alignment Fix', () => {
  const read = (relPath: string) =>
    fs.readFileSync(path.join(process.cwd(), relPath), 'utf8').replace(/\r\n/g, '\n')

  it('1. DatePicker supports responsive width and collision-aware horizontal alignment', () => {
    const src = read('src/components/ui/date-picker.tsx')
    // align prop definition
    assert.ok(
      src.includes("align?: 'left' | 'right' | 'auto'"),
      'DatePickerProps must support align prop'
    )
    // responsive width constraint
    assert.ok(
      src.includes('max-w-[min(300px,calc(100vw-32px))]'),
      'DatePicker popover must constrain width with calc(100vw-32px)'
    )
    // right-aligned class application
    assert.ok(
      src.includes('right-0 left-auto'),
      'DatePicker popover must support right-0 left-auto positioning'
    )
    // collision check
    assert.ok(
      src.includes('spaceRight < popoverWidth && spaceLeft >= popoverWidth'),
      'DatePicker must compute horizontal collision'
    )
  })

  it('2. TimePicker supports responsive width and collision-aware horizontal alignment', () => {
    const src = read('src/components/ui/time-picker.tsx')
    // align prop definition
    assert.ok(
      src.includes("align?: 'left' | 'right' | 'auto'"),
      'TimePickerProps must support align prop'
    )
    // responsive width constraint
    assert.ok(
      src.includes('max-w-[min(290px,calc(100vw-32px))]'),
      'TimePicker popover must constrain width with calc(100vw-32px)'
    )
    // right-aligned class application
    assert.ok(
      src.includes('right-0 left-auto'),
      'TimePicker popover must support right-0 left-auto positioning'
    )
    // collision check
    assert.ok(
      src.includes('spaceRight < popoverWidth && spaceLeft >= popoverWidth'),
      'TimePicker must compute horizontal collision'
    )
  })

  it('3. Classes View sets align="right" on End Time pickers to prevent mobile clipping', () => {
    const src = read('src/components/features/classes/classes-view.tsx')
    const matches = src.match(/<TimePicker[\s\S]*?align="right"[\s\S]*?\/>/g)
    assert.ok(matches, 'End Time pickers must have align="right"')
    assert.strictEqual(
      matches.length,
      2,
      'Both Add Class and Edit Class End Time pickers must have align="right"'
    )
  })

  it('4. PTS Test Modal sets align="right" on End Time picker to prevent mobile clipping', () => {
    const src = read('src/components/features/pts/pts-test-modal.tsx')
    assert.ok(
      src.includes('value={endTime}\n                onChange={(val) => setEndTime(val)}\n                align="right"'),
      'PTS Test Modal End Time picker must have align="right"'
    )
  })

  it('5. All modal wrappers containing pickers maintain at least 16px horizontal padding (p-4)', () => {
    const classesSrc = read('src/components/features/classes/classes-view.tsx')
    const ptsSrc = read('src/components/features/pts/pts-test-modal.tsx')
    const todoSrc = read('src/components/features/todos/todo-popup.tsx')

    assert.ok(
      classesSrc.includes('fixed inset-0 z-50 flex items-center justify-center p-4'),
      'Classes modal wrapper must maintain p-4 (16px padding)'
    )
    assert.ok(
      ptsSrc.includes('fixed inset-0 z-50 flex items-center justify-center p-4'),
      'PTS modal wrapper must maintain p-4 (16px padding)'
    )
    assert.ok(
      todoSrc.includes('fixed inset-0 z-50 flex items-center justify-center p-4'),
      'Todo popup wrapper must maintain p-4 (16px padding)'
    )
  })
})
