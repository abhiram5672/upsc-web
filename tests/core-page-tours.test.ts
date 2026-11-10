import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import {
  TOURS_CONFIG,
  getTourStorageKey,
  type CorePageKey,
} from '../src/components/tour/tours'
import {
  isTourCompleted,
  markTourCompleted,
  resetTourCompletion,
} from '../src/components/tour/use-tour'

describe('Revizora Core-Pages Guided Tour (v3)', () => {
  const corePages: CorePageKey[] = [
    'today',
    'revise',
    'focus',
    'syllabus',
    'classes',
    'settings',
    'groups',
  ]

  it('1. verifies all 7 core pages have exactly 3 steps configured with exact titles and texts', () => {
    assert.strictEqual(corePages.length, 7)

    for (const page of corePages) {
      const steps = TOURS_CONFIG[page]
      assert.ok(steps, `Missing steps array for page: ${page}`)
      assert.strictEqual(
        steps.length,
        3,
        `Page ${page} must have exactly 3 steps, found ${steps.length}`
      )
      for (const step of steps) {
        assert.ok(step.id, `Step id missing in ${page}`)
        assert.ok(step.title, `Step title missing in ${page}`)
        assert.ok(step.text, `Step text missing in ${page}`)
        assert.ok(step.targetId, `Step targetId missing in ${page}`)
      }
    }

    // Verify Today page exact copy
    const today = TOURS_CONFIG.today
    assert.strictEqual(today[0].title, 'Your study time')
    assert.strictEqual(
      today[0].text,
      "These rings show the hours you've logged today against your plan. Your plan changes with the class hours you attend."
    )
    assert.strictEqual(today[0].targetId, 'tour-targets')
    assert.strictEqual(today[1].title, 'Revisions due')
    assert.strictEqual(
      today[1].text,
      'Tap this card to see what needs revising today, overdue and in the next 7 days.'
    )
    assert.strictEqual(today[1].targetId, 'tour-summary')
    assert.strictEqual(today[2].title, "Today's to-dos")
    assert.strictEqual(
      today[2].text,
      "Your list has your own tasks and the syllabus items due today. Tick each one when it's done."
    )
    assert.strictEqual(today[2].targetId, 'tour-todos')

    // Verify Revise page exact copy
    const revise = TOURS_CONFIG.revise
    assert.strictEqual(revise[0].title, 'Three queues')
    assert.strictEqual(
      revise[0].text,
      'Overdue is red and needs attention first. Due Today is what to study now. Next 7 Days is your upcoming horizon.'
    )
    assert.strictEqual(revise[0].targetId, 'tour-revise-queues')
    assert.strictEqual(revise[1].title, 'Log a revision')
    assert.strictEqual(
      revise[1].text,
      "Tap Log Revision after you've reviewed a topic. It moves to the next stage automatically. Made a mistake? Use Undo."
    )
    assert.strictEqual(revise[1].targetId, 'tour-revise-log')
    assert.strictEqual(revise[2].title, 'Set your gaps')
    assert.strictEqual(
      revise[2].text,
      'The default gaps are 1, 7 and 30 days. Change them in Settings if your method works better with other intervals.'
    )
    assert.strictEqual(revise[2].targetId, 'tour-revise-gaps')

    // Verify Focus page exact copy
    const focus = TOURS_CONFIG.focus
    assert.strictEqual(focus[0].title, 'Pick an activity')
    assert.strictEqual(
      focus[0].text,
      'Choose Current Affairs, Answer Writing or Revision. Custom names from Settings show here too.'
    )
    assert.strictEqual(focus[0].targetId, 'tour-focus-activity')
    assert.strictEqual(focus[1].title, 'Start and stop')
    assert.strictEqual(
      focus[1].text,
      'Start the timer when you begin. It keeps running if you leave the page or refresh. Stop it to save the session.'
    )
    assert.strictEqual(focus[1].targetId, 'tour-focus-timer')
    assert.strictEqual(focus[2].title, 'Your sessions')
    assert.strictEqual(
      focus[2].text,
      'Every saved session appears here. Delete any that were recorded by mistake.'
    )
    assert.strictEqual(focus[2].targetId, 'tour-focus-sessions')

    // Verify Syllabus page exact copy
    const syllabus = TOURS_CONFIG.syllabus
    assert.strictEqual(syllabus[0].title, 'Your papers')
    assert.strictEqual(
      syllabus[0].text,
      'Switch between GS 1, GS 2, GS 3, GS 4 and your Optional subject.'
    )
    assert.strictEqual(syllabus[0].targetId, 'tour-syllabus-papers')
    assert.strictEqual(syllabus[1].title, 'Subjects and topics')
    assert.strictEqual(
      syllabus[1].text,
      'Tap a subject to open its topics. Use Expand all or Collapse all to move quickly.'
    )
    assert.strictEqual(syllabus[1].targetId, 'tour-syllabus-subject')
    assert.strictEqual(syllabus[2].title, 'Tick as you go')
    assert.strictEqual(
      syllabus[2].text,
      'Tick a subtopic when you finish it. Its first revision date is set automatically.'
    )
    assert.strictEqual(syllabus[2].targetId, 'tour-syllabus-subtopics')

    // Verify Classes page exact copy
    const classes = TOURS_CONFIG.classes
    assert.strictEqual(classes[0].title, 'Upcoming classes')
    assert.strictEqual(
      classes[0].text,
      'Your next classes, earliest first. Past classes are listed below, newest first.'
    )
    assert.strictEqual(classes[0].targetId, 'tour-classes-upcoming')
    assert.strictEqual(classes[1].title, 'Mark attendance')
    assert.strictEqual(
      classes[1].text,
      'Set a class to Attended, Missed, Watch again or Cancelled. Attended classes update your study targets on the Today page.'
    )
    assert.strictEqual(classes[1].targetId, 'tour-classes-status')
    assert.strictEqual(classes[2].title, 'Add your timetable')
    assert.strictEqual(
      classes[2].text,
      'Add a class one at a time, or upload your whole timetable as a CSV or JSON file.'
    )
    assert.strictEqual(classes[2].targetId, 'tour-classes-add')

    // Verify Settings page exact copy
    const settings = TOURS_CONFIG.settings
    assert.strictEqual(settings[0].title, 'Time allocation')
    assert.strictEqual(
      settings[0].text,
      'Set how many hours you plan to study on your own for each class-hour tier. These feed your Today targets.'
    )
    assert.strictEqual(settings[0].targetId, 'tour-settings-rules')
    assert.strictEqual(settings[1].title, 'Revision gaps')
    assert.strictEqual(
      settings[1].text,
      'Enter the days between reviews, for example 1, 7, 30 for syllabus topics and 1, 2, 4, 7 for mock tests.'
    )
    assert.strictEqual(settings[1].targetId, 'tour-settings-gaps')
    assert.strictEqual(settings[2].title, 'Your labels')
    assert.strictEqual(
      settings[2].text,
      'Rename CA, AW and Rev to match your own study routine. Your labels appear across the app.'
    )
    assert.strictEqual(settings[2].targetId, 'tour-settings-labels')

    // Verify Groups page exact copy
    const groups = TOURS_CONFIG.groups
    assert.strictEqual(groups[0].title, 'Study with friends')
    assert.strictEqual(
      groups[0].text,
      "Share your group code or join a friend's group to study together."
    )
    assert.strictEqual(groups[0].targetId, 'tour-groups-code')
    assert.strictEqual(groups[1].title, "Who's studying")
    assert.strictEqual(
      groups[1].text,
      "See which members are studying right now and what subject they're on."
    )
    assert.strictEqual(groups[1].targetId, 'tour-groups-studying')
    assert.strictEqual(groups[2].title, 'Leaderboard')
    assert.strictEqual(
      groups[2].text,
      'Compare your study hours with the group for today, this week or this month.'
    )
    assert.strictEqual(groups[2].targetId, 'tour-groups-leaderboard')
  })

  it('2. verifies storage keys adhere to revizora_tour_v3_<page> specification', () => {
    for (const page of corePages) {
      assert.strictEqual(getTourStorageKey(page), `revizora_tour_v3_${page}`)
    }
  })

  it('3. verifies tour completion functions safely handle environments with mock localStorage', () => {
    const store: Record<string, string> = {}
    ;(globalThis as unknown as { localStorage: Storage }).localStorage = {
      length: 0,
      key: () => null,
      getItem: (k: string) => store[k] || null,
      setItem: (k: string, v: string) => {
        store[k] = v
      },
      removeItem: (k: string) => {
        delete store[k]
      },
      clear: () => {
        for (const k in store) delete store[k]
      },
    }

    assert.strictEqual(isTourCompleted('revise'), false)
    markTourCompleted('revise')
    assert.strictEqual(isTourCompleted('revise'), true)
    assert.strictEqual(store['revizora_tour_v3_revise'], '1')
    resetTourCompletion('revise')
    assert.strictEqual(isTourCompleted('revise'), false)
  })

  it('4. verifies target IDs exist in component source code across all core pages', () => {
    const checkFileContains = (relPath: string, id: string) => {
      const fullPath = path.resolve(process.cwd(), relPath)
      const content = fs.readFileSync(fullPath, 'utf8')
      assert.ok(
        content.includes(`"${id}"`) || content.includes(`'${id}'`),
        `Expected ${relPath} to define target ID "${id}"`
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
    checkFileContains('src/components/features/syllabus/syllabus-view.tsx', 'tour-syllabus-subject')
    checkFileContains('src/components/features/syllabus/topic-card.tsx', 'tour-syllabus-subtopics')

    // Classes
    checkFileContains('src/components/features/classes/classes-view.tsx', 'tour-classes-upcoming')
    checkFileContains('src/components/features/classes/classes-view.tsx', 'tour-classes-status')
    checkFileContains('src/components/features/classes/classes-view.tsx', 'tour-classes-add')

    // Settings
    checkFileContains('src/components/features/settings/settings-view.tsx', 'tour-settings-rules')
    checkFileContains('src/components/features/settings/settings-view.tsx', 'tour-settings-gaps')
    checkFileContains('src/components/features/settings/settings-view.tsx', 'tour-settings-labels')

    // Groups
    checkFileContains('src/components/features/groups/groups-view.tsx', 'tour-groups-code')
    checkFileContains('src/components/features/groups/group-detail-view.tsx', 'tour-groups-code')
    checkFileContains('src/components/features/groups/group-detail-view.tsx', 'tour-groups-studying')
    checkFileContains('src/components/features/groups/group-detail-view.tsx', 'tour-groups-leaderboard')
  })

  it('5. verifies the tour layer uses SVG mask and single blur overlay, and never animates top/left/width/height', () => {
    const coreTourCode = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/tour/core-tour.tsx'),
      'utf8'
    )

    // Mask with SVG
    assert.ok(coreTourCode.includes('<mask id={maskId}'), 'Must define SVG mask')
    assert.ok(coreTourCode.includes('mask: `url(#${maskId})`'), 'Overlay must use mask URL')
    assert.ok(coreTourCode.includes('WebkitMask: `url(#${maskId})`'), 'Overlay must use WebkitMask URL')

    // Blur(6px) and dim in one layer
    assert.ok(coreTourCode.includes("backdropFilter: 'blur(6px)'"), 'Must use blur(6px)')
    assert.ok(coreTourCode.includes("backgroundColor: 'rgba(0, 0, 0, 0.45)'"), 'Must use rgba(0, 0, 0, 0.45)')

    // 2px pulsing highlight ring with CSS animation
    assert.ok(coreTourCode.includes('@keyframes tour-ring-pulse'), 'Must define tour-ring-pulse keyframe')
    assert.ok(coreTourCode.includes('tour-ring-pulse 2s'), 'Must use CSS opacity animation for ring')
    assert.ok(coreTourCode.includes('boxShadow: `0 0 0 2px'), 'Must have 2px accent ring')

    // No transitions on layout properties
    assert.ok(!coreTourCode.includes('transition: top'), 'Must not animate top')
    assert.ok(!coreTourCode.includes('transition: left'), 'Must not animate left')
    assert.ok(!coreTourCode.includes('transition: width'), 'Must not animate width')
    assert.ok(!coreTourCode.includes('transition: height'), 'Must not animate height')

    // Keyboard & Accessibility
    assert.ok(coreTourCode.includes('role="dialog"'), 'Must have dialog role')
    assert.ok(coreTourCode.includes('aria-modal="false"'), 'Must have aria-modal="false"')
    assert.ok(coreTourCode.includes('aria-labelledby="tour-dialog-title"'), 'Must reference dialog title')
  })

  it('6. verifies Settings view includes Guided tours section with Replay buttons for all 7 pages', () => {
    const settingsCode = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/features/settings/settings-view.tsx'),
      'utf8'
    )

    assert.ok(settingsCode.includes('Guided tours'), 'Must have Guided tours title')
    for (const page of corePages) {
      assert.ok(
        settingsCode.includes(`'${page}'`),
        `Settings must include replay configuration for '${page}'`
      )
    }
    assert.ok(settingsCode.includes('?tour=1'), 'Replay buttons must navigate with ?tour=1')
  })
})
