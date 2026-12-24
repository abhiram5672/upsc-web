export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface MandatoryRule {
  from_hours: number
  ca: number
  aw: number
  rev: number
}

export type ClassStatus = 'Pending' | 'Attended' | 'Missed' | 'Watch again' | 'Cancelled'
export type TimeLogActivity = 'ca' | 'aw' | 'rev' | (string & {})
export type GroupRole = 'admin' | 'member'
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

// ============================================================
// Table Row Types
// ============================================================

export interface ProfileRow {
  id: string
  display_name: string
  email: string | null
  phone: string | null
  show_subject_to_groups: boolean
  time_zone: string
  avatar_id?: number | null
  optional_subject?: string | null
  created_at: string
  has_completed_tour?: boolean | null
  install_prompt_seen?: boolean | null
}

export interface SettingsRow {
  user_id: string
  late_pending_days: number
  revision_gaps: number[]
  mandatory_rules: MandatoryRule[]
  exam_date: string | null
  pts_revision_gaps: number[]
  updated_at: string
  notifications_enabled?: boolean
}

export interface TopicRow {
  id: string
  user_id: string
  paper: string
  subject: string
  topic: string
  archived: boolean
  completed_on: string | null
  revision_log: string[]
  next_due: string | null
  manual_done: boolean
  created_at: string
  updated_at: string
}

export interface SubtopicRow {
  id: string
  topic_id: string
  name: string
  done: boolean
  done_on: string | null
  created_at: string
  revision_log?: string[]
  next_due?: string | null
}

export interface ClassRow {
  id: string
  user_id: string
  class_date: string
  start_time: string
  end_time: string
  subject: string
  teacher: string | null
  venue?: string | null
  sync_to_calendar?: boolean
  status: ClassStatus
  calendar_event_id: string | null
  created_at: string
}

export interface TimeLogRow {
  id: string
  user_id: string
  log_date: string
  subject: string
  topic: string | null
  activity: TimeLogActivity
  start_time: string
  end_time: string
  created_at: string
}

export interface ActiveTimerRow {
  user_id: string
  activity: TimeLogActivity
  subject: string
  topic: string | null
  start_time: string
  updated_at: string
  paused_at?: string | null
}

export interface NcertChapterRow {
  id: string
  user_id: string
  class_level: string
  subject: string
  chapter_no: number
  topic: string | null
  done: boolean
  done_on: string | null
  created_at: string
}

export interface GroupRow {
  id: string
  name: string
  invite_code: string
  created_by: string
  created_at: string
}

export interface GroupMemberRow {
  group_id: string
  user_id: string
  role: GroupRole
  joined_at: string
}

export interface PtsTestRow {
  id: string
  user_id: string
  test_no: string
  title: string
  type: PtsTestType
  test_date: string | null
  start_time: string | null
  end_time: string | null
  covers: string[] | null
  notes: string | null
  score: number | null
  completed: boolean
  created_at: string
  updated_at: string
}

export interface PtsTopicRow {
  id: string
  test_id: string
  user_id: string
  label: string
  done: boolean
  done_on: string | null
  revision_log: string[]
  next_due: string | null
  created_at: string
  updated_at: string
}

export interface TodoRow {
  id: string
  user_id: string
  due_date: string
  topic_id: string | null
  subtopic_id: string | null
  pts_topic_id?: string | null
  done: boolean
  done_on: string | null
  created_at: string
}

export interface QuizRow {
  id: string
  user_id: string
  title: string
  question_count: number
  answered_key_count: number
  key_format: 'format_a' | 'format_b' | 'plain' | 'none'
  source_files: string[]
  warnings: string[]
  created_at: string
  updated_at: string
}

export interface QuizQuestionRow {
  id: string
  quiz_id: string
  user_id: string
  question_number: number
  question_text: string
  options: Json
  correct_answer: 'A' | 'B' | 'C' | 'D' | 'E' | null
  explanation: Json | null
  warnings: string[]
  created_at: string
}

