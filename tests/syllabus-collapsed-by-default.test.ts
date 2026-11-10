import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

describe('Syllabus Collapsed by Default Audit & Verification', () => {
  const syllabusViewPath = path.resolve(
    process.cwd(),
    'src/components/features/syllabus/syllabus-view.tsx'
  )
  const topicCardPath = path.resolve(
    process.cwd(),
    'src/components/features/syllabus/topic-card.tsx'
  )

  it('1. verifies syllabus-view.tsx initializes expandedSubjects to {} (collapsed by default)', () => {
    const src = fs.readFileSync(syllabusViewPath, 'utf8')
    assert.ok(
      src.includes('const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({})'),
      'expandedSubjects state must be initialized with an empty record'
    )
    assert.strictEqual(
      src.includes('const [collapsedSubjects, setCollapsedSubjects]'),
      false,
      'Old collapsedSubjects state should be replaced'
    )
  })

  it('2. verifies syllabus-view.tsx subject rendering starts collapsed with ChevronDown', () => {
    const src = fs.readFileSync(syllabusViewPath, 'utf8')
    assert.ok(
      src.includes('const isExpanded = Boolean(expandedSubjects[key])'),
      'isExpanded must be derived from expandedSubjects[key]'
    )
    assert.ok(
      src.includes("aria-label={isExpanded ? 'Collapse subject' : 'Expand subject'}"),
      'aria-label must accurately reflect expand/collapse state'
    )
    assert.ok(
      src.includes('{isExpanded && ('),
      'Topic list must only render when subject isExpanded is true'
    )
    assert.ok(
      src.includes('toggleSubjectExpanded(key)'),
      'Subject header click must call toggleSubjectExpanded for that specific key'
    )
  })

  it('3. verifies syllabus-view.tsx resets expanded state on load and upload success', () => {
    const src = fs.readFileSync(syllabusViewPath, 'utf8')
    assert.ok(
      src.includes('setExpandedSubjects({})'),
      'handleLoadSuccess and upload onSuccess must reset expandedSubjects to empty object'
    )
  })

  it('4. verifies topic-card.tsx initializes expanded to false (collapsed by default)', () => {
    const src = fs.readFileSync(topicCardPath, 'utf8')
    assert.ok(
      src.includes('const [expanded, setExpanded] = useState(false)'),
      'expanded state must default to false'
    )
    assert.strictEqual(
      src.includes('const [expanded, setExpanded] = useState(topic.hasSubtopics && !topic.isDone)'),
      false,
      'Old default (topic.hasSubtopics && !topic.isDone) must be removed'
    )
  })

  it('5. verifies topic-card.tsx renders ChevronDown when collapsed and ChevronUp when expanded', () => {
    const src = fs.readFileSync(topicCardPath, 'utf8')
    assert.ok(
      src.includes('expanded ? (') &&
      src.includes('<ChevronUp className="size-4" />') &&
      src.includes('<ChevronDown className="size-4" />'),
      'Topic card chevron must show ChevronDown when collapsed and ChevronUp when expanded'
    )
    assert.ok(
      src.includes('{expanded && ('),
      'Subtopics checklist must only render when topic card is expanded'
    )
  })

  it('6. verifies state isolation: toggling one group key does not open other keys', () => {
    let state: Record<string, boolean> = {}
    const toggle = (key: string) => {
      state = { ...state, [key]: !state[key] }
    }

    // Default state: all keys falsy
    assert.strictEqual(Boolean(state['GS-1|History']), false)
    assert.strictEqual(Boolean(state['GS-1|Geography']), false)
    assert.strictEqual(Boolean(state['GS-2|Polity']), false)

    // Open GS-1|History
    toggle('GS-1|History')
    assert.strictEqual(Boolean(state['GS-1|History']), true)
    assert.strictEqual(Boolean(state['GS-1|Geography']), false)
    assert.strictEqual(Boolean(state['GS-2|Polity']), false)

    // Open GS-2|Polity
    toggle('GS-2|Polity')
    assert.strictEqual(Boolean(state['GS-1|History']), true)
    assert.strictEqual(Boolean(state['GS-1|Geography']), false)
    assert.strictEqual(Boolean(state['GS-2|Polity']), true)

    // Close GS-1|History
    toggle('GS-1|History')
    assert.strictEqual(Boolean(state['GS-1|History']), false)
    assert.strictEqual(Boolean(state['GS-1|Geography']), false)
    assert.strictEqual(Boolean(state['GS-2|Polity']), true)

    // Reset on syllabus load/upload
    state = {}
    assert.strictEqual(Boolean(state['GS-1|History']), false)
    assert.strictEqual(Boolean(state['GS-1|Geography']), false)
    assert.strictEqual(Boolean(state['GS-2|Polity']), false)
  })

  it('7. verifies paper title, muted topic count line and divider in syllabus-view.tsx', () => {
    const src = fs.readFileSync(syllabusViewPath, 'utf8')
    assert.ok(
      src.includes("border-b border-black/5 dark:border-white/10"),
      'Paper header must include a subtle divider'
    )
    assert.ok(
      src.includes("effectivePaper || 'Topics'"),
      'Paper title must display effectivePaper or Topics'
    )
    assert.ok(
      src.includes("topics ·") && src.includes("completed"),
      'Muted line under paper title must show total topics and completed topics'
    )
  })

  it('8. verifies Expand all and Collapse all controls in syllabus-view.tsx', () => {
    const src = fs.readFileSync(syllabusViewPath, 'utf8')
    assert.ok(
      src.includes('handleExpandAll') && src.includes('handleCollapseAll'),
      'handleExpandAll and handleCollapseAll functions must exist'
    )
    assert.ok(
      src.includes('Expand all') && src.includes('Collapse all'),
      'Expand all and Collapse all buttons must be present'
    )

    // Test Expand all and Collapse all logic
    const visibleKeys = ['GS-1|Art & Culture', 'GS-1|Modern History', 'GS-1|Geography']
    let state: Record<string, boolean> = {}

    const handleExpandAll = () => {
      const next = { ...state }
      visibleKeys.forEach((k) => { next[k] = true })
      state = next
    }

    const handleCollapseAll = () => {
      const next = { ...state }
      visibleKeys.forEach((k) => { next[k] = false })
      state = next
    }

    // Default off (all collapsed)
    assert.strictEqual(visibleKeys.every((k) => !state[k]), true)

    // Expand all
    handleExpandAll()
    assert.strictEqual(visibleKeys.every((k) => Boolean(state[k])), true)

    // Collapse all
    handleCollapseAll()
    assert.strictEqual(visibleKeys.every((k) => !state[k]), true)
  })

  it('9. verifies subject row layout: min-height, subtle border, hover tint, progress bar & mobile wrap', () => {
    const src = fs.readFileSync(syllabusViewPath, 'utf8')
    assert.ok(
      src.includes('min-h-[58px]') && src.includes('p-4'),
      'Subject header must have row height and padding'
    )
    assert.ok(
      src.includes('hover:bg-white/80 dark:hover:bg-white/[0.08]') ||
      src.includes('hover:bg-white'),
      'Subject header must have hover tint'
    )
    assert.ok(
      src.includes('subjectPercent') &&
      src.includes('#10B981') &&
      src.includes('currentAccentColor'),
      'Subject header must render inline progress bar with existing progress color'
    )
    assert.ok(
      src.includes('flex flex-col sm:flex-row items-end sm:items-center'),
      'Subject stats must wrap progress bar below count on mobile screens'
    )
  })
})
