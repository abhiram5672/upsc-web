import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import {
  TODAY_TOUR_STEPS,
  TOUR_STORAGE_KEY,
} from '../src/components/tour/use-tour'

describe('Revizora Today-page Welcome Tour (v2)', () => {
  it('1. verifies tour steps definition contains all 9 required steps with exact text and targets', () => {
    assert.strictEqual(TODAY_TOUR_STEPS.length, 9)

    // Step 1: Welcome to Revizora
    assert.strictEqual(TODAY_TOUR_STEPS[0].id, 'banner')
    assert.strictEqual(TODAY_TOUR_STEPS[0].title, 'Welcome to Revizora')
    assert.strictEqual(
      TODAY_TOUR_STEPS[0].content,
      'This is your daily command centre. The date always follows Indian time (Asia/Kolkata), so your day resets at midnight IST.'
    )
    assert.strictEqual(TODAY_TOUR_STEPS[0].targetId, 'tour-banner')
    assert.strictEqual(TODAY_TOUR_STEPS[0].side, 'bottom')

    // Step 2: Your study targets
    assert.strictEqual(TODAY_TOUR_STEPS[1].id, 'targets')
    assert.strictEqual(TODAY_TOUR_STEPS[1].title, 'Your study targets')
    assert.strictEqual(
      TODAY_TOUR_STEPS[1].content,
      'The rings compare the hours you have logged for Current Affairs, Answer Writing and Revision with what you planned for today.'
    )
    assert.strictEqual(TODAY_TOUR_STEPS[1].targetId, 'tour-targets')
    assert.strictEqual(TODAY_TOUR_STEPS[1].side, 'bottom')

    // Step 3: Adjust your plan
    assert.strictEqual(TODAY_TOUR_STEPS[2].id, 'allocation')
    assert.strictEqual(TODAY_TOUR_STEPS[2].title, 'Adjust your plan')
    assert.strictEqual(
      TODAY_TOUR_STEPS[2].content,
      'Your targets depend on how many class hours you attend. Tap Time allocation to change the study hours for each class tier.'
    )
    assert.strictEqual(TODAY_TOUR_STEPS[2].targetId, 'tour-allocation')
    assert.strictEqual(TODAY_TOUR_STEPS[2].side, 'bottom')

    // Step 4: Jump to your work
    assert.strictEqual(TODAY_TOUR_STEPS[3].id, 'summary')
    assert.strictEqual(TODAY_TOUR_STEPS[3].title, 'Jump to your work')
    assert.strictEqual(
      TODAY_TOUR_STEPS[3].content,
      "Tap a card to go straight to Revise (what's due for review), Classes (your timetable) or Focus (the study timer)."
    )
    assert.strictEqual(TODAY_TOUR_STEPS[3].targetId, 'tour-summary')
    assert.strictEqual(TODAY_TOUR_STEPS[3].side, 'top')

    // Step 5: Today's classes
    assert.strictEqual(TODAY_TOUR_STEPS[4].id, 'classes')
    assert.strictEqual(TODAY_TOUR_STEPS[4].title, "Today's classes")
    assert.strictEqual(
      TODAY_TOUR_STEPS[4].content,
      'Set each class to Attended, Missed, Watch again or Cancelled. Attended classes count towards today\'s hours, and the venue shows where to go.'
    )
    assert.strictEqual(TODAY_TOUR_STEPS[4].targetId, 'tour-classes')
    assert.strictEqual(TODAY_TOUR_STEPS[4].side, 'top')

    // Step 6: Today's to-dos
    assert.strictEqual(TODAY_TOUR_STEPS[5].id, 'todos')
    assert.strictEqual(TODAY_TOUR_STEPS[5].title, "Today's to-dos")
    assert.strictEqual(
      TODAY_TOUR_STEPS[5].content,
      'Your list combines your own tasks, syllabus revisions due today and exam topics. Tick an item when it\'s done.'
    )
    assert.strictEqual(TODAY_TOUR_STEPS[5].targetId, 'tour-todos')
    assert.strictEqual(TODAY_TOUR_STEPS[5].side, 'top')

    // Step 7: Add to your list
    assert.strictEqual(TODAY_TOUR_STEPS[6].id, 'todo-button')
    assert.strictEqual(TODAY_TOUR_STEPS[6].title, 'Add to your list')
    assert.strictEqual(
      TODAY_TOUR_STEPS[6].content,
      "Use this button to add several syllabus subtopics or exam topics at once. Items already on today's list are skipped, so you won't get duplicates."
    )
    assert.strictEqual(TODAY_TOUR_STEPS[6].targetId, 'tour-todo-button')
    assert.strictEqual(TODAY_TOUR_STEPS[6].side, 'left')
    assert.strictEqual(TODAY_TOUR_STEPS[6].pointerRadius, 999)

    // Step 8: Support Revizora (optional)
    assert.strictEqual(TODAY_TOUR_STEPS[7].id, 'coffee')
    assert.strictEqual(TODAY_TOUR_STEPS[7].title, 'Support Revizora')
    assert.strictEqual(
      TODAY_TOUR_STEPS[7].content,
      'If Revizora helps your preparation, you can support its development here.'
    )
    assert.strictEqual(TODAY_TOUR_STEPS[7].targetId, 'tour-coffee')
    assert.strictEqual(TODAY_TOUR_STEPS[7].side, 'right')
    assert.strictEqual(TODAY_TOUR_STEPS[7].optional, true)

    // Step 9: You're all set (no target, centred card)
    assert.strictEqual(TODAY_TOUR_STEPS[8].id, 'all-set')
    assert.strictEqual(TODAY_TOUR_STEPS[8].title, "You're all set")
    assert.strictEqual(
      TODAY_TOUR_STEPS[8].content,
      'Start with your first class or your first to-do. You can replay this tour any time from Settings.'
    )
    assert.strictEqual(TODAY_TOUR_STEPS[8].targetId, undefined)
  })

  it('2. verifies localStorage storage key matches revizora_tour_today_v2', () => {
    assert.strictEqual(TOUR_STORAGE_KEY, 'revizora_tour_today_v2')
  })

  it('3. verifies today-view.tsx includes all required target IDs', () => {
    const todayPath = path.join(
      process.cwd(),
      'src/components/features/today/today-view.tsx'
    )
    const content = fs.readFileSync(todayPath, 'utf8')

    assert.ok(content.includes('id="tour-banner"'), 'must have tour-banner')
    assert.ok(content.includes('id="tour-targets"'), 'must have tour-targets')
    assert.ok(
      content.includes('id="tour-allocation"'),
      'must have tour-allocation'
    )
    assert.ok(content.includes('id="tour-summary"'), 'must have tour-summary')
    assert.ok(content.includes('id="tour-classes"'), 'must have tour-classes')
    assert.ok(content.includes('id="tour-todos"'), 'must have tour-todos')
  })

  it('4. verifies todo-fab.tsx preserves fixed position and has tour-todo-button id', () => {
    const todoPath = path.join(
      process.cwd(),
      'src/components/features/todos/todo-fab.tsx'
    )
    const content = fs.readFileSync(todoPath, 'utf8')

    assert.ok(
      content.includes('id="tour-todo-button"'),
      'must have id="tour-todo-button"'
    )
    assert.ok(content.includes('fixed'), 'button must retain fixed position')
    assert.ok(content.includes('bottom-20'), 'button must retain bottom-20')
    assert.ok(content.includes('lg:bottom-8'), 'button must retain lg:bottom-8')
    assert.ok(content.includes('h-[56px]'), 'button must retain h-[56px]')
  })

  it('5. verifies coffee-button.tsx has id="tour-coffee"', () => {
    const coffeePath = path.join(
      process.cwd(),
      'src/components/shared/coffee-button.tsx'
    )
    const content = fs.readFileSync(coffeePath, 'utf8')

    assert.ok(
      content.includes('id="tour-coffee"'),
      'must have id="tour-coffee"'
    )
  })

  it('6. verifies today page mounts <TodayTour />', () => {
    const todayPagePath = path.join(
      process.cwd(),
      'src/app/(app)/today/page.tsx'
    )
    const content = fs.readFileSync(todayPagePath, 'utf8')

    assert.ok(content.includes('<TodayTour />'), 'must mount <TodayTour />')
  })

  it('7. verifies Settings includes "Replay tour" action clearing localStorage flag', () => {
    const settingsPath = path.join(
      process.cwd(),
      'src/components/features/settings/settings-view.tsx'
    )
    const content = fs.readFileSync(settingsPath, 'utf8')

    assert.ok(
      content.includes('Replay tour'),
      'Settings must include "Replay tour"'
    )
    assert.ok(
      content.includes('resetTourCompletion'),
      'Settings must call resetTourCompletion'
    )
  })

  it('8. verifies TodayTour renders via createPortal and implements dialog accessibility', () => {
    const tourComponentPath = path.join(
      process.cwd(),
      'src/components/tour/today-tour.tsx'
    )
    const content = fs.readFileSync(tourComponentPath, 'utf8')

    assert.ok(
      content.includes('createPortal('),
      'TodayTour must render into createPortal'
    )
    assert.ok(
      content.includes('role="dialog"'),
      'TodayTour must have role="dialog"'
    )
    assert.ok(
      content.includes('aria-modal="true"'),
      'TodayTour must have aria-modal="true"'
    )
    assert.ok(
      content.includes('aria-labelledby='),
      'TodayTour must have accessible title labelledby'
    )
  })
})
