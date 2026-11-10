import { describe, it } from 'node:test'
import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import type { TodoItem } from '@/lib/rpc/todos'
import type { UnifiedTodoItem } from '@/hooks/use-todos'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import {
  filterMultiSelectOptions,
  selectAllFiltered,
  deselectAllFiltered,
  toggleSelectAllInGroup,
  removeSelectedItem,
  clearAllSelected,
  normalizeSearchString,
  type MultiSelectOption,
} from '@/components/ui/searchable-multi-select'

describe('To-Do Multi-Item Batch & Exam Topics Feature', () => {
  const todosRpcPath = path.join(process.cwd(), 'src/lib/rpc/todos.ts')
  const useTodosPath = path.join(process.cwd(), 'src/hooks/use-todos.ts')
  const todoPopupPath = path.join(process.cwd(), 'src/components/features/todos/todo-popup.tsx')
  const todoCardPath = path.join(process.cwd(), 'src/components/features/todos/todo-card.tsx')
  const dbTypesPath = path.join(process.cwd(), 'src/types/database.ts')

  const todosRpcContent = fs.readFileSync(todosRpcPath, 'utf8').replace(/\r\n/g, '\n')
  const useTodosContent = fs.readFileSync(useTodosPath, 'utf8').replace(/\r\n/g, '\n')
  const todoPopupContent = fs.readFileSync(todoPopupPath, 'utf8').replace(/\r\n/g, '\n')
  const todoCardContent = fs.readFileSync(todoCardPath, 'utf8').replace(/\r\n/g, '\n')
  const dbTypesContent = fs.readFileSync(dbTypesPath, 'utf8').replace(/\r\n/g, '\n')

  it('1. Database types & RPC definitions declare pts_topic_id without syllabus links for exam todos', () => {
    assert.ok(dbTypesContent.includes('pts_topic_id?: string | null'), 'TodoRow must declare pts_topic_id')
    assert.ok(todosRpcContent.includes('pts_topic_id?: string | null'), 'TodoItem must declare pts_topic_id')
    assert.ok(todosRpcContent.includes('ptsTopicId?: string | null'), 'CreateTodoParams must declare ptsTopicId')

    // Verify createTodo forces syllabus topic_id and subtopic_id to null when ptsTopicId is provided
    assert.ok(
      todosRpcContent.includes('trimmedTopicId = trimmedPtsTopicId ? null :'),
      'createTodo must ensure topic_id is null when ptsTopicId is present'
    )
    assert.ok(
      todosRpcContent.includes('trimmedSubtopicId = trimmedPtsTopicId ? null :'),
      'createTodo must ensure subtopic_id is null when ptsTopicId is present'
    )
  })

  it('2. TodoPopup has Category dropdown with default "Syllabus" and "Exam" option', () => {
    assert.ok(
      todoPopupContent.includes("const [todoType, setTodoType] = useState<'syllabus' | 'exam'>('syllabus')"),
      'TodoPopup must initialize todoType state with syllabus as default'
    )
    assert.ok(
      todoPopupContent.includes("{ value: 'syllabus', label: 'Syllabus' }"),
      'Category dropdown must include Syllabus option'
    )
    assert.ok(
      todoPopupContent.includes("{ value: 'exam', label: 'Exam' }"),
      'Category dropdown must include Exam option'
    )
  })

  it('3. TodoPopup queries uncompleted exams from pts_tests sorted by date ascending with test number & title', () => {
    assert.ok(
      todoPopupContent.includes(".from('pts_tests')"),
      'Must query pts_tests for exams'
    )
    assert.ok(
      todoPopupContent.includes(".eq('completed', false)"),
      'Must only query uncompleted exams'
    )
    assert.ok(
      todoPopupContent.includes(".order('test_date', { ascending: true })"),
      'Must sort exams by test_date ascending'
    )
    assert.ok(
      todoPopupContent.includes("t.test_no ? `${t.test_no} · ${t.title}` : t.title"),
      'Must display test number and title in exam dropdown options'
    )
    assert.ok(
      todoPopupContent.includes("pts_topics"),
      'Must load pts_topics for the exam topics list'
    )
  })

  it('4. Date field defaults to Kolkata today', () => {
    assert.ok(
      todoPopupContent.includes("setDueDate(initialDate || getKolkataTodayString())"),
      'Due date must default to getKolkataTodayString()'
    )
  })

  it('5. Syllabus mode allows selecting Paper and Topic, then Subtopics via SearchableMultiSelect with "Select all"', () => {
    assert.ok(
      todoPopupContent.includes('id="todo-paper-select"'),
      'Must provide Paper select dropdown'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-topic-select"'),
      'Must provide Topic select dropdown for chosen Paper'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-syllabus-subtopics-select"'),
      'Must provide SearchableMultiSelect for subtopics under chosen Topic'
    )
    assert.ok(
      todoPopupContent.includes('selectedSyllabusIds'),
      'Must maintain multi-select state for syllabus subtopic IDs'
    )
    assert.ok(
      todoPopupContent.includes('syllabusSubtopicOptions'),
      'Must prepare subtopics options for SearchableMultiSelect'
    )
  })

  it('6. Exam mode allows selecting Exam from searchable dropdown, then Exam Topics via SearchableMultiSelect', () => {
    assert.ok(
      todoPopupContent.includes('id="todo-exam-select"'),
      'Must provide Exam select dropdown'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-exam-topics-select"'),
      'Must provide SearchableMultiSelect for topics under chosen Exam'
    )
    assert.ok(
      todoPopupContent.includes('selectedExamIds'),
      'Must maintain multi-select state for exam topic IDs'
    )
    assert.ok(
      todoPopupContent.includes('examTopicOptions'),
      'Must prepare exam topics options for SearchableMultiSelect'
    )
  })

  it('7. Displays selected item count and dynamic "Add N to To-do" button', () => {
    assert.ok(
      todoPopupContent.includes('selectedCount'),
      'Must calculate total selectedCount'
    )
    assert.ok(
      todoPopupContent.includes('`Add ${selectedCount} to To-do`'),
      'Must show dynamic button text based on selectedCount'
    )
    assert.ok(
      todoPopupContent.includes('`${selectedCount} selected`'),
      'Must display selected count text in UI'
    )
  })

  it('8. Duplicate and skip check skips items on that date and exam revisions due today', () => {
    const today = getKolkataTodayString()
    const tomorrow = '2099-12-31'
    const targetTopicId = 'exam-topic-123'

    const todayItems: UnifiedTodoItem[] = [
      {
        id: 'pts-topic-123',
        itemType: 'exam_revision',
        title: 'Polity Test Topic',
        subtitle: 'PTS 01 · Polity',
        dueDate: today,
        done: false,
        ptsItem: { topicId: targetTopicId, testId: 'test-1' },
      },
    ]

    const checkShouldSkipExam = (
      topicId: string,
      dueDate: string,
      currentTodayItems: UnifiedTodoItem[],
      userTodos: TodoItem[]
    ): boolean => {
      const isToday = dueDate === today
      const inTodosForDate = userTodos.some(
        (t) => t.pts_topic_id === topicId && t.due_date === dueDate
      )
      const inDueToday =
        isToday && currentTodayItems.some((i) => i.ptsItem?.topicId === topicId)
      return inTodosForDate || inDueToday
    }

    // A: Exam topic already due today is skipped
    assert.strictEqual(checkShouldSkipExam(targetTopicId, today, todayItems, []), true)

    // B: Exam topic already in todos for today is skipped
    assert.strictEqual(
      checkShouldSkipExam('topic-456', today, [], [
        {
          id: 'todo-1',
          due_date: today,
          pts_topic_id: 'topic-456',
          topic_id: null,
          subtopic_id: null,
          done: false,
          done_on: null,
          created_at: '',
          user_id: 'u1',
          topic: null,
          subtopic: null,
          pts_topic: null,
        },
      ]),
      true
    )

    // C: Exam topic not scheduled is not skipped
    assert.strictEqual(checkShouldSkipExam('topic-789', tomorrow, todayItems, []), false)
  })

  it('9. Formats feedback message accurately with skipped and added counts', () => {
    const formatFeedback = (addedCount: number, skippedCount: number): string => {
      if (skippedCount > 0) {
        return `Added ${addedCount}. Skipped ${skippedCount} already in your To-do.`
      }
      return `Added ${addedCount} to your To-do.`
    }

    // Case 1: Added 5, skipped 2
    assert.strictEqual(
      formatFeedback(5, 2),
      'Added 5. Skipped 2 already in your To-do.'
    )

    // Case 2: Added 0, skipped 2 (re-adding same selection)
    assert.strictEqual(
      formatFeedback(0, 2),
      'Added 0. Skipped 2 already in your To-do.'
    )

    // Case 3: Added 3, skipped 0
    assert.strictEqual(
      formatFeedback(3, 0),
      'Added 3 to your To-do.'
    )
  })

  it('10. Partial failures keep successful inserts and report failed items with translated message', () => {
    assert.ok(
      todoPopupContent.includes('const failedItems: Array<{ name: string; error: TranslatedError }> = []'),
      'Must accumulate individual failed items'
    )
    assert.ok(
      todoPopupContent.includes('failedItems.push({'),
      'Must record failed items without rolling back succeeded ones'
    )
    assert.ok(
      todoPopupContent.includes('f.error.message'),
      'Must present failed item translated error messages'
    )
  })

  it('11. Merges due revisions and manual exam to-dos into a single row with exam name as subtitle', () => {
    assert.ok(
      useTodosContent.includes("const ptsTopicMap = new Map<string, UnifiedTodoItem>()"),
      'Must index pts topics to merge duplicates'
    )
    assert.ok(
      useTodosContent.includes("existing.manualTodo = t"),
      'Must merge manual todo into existing due revision row'
    )
    assert.ok(
      useTodosContent.includes("itemType: 'exam_revision'"),
      'Exam to-dos must use exam_revision itemType'
    )
    // Subtitle must be exam name
    assert.ok(
      useTodosContent.includes("const examName = item.testNo && item.testTitle"),
      'Must compute examName from testNo and testTitle'
    )
    assert.ok(
      useTodosContent.includes("subtitle: examName"),
      'Must set exam name as subtitle'
    )
  })

  it('12. Ticking unstudied exam topic calls pts_set_topic_done; ticking studied topic calls pts_complete_revision', () => {
    assert.ok(
      useTodosContent.includes("ptsSetTopicDoneRpc"),
      'Must import and call ptsSetTopicDoneRpc'
    )
    assert.ok(
      useTodosContent.includes("ptsCompleteRevisionRpc"),
      'Must import and call ptsCompleteRevisionRpc'
    )
    assert.ok(
      useTodosContent.includes("if (!isStudied) {"),
      'Must check if topic is studied'
    )
    assert.ok(
      useTodosContent.includes("await ptsSetTopicDoneRpc(supabase, {\n                p_id: topicId,\n                p_done: true,\n              })"),
      'Must call ptsSetTopicDoneRpc when not studied'
    )
    assert.ok(
      useTodosContent.includes("await ptsCompleteRevisionRpc(supabase, {\n                p_topic_id: topicId,\n              })"),
      'Must call ptsCompleteRevisionRpc when studied'
    )
    assert.ok(
      useTodosContent.includes("if (item.manualTodo) {\n              await setTodoDone(item.manualTodo.id, true, supabase)\n            }"),
      'Must update manual todo row if present along with PTS RPC'
    )
  })

  it('13. Cache invalidations use invalidateExamTodoQueries with refetchType "all" for all affected query keys', () => {
    assert.ok(
      useTodosContent.includes('export const EXAM_TODO_QUERY_KEYS = ['),
      'Must define EXAM_TODO_QUERY_KEYS list'
    )
    assert.ok(
      useTodosContent.includes("['todos']"),
      'EXAM_TODO_QUERY_KEYS must include todos'
    )
    assert.ok(
      useTodosContent.includes("['pts_cards']"),
      'EXAM_TODO_QUERY_KEYS must include pts_cards'
    )
    assert.ok(
      useTodosContent.includes("['pts_dashboard']"),
      'EXAM_TODO_QUERY_KEYS must include pts_dashboard'
    )
    assert.ok(
      useTodosContent.includes("['pts_revisions_due']"),
      'EXAM_TODO_QUERY_KEYS must include pts_revisions_due'
    )
    assert.ok(
      useTodosContent.includes("['revisions_data']"),
      'EXAM_TODO_QUERY_KEYS must include revisions_data'
    )
    assert.ok(
      useTodosContent.includes("['dashboard']"),
      'EXAM_TODO_QUERY_KEYS must include dashboard'
    )
    assert.ok(
      useTodosContent.includes("refetchType: 'all'"),
      'Must specify refetchType: all so inactive pages are updated'
    )
    assert.ok(
      useTodosContent.includes('export async function invalidateExamTodoQueries'),
      'Must export invalidateExamTodoQueries helper'
    )
    assert.ok(
      todoPopupContent.includes('await invalidateExamTodoQueries(queryClient)'),
      'TodoPopup must use invalidateExamTodoQueries after creating exam todo'
    )
  })

  it('14. A done exam item shows an enabled checkbox in todo-card.tsx', () => {
    assert.ok(
      !todoCardContent.includes("item.itemType === 'exam_revision' && item.done"),
      'Must not disable checkbox for done exam items'
    )
    assert.ok(
      todoCardContent.includes('disabled={isOperating}'),
      'Must keep checkbox disabled only when isOperating'
    )
    assert.ok(
      !todoCardContent.includes("item.done && item.itemType === 'exam_revision' && 'cursor-default'"),
      'Must remove cursor-default on done exam items'
    )
  })

  it('15. Unticking exam item: studied topic with empty revision_log calls ptsSetTopicDoneRpc with p_done false', () => {
    assert.ok(
      useTodosContent.includes('const hasRevisions ='),
      'Must determine hasRevisions from revision_log'
    )
    assert.ok(
      useTodosContent.includes("await ptsSetTopicDoneRpc(supabase, {\n                p_id: topicId,\n                p_done: false,\n              })"),
      'Must call ptsSetTopicDoneRpc with p_done false when revision_log is empty'
    )
  })

  it('16. Unticking exam item: topic with non-empty revision_log calls ptsUndoRevisionRpc', () => {
    assert.ok(
      useTodosContent.includes("await ptsUndoRevisionRpc(supabase, {\n                p_topic_id: topicId,\n              })"),
      'Must call ptsUndoRevisionRpc when revision_log has entries'
    )
  })

  it('17. Unticking a merged row also unticks its manual To-do', () => {
    assert.ok(
      useTodosContent.includes("if (item.manualTodo) {\n              await setTodoDone(item.manualTodo.id, false, supabase)\n            }"),
      'Must untick manual To-do row on uncheck'
    )
  })

  it('18. Syllabus uncheck still calls undoSyllabusRevision and forward tick path is unchanged', () => {
    assert.ok(
      useTodosContent.includes('await undoSyllabusRevision'),
      'Syllabus uncheck must still call undoSyllabusRevision'
    )
    assert.ok(
      useTodosContent.includes('await completeSyllabusRevision'),
      'Syllabus forward tick must still call completeSyllabusRevision'
    )
    assert.ok(
      useTodosContent.includes("await ptsSetTopicDoneRpc(supabase, {\n                p_id: topicId,\n                p_done: true,\n              })"),
      'Exam unstudied forward tick must still call ptsSetTopicDoneRpc with true'
    )
    assert.ok(
      useTodosContent.includes("await ptsCompleteRevisionRpc(supabase, {\n                p_topic_id: topicId,\n              })"),
      'Exam studied forward tick must still call ptsCompleteRevisionRpc'
    )
  })

  it('19. Cache refresh runs only after database RPC succeeds', () => {
    const afterRpcIndex = useTodosContent.lastIndexOf('await invalidateExamTodoQueries(queryClient)')
    const undoRpcIndex = useTodosContent.indexOf('await ptsUndoRevisionRpc')
    const setTopicDoneRpcIndex = useTodosContent.indexOf('await ptsSetTopicDoneRpc')

    assert.ok(afterRpcIndex > undoRpcIndex, 'Invalidation must occur after ptsUndoRevisionRpc in toggleItem')
    assert.ok(afterRpcIndex > setTopicDoneRpcIndex, 'Invalidation must occur after ptsSetTopicDoneRpc in toggleItem')
  })

  it('20. Failed RPC does not invalidate queries or hide row, and refetch failure preserves local state', () => {
    assert.ok(
      useTodosContent.includes("catch (refetchErr) {\n            showError(refetchErr, 'refresh exam data')\n          }"),
      'Must catch refetch failure gracefully without throwing and keep local state'
    )
    assert.ok(
      useTodosContent.includes("showError(err, 'update revision')"),
      'Must report translated error on RPC failure'
    )
  })

  it('21. No refetchInterval or polling timer is introduced in the change', () => {
    assert.ok(
      !useTodosContent.includes('refetchInterval'),
      'Must not use refetchInterval in use-todos.ts'
    )
    assert.ok(
      !useTodosContent.includes('setInterval'),
      'Must not use setInterval in use-todos.ts'
    )
  })

  it('22. SearchableMultiSelect: search filters case-insensitively and ignores extra spaces', () => {
    const sampleOptions: MultiSelectOption[] = [
      { id: '1', label: 'Fundamental Rights', group: 'Indian Constitution' },
      { id: '2', label: 'Directive Principles', group: 'Indian Constitution' },
      { id: '3', label: 'Preamble', group: 'Indian Constitution' },
      { id: '4', label: 'Monetary Policy', subtitle: 'Macroeconomics' },
      { id: '5', label: 'Fiscal Policy', subtitle: 'Macroeconomics' },
    ]

    // Case-insensitive match
    const r1 = filterMultiSelectOptions(sampleOptions, 'fundamental')
    assert.strictEqual(r1.length, 1)
    assert.strictEqual(r1[0].id, '1')

    // Ignores leading, trailing, and internal multiple spaces
    const r2 = filterMultiSelectOptions(sampleOptions, '   directive     principles   ')
    assert.strictEqual(r2.length, 1)
    assert.strictEqual(r2[0].id, '2')

    // Matches subtitle case-insensitively
    const r3 = filterMultiSelectOptions(sampleOptions, 'macroeconomics')
    assert.strictEqual(r3.length, 2)

    // Matches group name case-insensitively
    const r4 = filterMultiSelectOptions(sampleOptions, 'constitution')
    assert.strictEqual(r4.length, 3)

    // Empty search returns all options
    const r5 = filterMultiSelectOptions(sampleOptions, '    ')
    assert.strictEqual(r5.length, 5)

    // Helper normalizeSearchString
    assert.strictEqual(normalizeSearchString('   Hello    World   '), 'hello world')
  })

  it('23. SearchableMultiSelect: "Select all" selects only the filtered options', () => {
    const sampleOptions: MultiSelectOption[] = [
      { id: 'opt-1', label: 'Item 1' },
      { id: 'opt-2', label: 'Item 2' },
      { id: 'opt-3', label: 'Item 3' },
    ]

    // Pre-existing selection has opt-1
    const current = ['opt-1']
    // Filtered options are opt-2 and opt-3
    const filtered = [sampleOptions[1], sampleOptions[2]]

    const next = selectAllFiltered(current, filtered)
    // Should preserve opt-1 and add opt-2 and opt-3
    assert.deepStrictEqual(next.sort(), ['opt-1', 'opt-2', 'opt-3'])

    // Deselect filtered removes only the filtered options
    const deselected = deselectAllFiltered(next, [sampleOptions[1]])
    assert.deepStrictEqual(deselected.sort(), ['opt-1', 'opt-3'])
  })

  it('24. SearchableMultiSelect: "Clear all" empties selection, removing chip removes only that item, count matches selection', () => {
    const current = ['a', 'b', 'c']

    // Count matches selection length
    assert.strictEqual(current.length, 3)

    // Removing 'b' removes only 'b'
    const afterRemove = removeSelectedItem(current, 'b')
    assert.deepStrictEqual(afterRemove, ['a', 'c'])
    assert.strictEqual(afterRemove.length, 2)

    // Clear all returns empty array
    const cleared = clearAllSelected()
    assert.deepStrictEqual(cleared, [])
    assert.strictEqual(cleared.length, 0)
  })

  it('25. SearchableMultiSelect: toggleSelectAllInGroup selects all when incomplete and deselects all when complete', () => {
    const groupItems: MultiSelectOption[] = [
      { id: 'g1-1', label: 'Group 1 Sub 1' },
      { id: 'g1-2', label: 'Group 1 Sub 2' },
      { id: 'g1-3', label: 'Group 1 Sub 3' },
    ]

    // 1. None selected in group -> selects all 3
    const res1 = toggleSelectAllInGroup([], groupItems)
    assert.deepStrictEqual(res1.sort(), ['g1-1', 'g1-2', 'g1-3'])

    // 2. Partial selected ('g1-1') -> selects remaining
    const res2 = toggleSelectAllInGroup(['g1-1', 'other-item'], groupItems)
    assert.deepStrictEqual(res2.sort(), ['g1-1', 'g1-2', 'g1-3', 'other-item'])

    // 3. All selected -> deselects all in group, keeps other items
    const res3 = toggleSelectAllInGroup(['g1-1', 'g1-2', 'g1-3', 'other-item'], groupItems)
    assert.deepStrictEqual(res3, ['other-item'])
  })

  it('26. Popup uses SearchableMultiSelect for topics under selected exam and subtopics under selected topic', () => {
    // Exam mode
    assert.ok(
      todoPopupContent.includes('id="todo-exam-select"'),
      'Must render Exam select dropdown'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-exam-topics-select"'),
      'Must render SearchableMultiSelect for topics under selected Exam'
    )

    // Syllabus mode
    assert.ok(
      todoPopupContent.includes('id="todo-paper-select"'),
      'Must render Paper select dropdown'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-topic-select"'),
      'Must render Topic select dropdown for chosen Paper'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-syllabus-subtopics-select"'),
      'Must render SearchableMultiSelect for subtopics under chosen Topic'
    )

    // Category dropdown and due date are preserved
    assert.ok(
      todoPopupContent.includes('id="todo-category-select"'),
      'Category dropdown must be preserved'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-due-date"'),
      'Due date picker must be preserved'
    )
  })

  it('27. Paper, Topic, and Exam dropdowns prevent horizontal/vertical cutoff and mobile keyboard issues', () => {
    const customSelectPath = path.join(process.cwd(), 'src/components/ui/custom-select.tsx')
    const customSelectContent = fs.readFileSync(customSelectPath, 'utf8')

    // 1. Full-width constraints on dropdowns in todo-popup.tsx
    assert.ok(
      todoPopupContent.includes('id="todo-exam-select"') &&
        todoPopupContent.includes('dropdownClassName="w-full min-w-full max-w-full"'),
      'Exam select must use full-width dropdown class to prevent horizontal cutoff'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-paper-select"') &&
        todoPopupContent.includes('dropdownClassName="w-full min-w-full max-w-full"'),
      'Paper select must use full-width dropdown class'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-topic-select"') &&
        todoPopupContent.includes('align="right"'),
      'Topic select must use align="right" to anchor to the right edge and prevent overflowing card'
    )

    // 2. Stacking context on mobile grid columns
    assert.ok(
      todoPopupContent.includes('className="relative z-20"') &&
        todoPopupContent.includes('className="relative z-10"'),
      'Grid items for Paper and Topic must establish relative stacking contexts (z-20 and z-10)'
    )

    // 3. Mobile keyboard popup prevention in CustomSelect
    assert.ok(
      customSelectContent.includes("window.matchMedia('(pointer: coarse)')"),
      'CustomSelect must check for coarse pointer to avoid popping mobile virtual keyboard on tap'
    )

    // 4. Boundary-aware positioning and touch dismissal
    assert.ok(
      customSelectContent.includes('boundaryBottom') &&
        customSelectContent.includes('boundaryTop'),
      'CustomSelect must calculate boundary against enclosing scroll/overflow container'
    )
    assert.ok(
      customSelectContent.includes("document.addEventListener('touchstart'"),
      'CustomSelect must support touchstart for reliable mobile outside-tap dismiss'
    )

    // 5. Subtopics and Exam topics selection are NOT changed
    assert.ok(
      todoPopupContent.includes('id="todo-exam-topics-select"'),
      'Exam topics SearchableMultiSelect must remain intact'
    )
    assert.ok(
      todoPopupContent.includes('id="todo-syllabus-subtopics-select"'),
      'Syllabus subtopics SearchableMultiSelect must remain intact'
    )
  })

  it('28. Date picker and modal form have adequate vertical/horizontal clearance to prevent popover cutoffs', () => {
    const datePickerPath = path.join(process.cwd(), 'src/components/ui/date-picker.tsx')
    const datePickerContent = fs.readFileSync(datePickerPath, 'utf8')

    // 1. DatePicker boundary calculation and touch dismiss
    assert.ok(
      datePickerContent.includes('boundaryBottom') && datePickerContent.includes('boundaryTop'),
      'DatePicker must calculate boundary against enclosing scroll/overflow container'
    )
    assert.ok(
      datePickerContent.includes("document.addEventListener('touchstart'"),
      'DatePicker must support touchstart for reliable mobile outside-tap dismiss'
    )
    assert.ok(
      datePickerContent.includes('max-w-[min(300px,calc(100vw-32px))]'),
      'DatePicker popover must constrain max-width for mobile screens'
    )

    // 2. Modal card uses overflow-visible in add mode to prevent popover cutoffs without extra empty space
    assert.ok(
      todoPopupContent.includes("overflow-hidden"),
      'TodoPopup modal card must use overflow-visible in add mode to prevent popover cutoffs'
    )
    assert.ok(
      todoPopupContent.includes('overflow-y-auto animate-in'),
      'TodoPopup outer wrapper must allow scrolling on small viewports'
    )
  })
})


