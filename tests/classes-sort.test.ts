import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import {
  normalizeTimeString,
  compareUpcomingClasses,
  comparePastClasses,
  sortUpcomingClasses,
  sortPastClasses,
  partitionClasses,
  isUpcomingClass,
  isPastClass,
  getClassStatusTriggerStyle,
} from '../src/lib/classes/sort-classes'
import { getKolkataTodayString } from '../src/lib/kolkata-date'

interface MockClass {
  id: string
  subject: string
  class_date: string
  start_time: string
  end_time?: string
  status?: string
}

describe('Classes Sorting & Partitioning Logic', () => {
  const todayKolkata = getKolkataTodayString()

  it('1. upcoming classes: sorts by earliest class_date first', () => {
    // Directly test comparator
    assert.strictEqual(
      compareUpcomingClasses(
        { class_date: '2026-11-09', start_time: '10:00' },
        { class_date: '2026-11-10', start_time: '10:00' }
      ),
      -1
    )

    const input: MockClass[] = [
      { id: '1', subject: 'Far Future', class_date: '2026-11-20', start_time: '10:00' },
      { id: '2', subject: 'Near Future', class_date: '2026-11-12', start_time: '10:00' },
      { id: '3', subject: 'Today', class_date: todayKolkata, start_time: '10:00' },
    ]

    const sorted = sortUpcomingClasses(input)
    assert.strictEqual(sorted[0].id, '3', 'Today class should appear first in Upcoming')
    assert.strictEqual(sorted[1].id, '2', 'Nearest future class should appear second')
    assert.strictEqual(sorted[2].id, '1', 'Furthest future class should appear last')
  })

  it('2. upcoming classes: within the same date, earlier start_time first', () => {
    // Directly test comparator within same date
    assert.strictEqual(
      compareUpcomingClasses(
        { class_date: '2026-11-15', start_time: '09:00' },
        { class_date: '2026-11-15', start_time: '14:30' }
      ),
      -1
    )

    const input: MockClass[] = [
      { id: 'afternoon', subject: 'Polity Afternoon', class_date: '2026-11-15', start_time: '14:30' },
      { id: 'evening', subject: 'Polity Evening', class_date: '2026-11-15', start_time: '18:00' },
      { id: 'morning', subject: 'Polity Morning', class_date: '2026-11-15', start_time: '09:00' },
    ]

    const sorted = sortUpcomingClasses(input)
    assert.deepStrictEqual(
      sorted.map((c) => c.id),
      ['morning', 'afternoon', 'evening'],
      'Earlier start times should come first for upcoming classes on the same date'
    )
  })

  it('3. past classes: sorts by most recent class_date first', () => {
    // Directly test comparator
    assert.strictEqual(
      comparePastClasses(
        { class_date: '2026-11-08', start_time: '10:00' },
        { class_date: '2026-11-01', start_time: '10:00' }
      ),
      -1
    )

    const input: MockClass[] = [
      { id: 'oldest', subject: 'Ancient History', class_date: '2026-10-01', start_time: '10:00' },
      { id: 'recent', subject: 'Yesterday History', class_date: '2026-11-08', start_time: '10:00' },
      { id: 'middle', subject: 'Last Week History', class_date: '2026-11-02', start_time: '10:00' },
    ]

    const sorted = sortPastClasses(input)
    assert.strictEqual(sorted[0].id, 'recent', 'Most recent past class must appear first')
    assert.strictEqual(sorted[1].id, 'middle', 'Intermediate past class appears second')
    assert.strictEqual(sorted[2].id, 'oldest', 'Oldest past class appears last')
  })

  it('4. past classes: within the same date, start_time descending (later start time first)', () => {
    const input: MockClass[] = [
      { id: 'morning', subject: 'Session Morning', class_date: '2026-11-05', start_time: '09:00' },
      { id: 'evening', subject: 'Session Evening', class_date: '2026-11-05', start_time: '17:30' },
      { id: 'afternoon', subject: 'Session Afternoon', class_date: '2026-11-05', start_time: '14:00' },
    ]

    const sorted = sortPastClasses(input)
    assert.deepStrictEqual(
      sorted.map((c) => c.id),
      ['evening', 'afternoon', 'morning'],
      'Within the same past date, classes should sort by start_time descending (later first)'
    )
  })

  it('5. empty, missing, or invalid start_time sorts without crashing and is treated as 00:00', () => {
    // Check normalizeTimeString robustness
    assert.strictEqual(normalizeTimeString(''), '00:00')
    assert.strictEqual(normalizeTimeString('   '), '00:00')
    assert.strictEqual(normalizeTimeString(null), '00:00')
    assert.strictEqual(normalizeTimeString(undefined), '00:00')
    assert.strictEqual(normalizeTimeString('invalid'), '00:00')
    assert.strictEqual(normalizeTimeString('25:00'), '00:00')
    assert.strictEqual(normalizeTimeString('12:88'), '00:00')
    assert.strictEqual(normalizeTimeString('9:00'), '09:00')
    assert.strictEqual(normalizeTimeString('09:00:00'), '09:00')

    const upcomingWithEmpty: MockClass[] = [
      { id: 'normal', subject: 'Regular Class', class_date: '2026-11-15', start_time: '09:30' },
      { id: 'empty', subject: 'No Time Class', class_date: '2026-11-15', start_time: '' },
      { id: 'invalid', subject: 'Corrupt Time Class', class_date: '2026-11-15', start_time: 'not-a-time' },
    ]

    // Empty and invalid both treated as 00:00; since 00:00 < 09:30, they should come before 'normal'
    const sortedUpcoming = sortUpcomingClasses(upcomingWithEmpty)
    assert.strictEqual(sortedUpcoming[2].id, 'normal')

    const pastWithEmpty: MockClass[] = [
      { id: 'normal', subject: 'Regular Past', class_date: '2026-11-05', start_time: '10:00' },
      { id: 'empty', subject: 'Empty Past', class_date: '2026-11-05', start_time: '' },
    ]
    // In past descending order, 10:00 > 00:00, so normal (10:00) comes before empty (00:00)
    const sortedPast = sortPastClasses(pastWithEmpty)
    assert.strictEqual(sortedPast[0].id, 'normal')
    assert.strictEqual(sortedPast[1].id, 'empty')
  })

  it('6. every class appears in exactly one list (Upcoming or Past) and none are duplicated or dropped', () => {
    const today = '2026-11-09'
    const mixedList: MockClass[] = [
      { id: 'p1', subject: 'Past 1', class_date: '2026-11-08', start_time: '10:00' },
      { id: 'p2', subject: 'Past 2', class_date: '2026-11-01', start_time: '11:00' },
      { id: 't1', subject: 'Today 1', class_date: '2026-11-09', start_time: '09:00' },
      { id: 't2', subject: 'Today 2', class_date: '2026-11-09', start_time: '15:00' },
      { id: 'u1', subject: 'Future 1', class_date: '2026-11-10', start_time: '12:00' },
      { id: 'u2', subject: 'Future 2', class_date: '2026-12-01', start_time: '08:00' },
    ]

    const { upcoming, past } = partitionClasses(mixedList, today)

    // Total count preserved
    assert.strictEqual(upcoming.length + past.length, mixedList.length)

    // Disjoint sets: no id exists in both
    const upcomingIds = new Set(upcoming.map((c) => c.id))
    const pastIds = new Set(past.map((c) => c.id))
    for (const id of upcomingIds) {
      assert.strictEqual(pastIds.has(id), false, `ID ${id} must not exist in both lists`)
    }

    // Every original id is accounted for
    for (const c of mixedList) {
      assert.ok(upcomingIds.has(c.id) || pastIds.has(c.id), `ID ${c.id} must be in one list`)
    }

    // Upcoming contains today and future
    assert.deepStrictEqual(upcoming.map((c) => c.id), ['t1', 't2', 'u1', 'u2'])
    // Past contains past dates in descending order
    assert.deepStrictEqual(past.map((c) => c.id), ['p1', 'p2'])
  })

  it('7. "today" uses the Asia/Kolkata date format (YYYY-MM-DD)', () => {
    const today = getKolkataTodayString()
    assert.match(today, /^\d{4}-\d{2}-\d{2}$/, 'getKolkataTodayString must be YYYY-MM-DD')

    // Verify boundary behavior with Kolkata today
    const itemToday: MockClass = { id: 'today', subject: 'Today Class', class_date: today, start_time: '10:00' }
    assert.strictEqual(isUpcomingClass(itemToday, today), true, 'Today class is Upcoming')
    assert.strictEqual(isPastClass(itemToday, today), false, 'Today class is not Past')
  })

  it('8. dev data scenario: future date, today, past date, and one more future date added last', () => {
    // Replicates user specification:
    // "add three classes with dates in this order: a future date, today, and a past date, and one more future date added last.
    // Confirm Upcoming shows today first, then the nearest future date, then the later one.
    // Confirm Past shows the most recent past class first."
    const today = '2026-11-09'
    const addedClassesInOrder: MockClass[] = [
      { id: 'future-late', subject: 'Late Future', class_date: '2026-11-20', start_time: '10:00' },
      { id: 'today-class', subject: 'Today Class', class_date: '2026-11-09', start_time: '10:00' },
      { id: 'past-class', subject: 'Past Class', class_date: '2026-11-05', start_time: '10:00' },
      { id: 'future-near', subject: 'Near Future', class_date: '2026-11-12', start_time: '10:00' },
    ]

    const { upcoming, past } = partitionClasses(addedClassesInOrder, today)

    // Upcoming should show: today first, then nearest future date, then later future date
    assert.strictEqual(upcoming.length, 3)
    assert.strictEqual(upcoming[0].id, 'today-class')
    assert.strictEqual(upcoming[1].id, 'future-near')
    assert.strictEqual(upcoming[2].id, 'future-late')

    // Past should show: most recent past class first
    assert.strictEqual(past.length, 1)
    assert.strictEqual(past[0].id, 'past-class')
  })

  it('9. verifies classes-view.tsx imports and uses partitionClasses and getClassStatusTriggerStyle', () => {
    const viewPath = path.join(process.cwd(), 'src/components/features/classes/classes-view.tsx')
    const content = fs.readFileSync(viewPath, 'utf8')

    assert.ok(
      content.includes('partitionClasses') && content.includes('getClassStatusTriggerStyle'),
      'classes-view.tsx must import partitionClasses and getClassStatusTriggerStyle'
    )
    assert.ok(
      content.includes('partitionClasses(filteredClasses, todayStr)'),
      'classes-view.tsx must invoke partitionClasses with filteredClasses and todayStr'
    )
    assert.ok(
      content.includes('items={upcomingClasses}'),
      'classes-view.tsx must pass upcomingClasses to Upcoming ShowAllList'
    )
    assert.ok(
      content.includes('items={pastClasses}'),
      'classes-view.tsx must pass pastClasses to Past ShowAllList'
    )
    assert.ok(
      content.includes('getClassStatusTriggerStyle') && content.includes('triggerClassName'),
      'classes-view.tsx must pass getClassStatusTriggerStyle to triggerClassName'
    )
  })

  it('10. verifies src/lib/rpc/classes.ts retains .order("class_date", { ascending: false })', () => {
    const rpcPath = path.join(process.cwd(), 'src/lib/rpc/classes.ts')
    const content = fs.readFileSync(rpcPath, 'utf8')

    assert.ok(
      content.includes(".order('class_date', { ascending: false })"),
      'fetchClasses query shape in classes.ts must remain unchanged'
    )
  })

  it('11. verifies getClassStatusTriggerStyle matches Today page classes card status colors', () => {
    const attendedStyle = getClassStatusTriggerStyle('Attended')
    assert.ok(attendedStyle.includes('emerald'), 'Attended status must use emerald color scheme')

    const pendingStyle = getClassStatusTriggerStyle('Pending')
    assert.ok(pendingStyle.includes('amber'), 'Pending status must use amber color scheme')

    const missedStyle = getClassStatusTriggerStyle('Missed')
    assert.ok(missedStyle.includes('red'), 'Missed status must use red color scheme')

    const watchAgainStyle = getClassStatusTriggerStyle('Watch again')
    assert.ok(watchAgainStyle.includes('slate'), 'Watch again status must use slate color scheme')

    const cancelledStyle = getClassStatusTriggerStyle('Cancelled')
    assert.ok(cancelledStyle.includes('slate'), 'Cancelled status must use slate color scheme')

    const defaultStyle = getClassStatusTriggerStyle('Unknown')
    assert.ok(defaultStyle.includes('slate'), 'Unknown status must fallback to slate color scheme')
  })

  it('12. verifies Today page classes card renders venue when present', () => {
    const todayPath = path.join(process.cwd(), 'src/components/features/today/today-view.tsx')
    const todayContent = fs.readFileSync(todayPath, 'utf8')

    assert.ok(
      todayContent.includes('MapPin'),
      'today-view.tsx must import and use MapPin icon'
    )
    assert.ok(
      todayContent.includes('{c.venue && ('),
      'today-view.tsx must conditionally render venue with {c.venue && ('
    )
    assert.ok(
      todayContent.includes('<span>{c.venue}</span>'),
      'today-view.tsx must render venue name in span'
    )

    const dashPath = path.join(process.cwd(), 'src/hooks/use-dashboard-data.ts')
    const dashContent = fs.readFileSync(dashPath, 'utf8')

    assert.ok(
      dashContent.includes('venue?: string'),
      'use-dashboard-data.ts ClassRow must include optional venue?: string'
    )
    assert.ok(
      dashContent.includes('isMissingVenueError'),
      'use-dashboard-data.ts must handle fallback when venue column is missing in database'
    )
  })
})