export interface QuizAttemptRow {
  id: string
  quiz_id: string
  user_id: string
  answers: Json
  total_questions: number
  with_key_count: number
  answered_count: number
  correct_count: number
  wrong_count: number
  score_percent: number
  scope: 'all' | 'wrong'
  question_numbers: number[] | null
  seconds_taken: number | null
  completed_at: string
  created_at: string
}

// ============================================================
// Database RPC Function Types (Parameters & Returns)
// ============================================================

export interface RecalcTopicArgs {
  p_topic_id: string
}

export interface SetSubtopicDoneArgs {
  p_subtopic_id: string
  p_done: boolean
}

export interface SetTopicDoneArgs {
  p_topic_id: string
  p_done: boolean
}

export interface CompleteRevisionArgs {
  p_topic_id: string
}

export interface CompleteSubtopicRevisionArgs {
  p_subtopic_id: string
}

export interface UndoRevisionArgs {
  p_topic_id: string
}

export interface UndoSubtopicRevisionArgs {
  p_subtopic_id: string
}

export interface StartTimerArgs {
  p_subject: string
  p_topic?: string | null
  p_activity: string
  p_start: string
}

export interface UpdateRunningStartArgs {
  p_start: string
}

export interface StopTimerArgs {
  p_log_date: string
  p_start: string
  p_end: string
}

export interface UpdateTimeLogArgs {
  p_id: string
  p_log_date: string
  p_subject: string
  p_topic?: string | null
  p_start: string
  p_end: string
}

export interface CreateGroupArgs {
  p_name: string
}

export interface JoinGroupByCodeArgs {
  p_code: string
}

export interface LeaveGroupArgs {
  p_group_id: string
}

export interface MyGroupsReturnItem {
  id: string
  name: string
  invite_code: string
  role: string
  member_count: number
}

export interface GroupLiveStatusArgs {
  p_group_id: string
}

export interface GroupLiveStatusReturnItem {
  user_id: string
  display_name: string
  avatar_id?: number | null
  is_studying: boolean
  is_paused?: boolean
  activity: string | null
  subject: string | null
  started_at: string | null
}

export interface GroupLeaderboardArgs {
  p_group_id: string
  p_start: string
  p_end: string
}

export interface GroupLeaderboardReturnItem {
  user_id: string
  display_name: string
  avatar_id?: number | null
  total_seconds: number
  is_me: boolean
}

// PTS RPC Types
export interface PtsUpsertTestArgs {
  p_id?: string | null
  p_title?: string
  p_type?: string
  p_date?: string | null
  p_start?: string | null
  p_end?: string | null
  p_covers?: string[]
  p_notes?: string
  p_score?: number | null
}

export interface PtsDeleteTestArgs {
  p_id: string
}

export interface PtsSetTestCompletedArgs {
  p_id: string
  p_completed: boolean
}

export interface PtsAddTopicArgs {
  p_test_id: string
  p_label: string
}

export interface PtsEditTopicArgs {
  p_id: string
  p_label: string
}

export interface PtsDeleteTopicArgs {
  p_id: string
}

export interface PtsSetTopicDoneArgs {
  p_id: string
  p_done: boolean
}

export interface PtsCompleteRevisionArgs {
  p_topic_id: string
}

export interface PtsUndoRevisionArgs {
  p_topic_id: string
}

export interface PtsCardTopic {
  id: string
  label: string
  done: boolean
  done_on: string | null
  revision_log: string[]
  revision_stage: number
  total_revisions: number
  next_due: string | null
  is_overdue: boolean
  is_due_today: boolean
  status_text: string
}

export interface PtsCardData {
  id: string
  test_no: string
  title: string
  type: string
  test_date: string | null
  start_time: string | null
  end_time: string | null
  covers: string[] | null
  notes: string | null
  score: number | null
  completed: boolean
  card_state: 'completed' | 'upcoming' | 'pending'
  topics_total: number
  topics_done: number
  progress: number
  topics: PtsCardTopic[]
}

export interface PtsDueRevision {
  topic_id: string
  topic_label: string
  test_id: string
  test_no: string
  test_title: string
  test_type: string
  done_on: string | null
  revision_stage: number
  total_revisions: number
  next_due: string
  bucket: 'overdue' | 'today' | 'next_7_days'
  days_diff: number
}

