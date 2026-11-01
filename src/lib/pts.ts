/**
 * Prelims Test Series (PTS) Types and Data Definitions
 * Corresponding to lib/models/pts_models.dart and supabase/migrations/001_pts_tables.sql
 */

export type PtsTestType =
  | 'PTS test'
  | 'CSAT test'
  | 'Revision (ART)'
  | 'Comprehensive test'
  | 'Mock test'
  | 'Own test'
  | 'PTS'
  | 'CSAT'
  | 'ART'
  | 'COMP'
  | 'MOCK'
  | 'OWN'

export type PtsCardState = 'upcoming' | 'pending' | 'completed'

export interface PtsTopic {
  id: string
  label: string
  done: boolean
  doneOn: string | null
  revisionLog: string[]
  revisionStage: number
  totalRevisions: number
  nextDue: string | null
  statusText: string
  isOverdue: boolean
  isDueToday: boolean
}

export interface PtsCard {
  id: string
  testNo: string
  title: string
  type: string
  testDate: string | null
  startTime: string | null
  endTime: string | null
  covers: string[]
  notes: string
  score: number | null
  completed: boolean
  cardState: PtsCardState
  topicsTotal: number
  topicsDone: number
  progress: number
  topics: PtsTopic[]
}

export interface PtsRevisionItem {
  topicId: string
  topicLabel: string
  testId: string
  testNo: string
  testTitle: string
  testType: string
  doneOn: string | null
  revisionStage: number
  totalRevisions: number
  nextDue: string | null
  bucket: 'overdue' | 'today' | 'next_7_days'
  daysDiff: number
}

export interface PtsDashboardSummary {
  nextTestId: string | null
  nextTestNo: string | null
  nextTestTitle: string | null
  nextTestDate: string | null
  daysToNextTest: number | null
  overdueCount: number
  dueTodayCount: number
  due7DaysCount: number
  totalTests: number
  completedTests: number
}

export const PTS_TEST_TYPES: { label: string; value: string }[] = [
  { label: 'PTS test', value: 'PTS test' },
  { label: 'CSAT test', value: 'CSAT test' },
  { label: 'Revision (ART)', value: 'Revision (ART)' },
  { label: 'Comprehensive test', value: 'Comprehensive test' },
  { label: 'Mock test', value: 'Mock test' },
  { label: 'Own test', value: 'Own test' },
]

export const DEFAULT_PTS_DASHBOARD: PtsDashboardSummary = {
  nextTestId: null,
  nextTestNo: null,
  nextTestTitle: null,
  nextTestDate: null,
  daysToNextTest: null,
  overdueCount: 0,
  dueTodayCount: 0,
  due7DaysCount: 0,
  totalTests: 0,
  completedTests: 0,
}
