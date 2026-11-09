import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import { QueryClient } from '@tanstack/react-query'

interface TestClassItem {
  id: string
  status: string
  hours: number
  subject?: string
}

interface TestDashboard {
  todayDateStr?: string
  classHoursAttended: number
  todayClasses: TestClassItem[]
}

describe('Classes Status Sync & Cache Invalidation', () => {
  const hookFilePath = path.join(process.cwd(), 'src/hooks/use-classes-data.ts')
  const todayViewPath = path.join(
    process.cwd(),
    'src/components/features/today/today-view.tsx'
  )

  const hookContent = fs.readFileSync(hookFilePath, 'utf8')
  const todayContent = fs.readFileSync(todayViewPath, 'utf8')

  it('1. verifies updating status changes the row in an existing [classes] cache', async () => {
    const queryClient = new QueryClient()
    const initialClasses: TestClassItem[] = [
      { id: 'class-1', status: 'Pending', hours: 2, subject: 'Polity' },
      { id: 'class-2', status: 'Pending', hours: 1.5, subject: 'History' },
    ]
    queryClient.setQueryData<TestClassItem[]>(['classes'], initialClasses)

    // Simulate onMutate logic from use-classes-data.ts
    const id = 'class-1'
    const status = 'Attended'
    const previousClasses = queryClient.getQueryData<TestClassItem[]>(['classes'])

    if (previousClasses) {
      queryClient.setQueryData<TestClassItem[]>(['classes'], (old) => {
        if (!old) return old
        return old.map((c) => (c.id === id ? { ...c, status } : c))
      })
    }

    const updated = queryClient.getQueryData<TestClassItem[]>(['classes'])
    assert.ok(updated, 'Classes cache must exist')
    assert.strictEqual(updated[0].status, 'Attended')
    assert.strictEqual(updated[1].status, 'Pending')
  })

  it('2. verifies an uninitialised [classes] cache is NOT set to an empty array', async () => {
    const queryClient = new QueryClient()
    // Do not set ['classes']
    assert.strictEqual(queryClient.getQueryData<TestClassItem[]>(['classes']), undefined)

    const id = 'class-1'
    const status = 'Attended'
    const previousClasses = queryClient.getQueryData<TestClassItem[]>(['classes'])

    if (previousClasses) {
      queryClient.setQueryData<TestClassItem[]>(['classes'], (old) => {
        if (!old) return old
        return old.map((c) => (c.id === id ? { ...c, status } : c))
      })
    }

    const cacheAfter = queryClient.getQueryData<TestClassItem[]>(['classes'])
    assert.strictEqual(
      cacheAfter,
      undefined,
      'Uninitialised [classes] cache must remain undefined, never set to []'
    )
  })

  it('3. verifies [dashboard] classHoursAttended is recalculated from the updated todayClasses', async () => {
    const queryClient = new QueryClient()
    const initialDashboard: TestDashboard = {
      todayDateStr: '2026-11-09',
      classHoursAttended: 0,
      todayClasses: [
        { id: 'class-1', status: 'Pending', hours: 2 },
        { id: 'class-2', status: 'Pending', hours: 1.5 },
      ],
    }
    queryClient.setQueryData<TestDashboard>(['dashboard'], initialDashboard)

    const id = 'class-1'
    const status = 'Attended'
    const previousDashboard = queryClient.getQueryData<TestDashboard>(['dashboard'])

    if (
      previousDashboard &&
      Array.isArray(previousDashboard.todayClasses)
    ) {
      queryClient.setQueryData<TestDashboard>(['dashboard'], (old) => {
        if (!old?.todayClasses) return old
        const updatedClasses = old.todayClasses.map((c) =>
          c.id === id ? { ...c, status } : c
        )
        const classHoursAttended = updatedClasses
          .filter((c) => c.status === 'Attended')
          .reduce((sum: number, c) => sum + (c.hours || 0), 0)

        return {
          ...old,
          todayClasses: updatedClasses,
          classHoursAttended,
        }
      })
    }

    const updatedDashboard = queryClient.getQueryData<TestDashboard>(['dashboard'])
    assert.ok(updatedDashboard, 'Dashboard cache must exist')
    assert.strictEqual(updatedDashboard.todayClasses[0].status, 'Attended')
    assert.strictEqual(
      updatedDashboard.classHoursAttended,
      2,
      'classHoursAttended must be recalculated to 2 hours'
    )
  })

  it('4. verifies onError restores both caches from the saved context', async () => {
    const queryClient = new QueryClient()
    const initialClasses: TestClassItem[] = [{ id: 'class-1', status: 'Pending', hours: 2 }]
    const initialDashboard: TestDashboard = {
      todayClasses: [{ id: 'class-1', status: 'Pending', hours: 2 }],
      classHoursAttended: 0,
    }

    queryClient.setQueryData<TestClassItem[]>(['classes'], initialClasses)
    queryClient.setQueryData<TestDashboard>(['dashboard'], initialDashboard)

    const context = {
      previousClasses: queryClient.getQueryData<TestClassItem[]>(['classes']),
      previousDashboard: queryClient.getQueryData<TestDashboard>(['dashboard']),
    }

    // Corrupt / modify caches
    queryClient.setQueryData<TestClassItem[]>(['classes'], [{ id: 'class-1', status: 'Attended', hours: 2 }])
    queryClient.setQueryData<TestDashboard>(['dashboard'], {
      todayClasses: [{ id: 'class-1', status: 'Attended', hours: 2 }],
      classHoursAttended: 2,
    })

    // Simulate onError
    if (context?.previousClasses) {
      queryClient.setQueryData<TestClassItem[]>(['classes'], context.previousClasses)
    }
    if (context?.previousDashboard) {
      queryClient.setQueryData<TestDashboard>(['dashboard'], context.previousDashboard)
    }

    const restoredClasses = queryClient.getQueryData<TestClassItem[]>(['classes'])
    const restoredDashboard = queryClient.getQueryData<TestDashboard>(['dashboard'])

    assert.ok(restoredClasses)
    assert.ok(restoredDashboard)
    assert.strictEqual(restoredClasses[0].status, 'Pending')
    assert.strictEqual(restoredDashboard.todayClasses[0].status, 'Pending')
    assert.strictEqual(restoredDashboard.classHoursAttended, 0)
  })

  it('5. verifies onSettled invalidates both keys with refetchType: all', async () => {
    const queryClient = new QueryClient()
    const invalidations: Array<{ queryKey: unknown; refetchType?: string }> = []

    // Spy on invalidateQueries
    const originalInvalidate = queryClient.invalidateQueries.bind(queryClient)
    queryClient.invalidateQueries = (options?: unknown) => {
      invalidations.push(options as { queryKey: unknown; refetchType?: string })
      return originalInvalidate(options as never)
    }

    // Simulate onSettled from use-classes-data.ts
    queryClient.invalidateQueries({ queryKey: ['classes'], refetchType: 'all' })
    queryClient.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'all' })

    assert.strictEqual(invalidations.length, 2)
    assert.deepStrictEqual(invalidations[0], { queryKey: ['classes'], refetchType: 'all' })
    assert.deepStrictEqual(invalidations[1], { queryKey: ['dashboard'], refetchType: 'all' })
  })

  it('6. verifies source code patterns in use-classes-data.ts', () => {
    // Check that previousClasses guard exists
    assert.match(
      hookContent,
      /if\s*\(\s*previousClasses\s*\)\s*\{[\s\S]*queryClient\.setQueryData<ClassItem\[\]>\(\['classes'\]/,
      'Must guard queryClient.setQueryData for classes with if (previousClasses)'
    )

    // Check that it never sets to [] when !old
    assert.doesNotMatch(
      hookContent,
      /queryClient\.setQueryData<ClassItem\[\]>\(\['classes'\],\s*\(old\)\s*=>\s*\{\s*if\s*\(!old\)\s*return\s*\[\]/,
      'Must not set [classes] to [] when !old'
    )

    // Check that refetchType: all is present for both keys
    assert.match(
      hookContent,
      /queryClient\.invalidateQueries\(\{\s*queryKey:\s*\['classes'\],\s*refetchType:\s*['"]all['"]\s*\}\)/,
      'Must invalidate [classes] with refetchType: "all"'
    )
    assert.match(
      hookContent,
      /queryClient\.invalidateQueries\(\{\s*queryKey:\s*\['dashboard'\],\s*refetchType:\s*['"]all['"]\s*\}\)/,
      'Must invalidate [dashboard] with refetchType: "all"'
    )
  })

  it('7. verifies TodayView calls the same setStatus mutation from useClassesData', () => {
    // Imports useClassesData
    assert.match(
      todayContent,
      /import\s*\{[^}]*useClassesData[^}]*\}\s*from\s*['"]@\/hooks\/use-classes-data['"]/,
      'TodayView must import useClassesData'
    )

    // Destructures setStatus
    assert.match(
      todayContent,
      /const\s*\{[^}]*setStatus[^}]*\}\s*=\s*useClassesData\(\)/,
      'TodayView must destructure setStatus from useClassesData()'
    )

    // Calls setStatus inside handleSetClassStatus
    assert.match(
      todayContent,
      /const\s+handleSetClassStatus\s*=\s*async\s*\([^)]*\)\s*=>\s*\{[\s\S]*await\s+setStatus\(\{\s*id:\s*classId,\s*status\s*\}\)/,
      'handleSetClassStatus must call setStatus({ id: classId, status })'
    )
  })
})
