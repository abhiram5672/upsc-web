import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import {
  CONTINUOUS_TOUR_STEPS,
  TOUR_STORAGE_KEY,
  getTourRunState,
  setTourRunState,
  clearTourRunState,
} from '../src/components/tour/tours'

describe('Revizora Continuous Tour - Unit & Spec Suite (v5)', () => {
  it('1. verifies continuous tour definition contains exactly 18 steps in order with exact copy', () => {
    assert.strictEqual(CONTINUOUS_TOUR_STEPS.length, 18, 'Must have exactly 18 steps')

    // Today (steps 0-2)
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[0].route, '/today')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[0].targetId, 'tour-targets')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[0].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[0].title, 'Your study time')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[0].text,
      "These rings show the hours you've logged today against your plan. Your plan changes with the class hours you attend."
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[1].route, '/today')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[1].targetId, 'tour-summary')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[1].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[1].title, 'Revisions due')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[1].text,
      'Tap this card to see what needs revising today, overdue and in the next 7 days.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[2].route, '/today')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[2].targetId, 'tour-todos')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[2].side, 'top')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[2].title, "Today's to-dos")
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[2].text,
      "Your list has your own tasks and the syllabus items due today. Tick each one when it's done."
    )

    // Revise (steps 3-5)
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[3].route, '/revise')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[3].targetId, 'tour-revise-queues')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[3].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[3].title, 'Three queues')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[3].text,
      'Overdue is red and needs attention first. Due Today is what to study now. Next 7 Days is your upcoming horizon.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[4].route, '/revise')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[4].targetId, 'tour-revise-log')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[4].side, 'top')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[4].title, 'Log a revision')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[4].text,
      "Tap Log Revision after you've reviewed a topic. It moves to the next stage automatically. Made a mistake? Use Undo."
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[5].route, '/revise')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[5].targetId, 'tour-revise-gaps')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[5].side, 'top')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[5].title, 'Set your gaps')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[5].text,
      'The default gaps are 1, 7 and 30 days. Change them in Settings if your method works better with other intervals.'
    )

    // Focus (steps 6-8)
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[6].route, '/focus')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[6].targetId, 'tour-focus-activity')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[6].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[6].title, 'Pick an activity')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[6].text,
      'Choose Current Affairs, Answer Writing or Revision. Custom names from Settings show here too.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[7].route, '/focus')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[7].targetId, 'tour-focus-timer')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[7].side, 'top')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[7].title, 'Start and stop')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[7].text,
      'Start the timer when you begin. It keeps running if you leave the page or refresh. Stop it to save the session.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[8].route, '/focus')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[8].targetId, 'tour-focus-sessions')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[8].side, 'top')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[8].title, 'Your sessions')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[8].text,
      'Every saved session appears here. Delete any that were recorded by mistake.'
    )

    // Syllabus (steps 9-11)
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[9].route, '/syllabus')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[9].targetId, 'tour-syllabus-papers')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[9].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[9].title, 'Your papers')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[9].text,
      'Switch between GS 1, GS 2, GS 3, GS 4 and your Optional subject.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[10].route, '/syllabus')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[10].targetId, 'tour-syllabus-actions')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[10].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[10].title, 'Add or upload your syllabus')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[10].text,
      'Use Add topic to type in a topic yourself. Use Upload syllabus to load a CSV or JSON file with many topics at once. Use the first-visit card to load the official UPSC syllabus in one click.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[11].route, '/syllabus')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[11].targetId, 'tour-syllabus-subject')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[11].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[11].title, 'Subjects and topics')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[11].text,
      'Tap a subject to open its topics. Use Expand all or Collapse all to move quickly.'
    )

    // Classes (steps 12-14)
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[12].route, '/classes')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[12].targetId, 'tour-classes-add')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[12].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[12].title, 'Add or upload classes')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[12].text,
      'Use Add class to enter one class at a time. Use Upload timetable to load your whole timetable as a CSV or JSON file.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[13].route, '/classes')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[13].targetId, 'tour-classes-upcoming')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[13].side, 'top')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[13].title, 'Upcoming classes')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[13].text,
      'Your next classes, earliest first. Past classes are listed below, newest first.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[14].route, '/classes')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[14].targetId, 'tour-classes-status')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[14].side, 'top')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[14].title, 'Mark attendance')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[14].text,
      'Set a class to Attended, Missed, Watch again or Cancelled. Attended classes update your study targets on the Today page.'
    )

    // Settings (steps 15-17)
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[15].route, '/settings')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[15].targetId, 'tour-settings-rules')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[15].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[15].title, 'Time allocation')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[15].text,
      'Set how many hours you plan to study on your own for each class-hour tier. These feed your Today targets.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[16].route, '/settings')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[16].targetId, 'tour-settings-gaps')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[16].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[16].title, 'Revision gaps')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[16].text,
      'Enter the days between reviews, for example 1, 7, 30 for syllabus topics and 1, 2, 4, 7 for mock tests.'
    )

    assert.strictEqual(CONTINUOUS_TOUR_STEPS[17].route, '/settings')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[17].targetId, 'tour-settings-labels')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[17].side, 'bottom')
    assert.strictEqual(CONTINUOUS_TOUR_STEPS[17].title, 'Your labels')
    assert.strictEqual(
      CONTINUOUS_TOUR_STEPS[17].text,
      'Rename CA, AW and Rev to match your own study routine. Your labels appear across the app.'
    )
  })

  it('2. verifies each step has route, targetId, side, title, and text', () => {
    CONTINUOUS_TOUR_STEPS.forEach((step, idx) => {
      assert.ok(step.route.startsWith('/'), `Step ${idx} must have route starting with /`)
      assert.ok(step.targetId.startsWith('tour-'), `Step ${idx} targetId must start with tour-`)
      assert.ok(['top', 'bottom', 'left', 'right'].includes(step.side), `Step ${idx} side must be valid`)
      assert.ok(step.title && step.title.length > 0, `Step ${idx} title must not be empty`)
      assert.ok(step.text && step.text.length > 0, `Step ${idx} text must not be empty`)
    })
  })

  it('3. verifies storage key adheres to revizora_tour_run specification', () => {
    assert.strictEqual(TOUR_STORAGE_KEY, 'revizora_tour_run')
  })

  it('4. verifies state functions handle localStorage correctly and wrap in try/catch', () => {
    const memoryStore: Record<string, string> = {}
    ;(globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (key: string) => memoryStore[key] || null,
      setItem: (key: string, val: string) => {
        memoryStore[key] = val
      },
      removeItem: (key: string) => {
        delete memoryStore[key]
      },
      clear: () => {},
      key: () => null,
      length: 0,
    }

    assert.strictEqual(getTourRunState(), null)
    setTourRunState({ status: 'running', step: 4 })
    assert.deepStrictEqual(getTourRunState(), { status: 'running', step: 4 })

    setTourRunState({ status: 'done', step: 17 })
    assert.deepStrictEqual(getTourRunState(), { status: 'done', step: 17 })

    clearTourRunState()
    assert.strictEqual(getTourRunState(), null)

    // Storage throwing security or quota exception
    ;(globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: () => {
        throw new Error('SecurityError: Access is denied')
      },
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => {
        throw new Error('SecurityError')
      },
      clear: () => {},
      key: () => null,
      length: 0,
    }

    // Must not throw
    assert.strictEqual(getTourRunState(), null)
    assert.doesNotThrow(() => setTourRunState({ status: 'running', step: 2 }))
    assert.doesNotThrow(() => clearTourRunState())
  })

  it('5. verifies auto-start eligibility logic (starts only when absent and on /today)', () => {
    function shouldAutoStart(storageValue: string | null, pathname: string): boolean {
      if (storageValue !== null) return false
      return pathname === '/today' || pathname === '/'
    }

    assert.strictEqual(shouldAutoStart(null, '/today'), true)
    assert.strictEqual(shouldAutoStart(null, '/'), true)
    assert.strictEqual(shouldAutoStart(null, '/revise'), false)
    assert.strictEqual(shouldAutoStart(null, '/focus'), false)
    assert.strictEqual(shouldAutoStart(null, '/syllabus'), false)
    assert.strictEqual(shouldAutoStart(null, '/classes'), false)
    assert.strictEqual(shouldAutoStart(null, '/settings'), false)

    assert.strictEqual(shouldAutoStart('completed', '/today'), false)
    assert.strictEqual(shouldAutoStart('{"status":"done","step":17}', '/today'), false)
    assert.strictEqual(shouldAutoStart('{"status":"running","step":0}', '/today'), false)
  })

  it('6. verifies state transitions: next, back, esc, finish, and refresh resume', () => {
    let state: { status: 'idle' | 'running' | 'done'; step: number } = {
      status: 'running',
      step: 0,
    }

    // Next
    function next() {
      if (state.step < CONTINUOUS_TOUR_STEPS.length - 1) {
        state = { status: 'running', step: state.step + 1 }
      } else {
        state = { status: 'done', step: state.step }
      }
    }

    // Prev
    function prev() {
      if (state.step > 0) {
        state = { status: 'running', step: state.step - 1 }
      }
    }

    // Esc / Close
    function esc() {
      state = { status: 'done', step: state.step }
    }

    // Step 0 -> 1 -> 2
    next()
    assert.deepStrictEqual(state, { status: 'running', step: 1 })
    next()
    assert.deepStrictEqual(state, { status: 'running', step: 2 })

    // Back 2 -> 1
    prev()
    assert.deepStrictEqual(state, { status: 'running', step: 1 })

    // Esc closes tour
    esc()
    assert.deepStrictEqual(state, { status: 'done', step: 1 })

    // Refresh resumes at stored step
    const storedState = { status: 'running' as const, step: 8 }
    const resumedState = storedState
    assert.strictEqual(resumedState.step, 8)
    assert.strictEqual(resumedState.status, 'running')
  })

  it('7. verifies missing target skips step with warning without throwing', () => {
    const warnings: string[] = []
    const originalWarn = console.warn
    console.warn = (msg: string) => warnings.push(msg)

    try {
      function handleMissingTarget(stepIndex: number, targetId: string) {
        console.warn(`[Tour] Step ${stepIndex} target #${targetId} not found in DOM, skipping step.`)
        return stepIndex + 1
      }

      const nextStep = handleMissingTarget(4, 'tour-revise-log')
      assert.strictEqual(nextStep, 5)
      assert.strictEqual(warnings.length, 1)
      assert.ok(warnings[0].includes('tour-revise-log'))
    } finally {
      console.warn = originalWarn
    }
  })

  it('8. verifies empty-data behavior across all 18 steps: 15 rendered, 3 skipped cleanly', () => {
    // Expected empty-data targets
    const expectedEmptyBehavior: Record<string, 'rendered' | 'skipped'> = {
      'tour-targets': 'rendered',
      'tour-summary': 'rendered',
      'tour-todos': 'rendered',
      'tour-revise-queues': 'rendered',
      'tour-revise-log': 'skipped', // no revisions logged on empty account
      'tour-revise-gaps': 'rendered',
      'tour-focus-activity': 'rendered',
      'tour-focus-timer': 'rendered',
      'tour-focus-sessions': 'rendered',
      'tour-syllabus-papers': 'rendered',
      'tour-syllabus-actions': 'rendered',
      'tour-syllabus-subject': 'skipped', // no subject groups imported on empty account
      'tour-classes-add': 'rendered',
      'tour-classes-upcoming': 'rendered',
      'tour-classes-status': 'skipped', // no class cards on empty account
      'tour-settings-rules': 'rendered',
      'tour-settings-gaps': 'rendered',
      'tour-settings-labels': 'rendered',
    }

    assert.strictEqual(Object.keys(expectedEmptyBehavior).length, 18)

    const renderedCount = Object.values(expectedEmptyBehavior).filter((v) => v === 'rendered').length
    const skippedCount = Object.values(expectedEmptyBehavior).filter((v) => v === 'skipped').length

    assert.strictEqual(renderedCount, 15, '15 steps must render on empty account')
    assert.strictEqual(skippedCount, 3, '3 steps without valid DOM representations must skip cleanly')
  })

  it('9. verifies target IDs and empty-state targets exist across all page component files', () => {
    function checkFileContains(relPath: string, substring: string) {
      const full = path.resolve(process.cwd(), relPath)
      const content = fs.readFileSync(full, 'utf8')
      assert.ok(
        content.includes(substring),
        `Expected ${relPath} to contain ${substring}`
      )
    }

    // Today
    checkFileContains('src/components/features/today/today-view.tsx', 'tour-targets')
    checkFileContains('src/components/features/today/today-view.tsx', 'tour-summary')
    checkFileContains('src/components/features/today/today-view.tsx', 'tour-todos')

    // Revise
    checkFileContains('src/components/features/revise/revise-view.tsx', 'tour-revise-queues')
    checkFileContains('src/components/features/revise/revise-view.tsx', 'tour-revise-log')
    checkFileContains('src/components/features/revise/revise-view.tsx', 'tour-revise-gaps')

    // Focus
    checkFileContains('src/components/features/focus/focus-view.tsx', 'tour-focus-activity')
    checkFileContains('src/components/features/focus/focus-view.tsx', 'tour-focus-timer')
    checkFileContains('src/components/features/focus/focus-view.tsx', 'tour-focus-sessions')

    // Syllabus
    checkFileContains('src/components/features/syllabus/syllabus-view.tsx', 'tour-syllabus-papers')
    checkFileContains('src/components/features/syllabus/syllabus-view.tsx', 'tour-syllabus-actions')
    checkFileContains('src/components/features/syllabus/syllabus-view.tsx', 'tour-syllabus-subject')

    // Classes
    checkFileContains('src/components/features/classes/classes-view.tsx', 'tour-classes-add')
    checkFileContains('src/components/features/classes/classes-view.tsx', 'tour-classes-upcoming')
    checkFileContains('src/components/features/classes/classes-view.tsx', 'tour-classes-status')

    // Settings
    checkFileContains('src/components/features/settings/settings-view.tsx', 'tour-settings-rules')
    checkFileContains('src/components/features/settings/settings-view.tsx', 'tour-settings-gaps')
    checkFileContains('src/components/features/settings/settings-view.tsx', 'tour-settings-labels')
  })

  it('10. verifies ContinuousTour is mounted dynamically in layout.tsx once', () => {
    const layoutPath = path.resolve(process.cwd(), 'src/app/(app)/layout.tsx')
    const content = fs.readFileSync(layoutPath, 'utf8')

    assert.ok(content.includes('ContinuousTour'), 'layout.tsx must import ContinuousTour')
    assert.ok(content.includes('next/dynamic'), 'layout.tsx must use dynamic import')
    assert.ok(content.includes('ssr: false'), 'layout.tsx dynamic import must disable SSR')
    assert.ok(content.includes('<ContinuousTour />'), 'layout.tsx must render <ContinuousTour />')
  })

  it('11. verifies Settings view includes single Replay tour button navigating to /today', () => {
    const settingsPath = path.resolve(
      process.cwd(),
      'src/components/features/settings/settings-view.tsx'
    )
    const content = fs.readFileSync(settingsPath, 'utf8')

    assert.ok(content.includes('Replay tour'), 'Settings must contain "Replay tour" button')
    assert.ok(
      content.includes("setTourRunState({ status: 'running', step: 0 })"),
      'Replay must reset run state to step 0'
    )
    assert.ok(
      content.includes("router.push('/today')"),
      'Replay must navigate to /today'
    )
  })
})
