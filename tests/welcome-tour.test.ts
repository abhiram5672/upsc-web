import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import { WELCOME_TOUR_STEPS } from '../src/components/onboarding/welcome-tour'

describe('Welcome Tour Feature Specification', () => {
  it('1. verifies tour definition contains exactly 1 tour named "welcome"', () => {
    assert.strictEqual(WELCOME_TOUR_STEPS.length, 1)
    assert.strictEqual(WELCOME_TOUR_STEPS[0].tour, 'welcome')
  })

  it('2. verifies tour has exactly 4 steps in the required sequence and parameters', () => {
    const steps = WELCOME_TOUR_STEPS[0].steps
    assert.strictEqual(steps.length, 4)

    // Step 1: Banner
    assert.strictEqual(steps[0].selector, '#onborda-today-banner')
    assert.strictEqual(steps[0].title, 'Welcome to Revizora')
    assert.strictEqual(
      steps[0].content,
      'A quick tour of your daily study dashboard.'
    )
    assert.strictEqual(steps[0].side, 'bottom')
    assert.strictEqual(steps[0].pointerPadding, 16)
    assert.strictEqual(steps[0].pointerRadius, 16)

    // Step 2: Progress
    assert.strictEqual(steps[1].selector, '#onborda-today-progress')
    assert.strictEqual(steps[1].title, 'Your daily targets')
    assert.strictEqual(
      steps[1].content,
      'Progress rings compare your logged hours with your allocation.'
    )
    assert.strictEqual(steps[1].side, 'bottom')
    assert.strictEqual(steps[1].pointerPadding, 16)
    assert.strictEqual(steps[1].pointerRadius, 16)

    // Step 3: Classes
    assert.strictEqual(steps[2].selector, '#onborda-today-classes')
    assert.strictEqual(steps[2].title, "Today's classes")
    assert.strictEqual(
      steps[2].content,
      'Mark attendance here. Your study targets update automatically.'
    )
    assert.strictEqual(steps[2].side, 'top')
    assert.strictEqual(steps[2].pointerPadding, 16)
    assert.strictEqual(steps[2].pointerRadius, 16)

    // Step 4: To-Do FAB
    assert.strictEqual(steps[3].selector, '#onborda-todo-fab')
    assert.strictEqual(steps[3].title, 'To-Do list')
    assert.strictEqual(
      steps[3].content,
      'Add syllabus items, exam topics and custom tasks from here.'
    )
    assert.strictEqual(steps[3].side, 'top')
    assert.strictEqual(steps[3].pointerPadding, 12)
    assert.strictEqual(steps[3].pointerRadius, 999)
  })

  it('3. verifies today-view.tsx includes required target IDs without breaking layout', () => {
    const todayViewPath = path.join(
      process.cwd(),
      'src/components/features/today/today-view.tsx'
    )
    const content = fs.readFileSync(todayViewPath, 'utf8')

    assert.ok(
      content.includes('id="onborda-today-banner"'),
      'today-view must have id="onborda-today-banner"'
    )
    assert.ok(
      content.includes('id="onborda-today-progress"'),
      'today-view must have id="onborda-today-progress"'
    )
    assert.ok(
      content.includes('id="onborda-today-cards"'),
      'today-view must have id="onborda-today-cards"'
    )
    assert.ok(
      content.includes('id="onborda-today-classes"'),
      'today-view must have id="onborda-today-classes"'
    )
  })

  it('4. verifies todo-fab.tsx has wrapper with id="onborda-todo-fab"', () => {
    const todoFabPath = path.join(
      process.cwd(),
      'src/components/features/todos/todo-fab.tsx'
    )
    const content = fs.readFileSync(todoFabPath, 'utf8')

    assert.ok(
      content.includes('id="onborda-todo-fab"'),
      'todo-fab must have id="onborda-todo-fab"'
    )
    assert.ok(
      content.includes('relative h-14 w-14'),
      'todo-fab wrapper must have relative h-14 w-14'
    )
  })

  it('5. verifies app layout wraps children with <WelcomeTour>', () => {
    const layoutPath = path.join(
      process.cwd(),
      'src/app/(app)/layout.tsx'
    )
    const content = fs.readFileSync(layoutPath, 'utf8')

    assert.ok(
      content.includes('<WelcomeTour>'),
      'src/app/(app)/layout.tsx must mount <WelcomeTour>'
    )
    assert.ok(
      content.includes('</WelcomeTour>'),
      'src/app/(app)/layout.tsx must close </WelcomeTour>'
    )
  })

  it('6. verifies today page mounts <StartWelcomeTour /> only on /today', () => {
    const todayPagePath = path.join(
      process.cwd(),
      'src/app/(app)/today/page.tsx'
    )
    const content = fs.readFileSync(todayPagePath, 'utf8')

    assert.ok(
      content.includes('<StartWelcomeTour />'),
      'src/app/(app)/today/page.tsx must mount <StartWelcomeTour />'
    )
  })

  it('7. verifies WelcomeCard writes revizora_welcome_done to localStorage', () => {
    const welcomeTourPath = path.join(
      process.cwd(),
      'src/components/onboarding/welcome-tour.tsx'
    )
    const content = fs.readFileSync(welcomeTourPath, 'utf8')

    assert.ok(
      content.includes('localStorage.setItem(\'revizora_welcome_done\', \'1\')'),
      'WelcomeCard must set revizora_welcome_done in localStorage'
    )
    assert.ok(
      content.includes('max-w-[300px]'),
      'WelcomeCard must be responsive on mobile with max-w-[300px]'
    )
    assert.ok(
      content.includes('w-[min(300px,calc(100vw-32px))]'),
      'WelcomeCard must use w-[min(300px,calc(100vw-32px))]'
    )
  })
})
