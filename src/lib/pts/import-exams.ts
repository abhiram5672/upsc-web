import { createClient } from '@/lib/supabase/client'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { PtsUploadItem } from './upload-schema'

export interface ImportPtsResult {
  tests_added: number
  topics_added: number
}

const LOCAL_STORAGE_KEY = 'upsc_pts_cards_v1'

export async function importPtsSchedule(
  items: PtsUploadItem[],
  client?: SupabaseClient
): Promise<ImportPtsResult> {
  const supabase = client ?? createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let testsAdded = 0
  let topicsAdded = 0

  if (user) {
    // 1. Fetch user's existing tests to avoid duplicates and map test numbers
    const { data: existingTests } = await supabase
      .from('pts_tests')
      .select('id, test_no, title, type')
      .eq('user_id', user.id)

    const existingTestsMap = new Map<string, { id: string; test_no: string }>()
    let maxPtsNum = 0
    let maxCsatNum = 0
    let maxArtNum = 0
    let maxCompNum = 0
    let maxMockNum = 0
    let maxOwnNum = 0

    for (const t of existingTests || []) {
      if (t.test_no) {
        existingTestsMap.set(t.test_no.toLowerCase().trim(), { id: t.id, test_no: t.test_no })
        // Track number sequences
        const match = t.test_no.match(/(\d+)$/)
        if (match) {
          const num = parseInt(match[1], 10)
          if (/^pts/i.test(t.test_no)) maxPtsNum = Math.max(maxPtsNum, num)
          else if (/^csat/i.test(t.test_no)) maxCsatNum = Math.max(maxCsatNum, num)
          else if (/^art/i.test(t.test_no)) maxArtNum = Math.max(maxArtNum, num)
          else if (/^comp/i.test(t.test_no)) maxCompNum = Math.max(maxCompNum, num)
          else if (/^mock/i.test(t.test_no)) maxMockNum = Math.max(maxMockNum, num)
          else maxOwnNum = Math.max(maxOwnNum, num)
        }
      }
      if (t.title) {
        existingTestsMap.set(`title:${t.title.toLowerCase().trim()}`, { id: t.id, test_no: t.test_no })
      }
    }

    // 2. Process each test
    for (const item of items) {
      let testId: string | null = null
      let assignedTestNo = item.test_no.trim()

      const matchByNo = assignedTestNo ? existingTestsMap.get(assignedTestNo.toLowerCase()) : null
      const matchByTitle = existingTestsMap.get(`title:${item.title.toLowerCase().trim()}`)
      const matched = matchByNo || matchByTitle

      if (matched) {
        testId = matched.id
        assignedTestNo = matched.test_no
      } else {
        // Generate test_no if missing
        if (!assignedTestNo) {
          let prefix = 'PTS'
          let counter = ++maxPtsNum
          if (item.type === 'CSAT test') {
            prefix = 'CSAT'
            counter = ++maxCsatNum
          } else if (item.type === 'Revision (ART)') {
            prefix = 'ART'
            counter = ++maxArtNum
          } else if (item.type === 'Comprehensive test') {
            prefix = 'COMP'
            counter = ++maxCompNum
          } else if (item.type === 'Mock test') {
            prefix = 'MOCK'
            counter = ++maxMockNum
          } else if (item.type === 'Own test') {
            prefix = 'X'
            counter = ++maxOwnNum
          }
          assignedTestNo = `${prefix} ${String(counter).padStart(2, '0')}`
        }

        // Insert new test into pts_tests
        const { data: newTest, error: insertTestErr } = await supabase
          .from('pts_tests')
          .insert({
            user_id: user.id,
            test_no: assignedTestNo,
            title: item.title.trim(),
            type: item.type,
            test_date: item.test_date || null,
            covers: item.covers || [],
            notes: item.notes || '',
            completed: false,
          })
          .select('id, test_no')
          .single()

        if (insertTestErr) {
          console.error('Failed to insert test:', insertTestErr)
          continue
        }

        const createdId = newTest.id
        testId = createdId
        testsAdded++
        existingTestsMap.set(assignedTestNo.toLowerCase(), { id: createdId, test_no: assignedTestNo })
        existingTestsMap.set(`title:${item.title.toLowerCase().trim()}`, { id: createdId, test_no: assignedTestNo })
      }

      // 3. Insert topics if any
      if (testId && item.topics && item.topics.length > 0) {
        // Fetch existing topics for this test to avoid unique constraint violations
        const { data: existingTopics } = await supabase
          .from('pts_topics')
          .select('label')
          .eq('test_id', testId)

        const existingLabels = new Set(
          (existingTopics || []).map((t) => t.label.trim().toLowerCase())
        )

        const newTopicsToInsert = item.topics
          .filter((t) => t.trim().length > 0 && !existingLabels.has(t.trim().toLowerCase()))
          .map((label) => ({
            test_id: testId!,
            user_id: user.id,
            label: label.trim(),
            done: false,
            revision_log: [],
          }))

        if (newTopicsToInsert.length > 0) {
          const { error: topicsErr } = await supabase
            .from('pts_topics')
            .insert(newTopicsToInsert)

          if (!topicsErr) {
            topicsAdded += newTopicsToInsert.length
          } else {
            console.error('Failed to insert topics for test:', topicsErr)
          }
        }
      }
    }

    return { tests_added: testsAdded, topics_added: topicsAdded }
  }

  // Fallback: LocalStorage mode when offline or guest
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY)
      const currentCards = raw ? JSON.parse(raw) : []
      let localTestsAdded = 0
      let localTopicsAdded = 0

      for (const item of items) {
        const testId = `pts-import-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        const testNo = item.test_no.trim() || `PTS ${String(currentCards.length + 1).padStart(2, '0')}`

        const newTopics = (item.topics || []).map((label, idx) => ({
          id: `topic-${testId}-${idx}`,
          label: label.trim(),
          done: false,
          doneOn: null,
          revisionLog: [],
          revisionStage: 0,
          totalRevisions: 4,
          nextDue: null,
          statusText: 'Not studied',
          isOverdue: false,
          isDueToday: false,
        }))

        currentCards.push({
          id: testId,
          testNo,
          title: item.title,
          type: item.type,
          testDate: item.test_date,
          startTime: null,
          endTime: null,
          covers: item.covers || [],
          notes: item.notes || '',
          score: null,
          completed: false,
          cardState: 'pending',
          topicsTotal: newTopics.length,
          topicsDone: 0,
          progress: 0,
          topics: newTopics,
        })

        localTestsAdded++
        localTopicsAdded += newTopics.length
      }

      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(currentCards))
      return { tests_added: localTestsAdded, topics_added: localTopicsAdded }
    } catch (e) {
      console.error('LocalStorage import error:', e)
    }
  }

  return { tests_added: 0, topics_added: 0 }
}