export interface PtsDashboardData {
  next_test_id: string | null
  next_test_no: string | null
  next_test_title: string | null
  next_test_date: string | null
  days_to_next_test: number | null
  overdue_count: number
  due_today_count: number
  due_7_days_count: number
  total_tests: number
  completed_tests: number
}

// ============================================================
// Complete Supabase Database Interface
// ============================================================

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow
        Insert: Partial<ProfileRow> & { id: string }
        Update: Partial<ProfileRow>
      }
      settings: {
        Row: SettingsRow
        Insert: Partial<SettingsRow> & { user_id: string }
        Update: Partial<SettingsRow>
      }
      topics: {
        Row: TopicRow
        Insert: Omit<TopicRow, 'id' | 'created_at' | 'updated_at'> & {
          id?: string
          created_at?: string
          updated_at?: string
        }
        Update: Partial<TopicRow>
      }
      subtopics: {
        Row: SubtopicRow
        Insert: Omit<SubtopicRow, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        }
        Update: Partial<SubtopicRow>
      }
      classes: {
        Row: ClassRow
        Insert: Omit<ClassRow, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        }
        Update: Partial<ClassRow>
      }
      time_log: {
        Row: TimeLogRow
        Insert: Omit<TimeLogRow, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        }
        Update: Partial<TimeLogRow>
      }
      active_timer: {
        Row: ActiveTimerRow
        Insert: ActiveTimerRow
        Update: Partial<ActiveTimerRow>
      }
      ncert_chapters: {
        Row: NcertChapterRow
        Insert: Omit<NcertChapterRow, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        }
        Update: Partial<NcertChapterRow>
      }
      groups: {
        Row: GroupRow
        Insert: Omit<GroupRow, 'id' | 'invite_code' | 'created_at'> & {
          id?: string
          invite_code?: string
          created_at?: string
        }
        Update: Partial<GroupRow>
      }
      group_members: {
        Row: GroupMemberRow
        Insert: Omit<GroupMemberRow, 'joined_at'> & { joined_at?: string }
        Update: Partial<GroupMemberRow>
      }
      pts_tests: {
        Row: PtsTestRow
        Insert: Omit<PtsTestRow, 'id' | 'created_at' | 'updated_at'> & {
          id?: string
          created_at?: string
          updated_at?: string
        }
        Update: Partial<PtsTestRow>
      }
      pts_topics: {
        Row: PtsTopicRow
        Insert: Omit<PtsTopicRow, 'id' | 'created_at' | 'updated_at'> & {
          id?: string
          created_at?: string
          updated_at?: string
        }
        Update: Partial<PtsTopicRow>
      }
      todos: {
        Row: TodoRow
        Insert: Omit<TodoRow, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        }
        Update: Partial<TodoRow>
      }
      quizzes: {
        Row: QuizRow
        Insert: Omit<QuizRow, 'id' | 'created_at' | 'updated_at'> & {
          id?: string
          created_at?: string
          updated_at?: string
        }
        Update: Partial<QuizRow>
      }
      quiz_questions: {
        Row: QuizQuestionRow
        Insert: Omit<QuizQuestionRow, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        }
        Update: Partial<QuizQuestionRow>
      }
      quiz_attempts: {
        Row: QuizAttemptRow
        Insert: Omit<QuizAttemptRow, 'id' | 'created_at' | 'seconds_taken'> & {
          id?: string
          created_at?: string
          seconds_taken?: number | null
        }
        Update: Partial<QuizAttemptRow>
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          sender_id: string | null
          sender_name: string | null
          type: string
          title: string
          body: string
          action_route: string | null
          priority: 'normal' | 'high' | 'urgent'
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          sender_id?: string | null
          sender_name?: string | null
          type: string
          title: string
          body: string
          action_route?: string | null
          priority?: 'normal' | 'high' | 'urgent'
          is_read?: boolean
          created_at?: string
        }
        Update: Partial<{
          id: string
          user_id: string
          sender_id: string | null
          sender_name: string | null
          type: string
          title: string
          body: string
          action_route: string | null
          priority: 'normal' | 'high' | 'urgent'
          is_read: boolean
          created_at: string
        }>
      }
      user_activity_logs: {
        Row: {
          id: string
          user_id: string
          activity_date: string
          last_active_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          activity_date?: string
          last_active_at?: string
          updated_at?: string
        }
        Update: Partial<{
          id: string
          user_id: string
          activity_date: string
          last_active_at: string
          updated_at: string
        }>
      }
    }
    Functions: {
      load_syllabus_template: {
        Args: {
          p_items: Json
        }
        Returns: Json | void | number
      }
      recalc_topic: {
        Args: RecalcTopicArgs
        Returns: void
      }
      set_subtopic_done: {
        Args: SetSubtopicDoneArgs
        Returns: void
      }
      set_topic_done: {
        Args: SetTopicDoneArgs
        Returns: void
      }
      complete_revision: {
        Args: CompleteRevisionArgs
        Returns: void
      }
      complete_subtopic_revision: {
        Args: CompleteSubtopicRevisionArgs
        Returns: void
      }
      undo_revision: {
        Args: UndoRevisionArgs
        Returns: void
      }
      undo_subtopic_revision: {
        Args: UndoSubtopicRevisionArgs
        Returns: void
      }
      start_timer: {
        Args: StartTimerArgs
        Returns: void
      }
      pause_timer: {
        Args: Record<string, never>
        Returns: void
      }
      resume_timer: {
        Args: Record<string, never>
        Returns: void
      }
      end_paused_timer: {
        Args: Record<string, never>
        Returns: void
      }
      update_running_start: {
        Args: UpdateRunningStartArgs
        Returns: void
      }
      stop_timer: {
        Args: StopTimerArgs
        Returns: number
      }
      update_time_log: {
        Args: UpdateTimeLogArgs
        Returns: void
      }
      create_group: {
        Args: CreateGroupArgs
        Returns: GroupRow
      }
      join_group_by_code: {
        Args: JoinGroupByCodeArgs
        Returns: GroupRow
      }
      leave_group: {
        Args: LeaveGroupArgs
        Returns: void
      }
      my_groups: {
        Args: Record<string, never>
        Returns: MyGroupsReturnItem[]
      }
      group_live_status: {
        Args: GroupLiveStatusArgs
        Returns: GroupLiveStatusReturnItem[]
      }
      group_leaderboard: {
        Args: GroupLeaderboardArgs
        Returns: GroupLeaderboardReturnItem[]
      }
      user_today: {
        Args: Record<string, never>
        Returns: string
      }
      pts_gaps: {
        Args: Record<string, never>
        Returns: number[]
      }
      pts_upsert_test: {
        Args: PtsUpsertTestArgs
        Returns: PtsTestRow
      }
      pts_delete_test: {
        Args: PtsDeleteTestArgs
        Returns: void
      }
      pts_set_test_completed: {
        Args: PtsSetTestCompletedArgs
        Returns: PtsTestRow
      }
      pts_add_topic: {
        Args: PtsAddTopicArgs
        Returns: PtsTopicRow
      }
      pts_edit_topic: {
        Args: PtsEditTopicArgs
        Returns: PtsTopicRow
      }
      pts_delete_topic: {
        Args: PtsDeleteTopicArgs
        Returns: void
      }
      pts_set_topic_done: {
        Args: PtsSetTopicDoneArgs
        Returns: PtsTopicRow
      }
      pts_complete_revision: {
        Args: PtsCompleteRevisionArgs
        Returns: PtsTopicRow
      }
      pts_undo_revision: {
        Args: PtsUndoRevisionArgs
        Returns: PtsTopicRow
      }
      pts_cards: {
        Args: Record<string, never>
        Returns: PtsCardData[]
      }
      pts_revisions_due: {
        Args: Record<string, never>
        Returns: PtsDueRevision[]
      }
      pts_dashboard: {
        Args: Record<string, never>
        Returns: PtsDashboardData
      }
    }
  }
}
