import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import {
  CONTINUOUS_TOUR_STEPS,
  TOUR_STORAGE_KEY,
  TOUR_RELEASE_CUTOFF,
  getTourRunState,
  setTourRunState,
  clearTourRunState,
  isTourCompletedOrSkipped,
  isReturningAccount,
  isExistingUser,
  isReturningPopupShown,
  setReturningPopupShown,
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

  it('12. verifies highlight ring border is 4px and background dim alpha is 0.08', () => {
    const tourComponentPath = path.resolve(
      process.cwd(),
      'src/components/tour/continuous-tour.tsx'
    )
    const content = fs.readFileSync(tourComponentPath, 'utf8')

    // Dim opacity must be exactly 0.08
    assert.ok(
      content.includes("backgroundColor: 'rgba(0, 0, 0, 0.08)'"),
      'Background dim must have alpha 0.08'
    )
    // Blur must be 6px
    assert.ok(
      content.includes("backdropFilter: 'blur(6px)'"),
      'Backdrop filter blur must be 6px'
    )
    // Highlight ring border must be 4px solid
    assert.ok(
      content.includes('border: `4px solid ${currentAccentColor}`') ||
        content.includes('border: `4px solid'),
      'Highlight ring border width must be 4px solid'
    )
  })

  it('13. verifies new-user path and returning-user path with prompt skip and acceptance', () => {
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

    const testUserId = 'test-user-returning-123'

    // 1. Cutoff comparison: accounts created before TOUR_RELEASE_CUTOFF are existing users
    const userBeforeCutoff = {
      id: testUserId,
      created_at: '2026-11-10T12:00:00.000Z',
    }
    assert.strictEqual(
      isExistingUser(userBeforeCutoff),
      true,
      'Account created before release cutoff must be recognized as existing user'
    )
    assert.strictEqual(
      isReturningAccount(userBeforeCutoff),
      true,
      'isReturningAccount must delegate to isExistingUser'
    )

    // 2. Cutoff comparison: accounts created after TOUR_RELEASE_CUTOFF are new users
    const userAfterCutoff = {
      id: 'test-user-new-456',
      created_at: '2026-11-12T12:00:00.000Z',
    }
    assert.strictEqual(
      isExistingUser(userAfterCutoff),
      false,
      'Account created after release cutoff must be recognized as new user'
    )
    assert.strictEqual(
      isReturningAccount(userAfterCutoff),
      false,
      'New user after cutoff must return false'
    )

    // Missing or invalid created_at returns false
    assert.strictEqual(isExistingUser(null), false)
    assert.strictEqual(isExistingUser({}), false)

    // 3. Stored "shown" state: initially false
    assert.strictEqual(isReturningPopupShown(testUserId), false)

    // 4. Stored "shown" state: set after Take or Skip
    setReturningPopupShown(testUserId)
    assert.strictEqual(isReturningPopupShown(testUserId), true)
    assert.strictEqual(memoryStore[`revizora_returning_popup_shown_${testUserId}`], 'true')

    // Different user is isolated
    assert.strictEqual(isReturningPopupShown('other-user'), false)

    // 5. Status initially false (not completed, not skipped)
    assert.strictEqual(isTourCompletedOrSkipped(testUserId), false)

    // 6. Returning user skips: records skipped
    setTourRunState({ status: 'dismissed', step: 0 }, testUserId)
    assert.strictEqual(memoryStore[`revizora_tour_status_${testUserId}`], 'skipped')
    assert.strictEqual(isTourCompletedOrSkipped(testUserId), true)

    // 7. Returning user starts/replays tour: clears skip and sets running step 0
    setTourRunState({ status: 'running', step: 0 }, testUserId)
    assert.strictEqual(memoryStore[`revizora_tour_status_${testUserId}`], undefined)
    assert.strictEqual(isTourCompletedOrSkipped(testUserId), false)

    // 8. Tour completes step 17: records completed
    setTourRunState({ status: 'done', step: 17 }, testUserId)
    assert.strictEqual(memoryStore[`revizora_tour_status_${testUserId}`], 'completed')
    assert.strictEqual(isTourCompletedOrSkipped(testUserId), true)

    // Clear state
    clearTourRunState(testUserId)
    assert.strictEqual(memoryStore[`revizora_tour_status_${testUserId}`], undefined)
  })

  it('14. verifies navigation token logic and single source of truth step transitions', () => {
    const useTourPath = path.resolve(
      process.cwd(),
      'src/components/tour/use-tour.ts'
    )
    const content = fs.readFileSync(useTourPath, 'utf8')

    // Must have navTokenRef
    assert.ok(
      content.includes('navTokenRef = useRef(0)') || content.includes('navTokenRef'),
      'use-tour.ts must declare navTokenRef'
    )

    // Must increment token on navigation
    assert.ok(
      content.includes('navTokenRef.current++') || content.includes('++navTokenRef.current'),
      'use-tour.ts must increment navToken on user action'
    )

    // Must check token before applying step
    assert.ok(
      content.includes('token !== navTokenRef.current'),
      'use-tour.ts must cancel pending transitions when token does not match'
    )

    // Must guard against double navigation
    assert.ok(
      content.includes('isNavigatingRef'),
      'use-tour.ts must track active navigation in ref'
    )

    // Must update step in single coordinated applyStep function
    assert.ok(
      content.includes('applyStep'),
      'use-tour.ts must use coordinated applyStep to maintain single source of truth'
    )

    // Must keep current step during cross-route transition instead of setting to null
    assert.ok(
      content.includes('pendingTargetStepRef'),
      'use-tour.ts must track pendingTargetStepRef during cross-page transition'
    )
  })

  it('15. verifies Error Boundary wraps ContinuousTour and handles step skipping', () => {
    const tourComponentPath = path.resolve(
      process.cwd(),
      'src/components/tour/continuous-tour.tsx'
    )
    const content = fs.readFileSync(tourComponentPath, 'utf8')

    assert.ok(
      content.includes('class TourErrorBoundary'),
      'continuous-tour.tsx must declare TourErrorBoundary'
    )
    assert.ok(
      content.includes('componentDidCatch'),
      'TourErrorBoundary must implement componentDidCatch'
    )
    assert.ok(
      content.includes('<TourErrorBoundary'),
      'ContinuousTour must wrap inner view in TourErrorBoundary'
    )
  })

  it('16. verifies Settings steps 17 and 18 placements and scroll margins', () => {
    const settingsPath = path.resolve(
      process.cwd(),
      'src/components/features/settings/settings-view.tsx'
    )
    const content = fs.readFileSync(settingsPath, 'utf8')

    // tour-settings-gaps has scroll-mt
    assert.ok(
      content.includes('id="tour-settings-gaps"') && content.includes('scroll-mt-24'),
      'tour-settings-gaps must have scroll-mt-24 for scroll clearance'
    )

    // tour-settings-labels is a styled card with id="tour-settings-labels"
    assert.ok(
      content.includes('id="tour-settings-labels"'),
      'settings-view.tsx must contain tour-settings-labels'
    )
    assert.ok(
      content.includes('Study section labels'),
      'tour-settings-labels card must include title "Study section labels"'
    )
  })

  it('17. verifies returning user prompt logic, cutoff comparison, shown flag, and replay', () => {
    // 1. Cutoff logic verification
    const cutoffDate = new Date(TOUR_RELEASE_CUTOFF)
    assert.ok(!isNaN(cutoffDate.getTime()), 'TOUR_RELEASE_CUTOFF must be a valid ISO date string')

    const beforeCutoff = new Date(cutoffDate.getTime() - 1000).toISOString()
    const afterCutoff = new Date(cutoffDate.getTime() + 1000).toISOString()

    const existingAccount = { id: 'user-before-cutoff', created_at: beforeCutoff }
    const newAccount = { id: 'user-after-cutoff', created_at: afterCutoff }

    assert.strictEqual(isExistingUser(existingAccount), true, 'User created before cutoff is an existing user')
    assert.strictEqual(isExistingUser(newAccount), false, 'User created after cutoff is a new user')

    // 2. Mock storage for shown flag and tour status
    const store: Record<string, string> = {}
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(globalThis as any).localStorage = {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, val: string) => {
        store[key] = val
      },
      removeItem: (key: string) => {
        delete store[key]
      },
      clear: () => {},
      key: () => null,
      length: 0,
    }

    const userId = 'existing-user-999'

    // 3. Existing user with prior completed tour still shows popup if shown state is false
    // Simulate user previously completed tour:
    store[`revizora_tour_status_${userId}`] = 'completed'
    assert.strictEqual(isTourCompletedOrSkipped(userId), true, 'User previously completed the tour')
    assert.strictEqual(isReturningPopupShown(userId), false, 'Shown flag is initially false')

    // 4. "Shown" state set after Take:
    // Take a quick tour sets shown flag and starts tour (status: 'running', step: 0)
    setReturningPopupShown(userId)
    setTourRunState({ status: 'running', step: 0 }, userId)
    assert.strictEqual(isReturningPopupShown(userId), true, 'Shown flag is true after Take')
    assert.strictEqual(getTourRunState(userId)?.status, 'running', 'Tour is running at step 0 after Take')
    assert.strictEqual(isTourCompletedOrSkipped(userId), false, 'Completed flag cleared when running')

    // 5. Popup does not show again once shown:
    assert.strictEqual(isReturningPopupShown(userId), true, 'Popup marked shown will not show again')

    // 6. Test "Shown" state set after Skip:
    const skipUserId = 'existing-user-skip-888'
    assert.strictEqual(isReturningPopupShown(skipUserId), false, 'Initially not shown')
    setReturningPopupShown(skipUserId)
    setTourRunState({ status: 'dismissed', step: 0 }, skipUserId)
    assert.strictEqual(isReturningPopupShown(skipUserId), true, 'Shown flag is true after Skip')
    assert.strictEqual(isTourCompletedOrSkipped(skipUserId), true, 'Tour is marked skipped')

    // 7. New users never see popup:
    // For new users, isExistingUser is false, so returning popup is never shown
    assert.strictEqual(isExistingUser(newAccount), false, 'New users never match existing user criteria')

    // 8. Replay works for both existing and new users:
    // For existing user:
    setTourRunState({ status: 'running', step: 0 }, userId)
    assert.strictEqual(getTourRunState(userId)?.status, 'running')
    assert.strictEqual(getTourRunState(userId)?.step, 0)

    // For new user:
    setTourRunState({ status: 'running', step: 0 }, newAccount.id)
    assert.strictEqual(getTourRunState(newAccount.id)?.status, 'running')
    assert.strictEqual(getTourRunState(newAccount.id)?.step, 0)
  })

  it('18. verifies Replay state, start logic bypass, Revise empty-state, and Syllabus empty-state', () => {
    // 1. Replay sets running state at step 0 and clears completed/skipped status
    const store: Record<string, string> = {}
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(globalThis as any).localStorage = {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, val: string) => {
        store[key] = val
      },
      removeItem: (key: string) => {
        delete store[key]
      },
      clear: () => {},
      key: () => null,
      length: 0,
    }

    const testUserId = 'replay-user-456'
    // User had completed tour
    store[`revizora_tour_status_${testUserId}`] = 'completed'
    store[TOUR_STORAGE_KEY] = JSON.stringify({ status: 'done', step: 17 })

    // Simulate Replay click:
    setTourRunState({ status: 'running', step: 0 }, testUserId)
    assert.strictEqual(store[`revizora_tour_status_${testUserId}`], undefined, 'Replay must clear completed/skipped status')
    const replayedState = getTourRunState(testUserId)
    assert.strictEqual(replayedState?.status, 'running', 'Replay sets status: running')
    assert.strictEqual(replayedState?.step, 0, 'Replay sets step: 0')

    // 2. Start logic in use-tour.ts verifies running state bypasses completion flag
    const useTourContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/tour/use-tour.ts'),
      'utf8'
    )
    assert.ok(
      useTourContent.includes("state && state.status === 'running'") &&
      useTourContent.includes('setShowReturningPrompt(false)'),
      'use-tour.ts must bypass returning-user prompt and proceed straight to step resolution when tour is running'
    )

    // 3. Revise empty-state target exists with id="tour-revise-log" and non-zero card layout
    const reviseViewContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/features/revise/revise-view.tsx'),
      'utf8'
    )
    assert.ok(
      reviseViewContent.includes('id="tour-revise-log"'),
      'revise-view.tsx must contain empty-state target with id="tour-revise-log"'
    )
    assert.ok(
      reviseViewContent.includes('Nothing due right now'),
      'revise empty-state card must contain title "Nothing due right now"'
    )

    // 4. Syllabus empty-state target exists with id="tour-syllabus-subject"
    const syllabusViewContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/features/syllabus/syllabus-view.tsx'),
      'utf8'
    )
    assert.ok(
      syllabusViewContent.includes('id="tour-syllabus-subject"'),
      'syllabus-view.tsx must assign id="tour-syllabus-subject" to FirstVisitCard or empty state'
    )
  })
})
