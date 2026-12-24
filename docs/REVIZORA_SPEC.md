# Revizora System Specification

This document provides a comprehensive, accurate specification of the Revizora application codebase for AI tools, developers, and future contributors.

---

## 1. Overview

**Revizora** is a specialized study tracking, spaced repetition revision, and accountability platform designed specifically for **UPSC Civil Services Examination (CSE) aspirants**. 

Preparing for the UPSC CSE requires balancing full-time or part-time coaching classes, extensive self-study across General Studies (GS 1–4) and an Optional subject, daily current affairs, answer writing practice, Prelims Test Series (PTS) mocks, and NCERT foundational textbooks. 

The primary goals of Revizora are:
1. **Dynamic Daily Study Allocation**: Automatically adjust daily self-study targets (Current Affairs, Answer Writing, Revision) based on the number of class hours attended that day according to customizable tiered rules.
2. **Spaced Repetition System (SRS)**: Enforce structured revision schedules across custom intervals (e.g. 1, 7, 30 days for syllabus topics; 1, 2, 4, 7 days for test series) with three visual queues (Overdue, Due Today, Next 7 Days).
3. **Focus Timer**: Keep track of actual study time across activities with real-time timers, pause/resume calculations, persistent Android notifications with action buttons, and session log editing.
4. **Syllabus & NCERT Tracking**: Track micro-level topic and subtopic completion across official UPSC papers and foundational NCERT books.
5. **Prelims Test Series (PTS) Tracker**: Manage test dates, scores, and syllabus revision cycles following every mock exam.
6. **Accountability Squads**: Form peer study groups with 6-character invite codes, live studying presence, member wake-up pokes, and comparative leaderboards.
7. **Multi-Channel Notifications**: Real-time alerts, daily cron reminders, and Web Push notifications with motivational pop-culture Malayalam and English templates.

---

## 2. Tech Stack and Versions

All versions are verified directly from `package.json`:

- **Framework**: Next.js 16.4.3 (App Router, Turbopack, React Server Components, Server Actions)
- **Core Library**: React 19.3.0, React DOM 19.3.0
- **Language & Runtime**: TypeScript 5.x, Node.js (v20+ target)
- **Styling**: Tailwind CSS 4.x (`tailwindcss` ^4, `@tailwindcss/turbopack` ^4, `tw-animate-css` ^1.4.0)
- **UI Components & Icons**: `@base-ui/react` ^1.9.0, Lucide React icons (`lucide-react` ^1.66.0), `canvas-confetti` ^1.9.4, `class-variance-authority` ^0.7.1, `cn` ^0.5.1
- **Data Fetching & Cache**: TanStack React Query (`@tanstack/react-query` ^5.105.1)
- **Backend & Database**: Supabase (`@supabase/supabase-js` ^2.118.0, `@supabase/ssr` ^0.12.7) with PostgreSQL, Row Level Security (RLS), and Supabase Realtime
- **Push Notifications**: Web Push (`web-push` ^3.6.7, `@types/web-push` ^3.6.4), Firebase Client SDK (`firebase` ^13.2.0), Firebase Admin SDK (`firebase-admin` 13.2.0)
- **Schema Validation**: Zod (`zod` ^4.6.7)
- **PDF Parsing**: `pdfjs-dist` `5.6.205` (pinned exact version; worker bundled through Next.js, no CDN)
- **Linting & Code Quality**: ESLint 9 (`eslint` ^9, `eslint-config-next` 16.4.3), shadcn CLI ^4.23.0
- **Test Runner**: Node.js native test runner via `npx tsx --test`

---

## 3. Pages and Routes

Every route defined under `src/app`:

| Route | File Path | Purpose |
|---|---|---|
| `/` | `src/app/page.tsx` | Root landing page that embeds the Today view inside the application layout group. |
| `/today` | `src/app/(app)/today/page.tsx` | Daily command center with study target rings, revision summary counts, today's classes, and daily to-do tasks. |
| `/focus` | `src/app/(app)/focus/page.tsx` | Active study timer with activity selector, start/pause/resume/stop controls, Android push notification sync, and study session log editor. |
| `/revise` | `src/app/(app)/revise/page.tsx` | Spaced repetition dashboard displaying Overdue, Due Today, and Next 7 Days queues with one-click revision logging and undo. |
| `/pts` | `src/app/(app)/pts/page.tsx` | Prelims Test Series (PTS) tracker dashboard, test cards, score logging, and exam revision scheduling (re-exports `/pts-tests`). |
| `/pts-tests` | `src/app/(app)/pts-tests/page.tsx` | Canonical PTS tests route managing mock test schedules, scores, and test topic revision queues. |
| `/try-again` | `src/app/(app)/try-again/page.tsx` | Browser-only PDF/TXT Try Again builder from question paper and optional answer key files, runner, results screen, review screen with structured explanations, redo-wrong-only mode, and saved history. |
| `/syllabus` | `src/app/(app)/syllabus/page.tsx` | UPSC syllabus tracker covering GS 1–4 and Optional subjects, topic/subtopic completion, and CSV/JSON upload. |
| `/classes` | `src/app/(app)/classes/page.tsx` | Coaching class timetable displaying upcoming and past classes, attendance tracking, CSV/JSON upload, and Google Calendar sync. |
| `/ncert` | `src/app/(app)/ncert/page.tsx` | NCERT textbook reading tracker organized by class level (Classes 6–12) and subject chapters. |
| `/groups` | `src/app/(app)/groups/page.tsx` | Study groups overview for creating squads, joining by invite code, and listing joined groups. |
| `/groups/[id]` | `src/app/(app)/groups/[id]/page.tsx` | Dedicated study group view showing live studying status of members, wake-up pokes, and daily/weekly/monthly leaderboards. |
| `/notifications` | `src/app/notifications/page.tsx` | Notification center listing squad pokes, system study alerts, reminders, and mark-all-as-read actions. |
| `/analytics` | `src/app/(app)/analytics/page.tsx` | Visual study analytics displaying weekly/monthly time distribution, activity breakdown, and completion trends. |
| `/profile` | `src/app/(app)/profile/page.tsx` | User profile page for editing display name, selecting avatars, viewing account details, and setting optional subjects. |
| `/settings` | `src/app/(app)/settings/page.tsx` | Application settings for study section rules (3–10 sections), revision gaps, custom activity labels, notification preferences, and tour replay. |
| `/login` | `src/app/(auth)/login/page.tsx` | Sign-in page for existing users via email/phone and password. |
| `/signup` | `src/app/(auth)/signup/page.tsx` | Registration page for new users with email/phone, password, and display name. |
| `/forgot-password` | `src/app/(auth)/forgot-password/page.tsx` | Password recovery page sending password reset emails via Supabase Auth. |
| `/reset-password` | `src/app/(auth)/reset-password/page.tsx` | Password reset confirmation page allowing authenticated recovery sessions to choose a new password. |

---

## 4. Features

### Study Sections and Time Allocation
Users can customize up to 10 study sections (default: Current Affairs `ca`, Answer Writing `aw`, Revision `rev`) with custom names and IDs. Users configure tiered rules mapping attended coaching class hours (e.g. 0h, 4h, 6h, 8h) to self-study hour targets for each section. As users mark classes as Attended on the Classes page, Revizora automatically recalculates today's targets and displays dynamic progress rings on the Today dashboard.
- **Files**: `src/lib/allocation.ts`, `src/lib/settings.ts`, `src/hooks/use-settings.ts`, `src/components/features/settings/settings-view.tsx`, `src/components/features/today/today-view.tsx`, `src/components/features/focus/focus-view.tsx`.
- **Status**: Live.

### Focus Timer (Start, Pause, Resume, Stop, Session Edit)
A stopwatch timer allowing users to select an activity (Current Affairs, Answer Writing, Revision, or custom sections) and an optional subject/topic. Starting the timer creates an active session in the database (`active_timer`). Users can pause the timer (freezing elapsed time) and resume it (adjusting `start_time` forward by the paused duration). Stopping the timer saves the exact study duration to `time_log` and removes the active timer row. Users can view all saved sessions for the day, edit their start and end times with automated validation (end time strictly after start time and no interval collisions with other sessions on that day), or delete erroneous sessions.
- **Files**: `src/app/(app)/focus/page.tsx`, `src/components/features/focus/focus-view.tsx`, `src/lib/focus/timer-logic.ts`, `src/lib/focus/time-log-edit.ts`, `src/lib/rpc/timer.ts`.
- **Status**: Live.

### Revision Queues
Implements an automated Spaced Repetition System (SRS). Completed syllabus topics, subtopics, and PTS exam topics are bucketed into three distinct visual queues based on Asia/Kolkata date: Overdue (red), Due Today (amber/primary), and Next 7 Days (blue/horizon). Tapping "Log Revision" increments the revision stage and schedules the next due date according to user-configured revision gap intervals (default: 1, 7, 30 days for syllabus; 1, 2, 4, 7 days for PTS tests). An "Undo" button allows reverting a mistakenly logged revision back to its previous stage.
- **Files**: `src/app/(app)/revise/page.tsx`, `src/components/features/revise/revise-view.tsx`, `src/components/features/revise/revision-action-button.tsx`, `src/lib/revisions.ts`, `src/lib/rpc/revisions.ts`, `src/hooks/use-revisions-data.ts`.
- **Status**: Live.

### Syllabus Tracking
Provides micro-tracking across General Studies papers (GS 1, GS 2, GS 3, GS 4) and an Optional subject. Subjects and topics are collapsed by default for clean navigation. Users can toggle checkboxes for individual subtopics or entire topics; when subtopics exist, revision schedules are attached to individual subtopics rather than the parent topic to prevent duplicate queue entries. Users can add single topics, delete papers, or batch upload syllabi via CSV or JSON. A one-click first-visit card allows loading the official UPSC syllabus template with automatic Optional subject detection.
- **Files**: `src/app/(app)/syllabus/page.tsx`, `src/components/features/syllabus/syllabus-view.tsx`, `src/components/features/syllabus/topic-card.tsx`, `src/components/features/syllabus/first-visit-card.tsx`, `src/components/features/syllabus/add-topic-modal.tsx`, `src/components/features/syllabus/upload-syllabus-modal.tsx`, `src/components/features/syllabus/delete-paper-modal.tsx`, `src/lib/syllabus/parse-upload.ts`, `src/lib/syllabus/upload-schema.ts`, `src/lib/rpc/syllabus.ts`, `src/lib/rpc/syllabus-mutations.ts`.
- **Status**: Live.

### Classes and Timetable Upload
Allows aspirants to manage their daily lecture schedule. Upcoming classes are partitioned and sorted by earliest date and start time first; past classes are sorted newest first. Users can filter by status (All, Pending, Attended, Missed, Watch again, Cancelled), add single classes with start/end times, subject, teacher, and venue, or bulk upload timetable schedules via CSV or JSON. Changing class attendance dynamically updates self-study targets on the Today page.
- **Files**: `src/app/(app)/classes/page.tsx`, `src/components/features/classes/classes-view.tsx`, `src/components/features/classes/upload-timetable-modal.tsx`, `src/lib/classes/parse-upload.ts`, `src/lib/classes/sort-classes.ts`, `src/lib/classes/upload-schema.ts`, `src/lib/rpc/classes.ts`, `src/hooks/use-classes-data.ts`.
- **Status**: Live.

### Google Calendar Sync
Enables syncing class schedules directly into the user's primary Google Calendar. Users initiate OAuth consent to grant calendar event access (`https://www.googleapis.com/auth/calendar.events`). The server exchanges authorization codes for refresh tokens stored securely in `calendar_connections`. The sync service maps each class to a deterministic, base32hex Google Calendar event ID (`c<clean-uuid>`), creating or updating events with date, time, subject, teacher, and venue.
- **Files**: `src/components/features/classes/classes-view.tsx`, `src/lib/rpc/calendar.ts`, `src/app/api/calendar/connect/route.ts`, `src/app/api/calendar/callback/route.ts`, `src/app/api/calendar/sync/route.ts`, `supabase/functions/calendar-sync/index.ts`.
- **Status**: Behind flag `NEXT_PUBLIC_GOOGLE_CALENDAR_ENABLED`. When `'true'`, the header sync button and calendar status card are visible. When unset or `'false'`, UI controls are hidden while backend routes and RPCs remain intact.

### PTS Exam Tracker
A dedicated tracker for Prelims Test Series mock exams (types: PTS, CSAT, ART, COMP, MOCK, OWN). Displays a dashboard with days remaining until the next test, total tests completed, and due revision counts. Test cards detail dates, timings, syllabus coverage tags, notes, and score entry. Under each test, users can add specific topics; marking an exam topic complete schedules spaced revisions using the `pts_revision_gaps` settings (default: 1, 2, 4, 7 days). Supports CSV and JSON test schedule uploads.
- **Files**: `src/app/(app)/pts/page.tsx`, `src/app/(app)/pts-tests/page.tsx`, `src/components/features/pts/pts-view.tsx`, `src/components/features/pts/pts-test-card.tsx`, `src/components/features/pts/pts-test-modal.tsx`, `src/components/features/pts/upload-exams-modal.tsx`, `src/lib/pts.ts`, `src/lib/rpc/pts.ts`, `src/lib/pts/parse-upload.ts`.
- **Status**: Live.

### Accountability Groups
Aspirants can create study squads, receive unique 6-character alphanumeric invite codes, and join existing groups. Group admins can edit the squad name or delete the group. The group detail page displays a real-time list of members indicating who is studying right now, what activity they are working on, and how long they have been studying. Members can send "Wake-up pokes" to inactive peers (enforcing a 2-hour cooldown). A leaderboard ranks members by total seconds studied over daily, weekly, and monthly periods.
- **Files**: `src/app/(app)/groups/page.tsx`, `src/app/(app)/groups/[id]/page.tsx`, `src/components/features/groups/groups-view.tsx`, `src/components/features/groups/group-detail-view.tsx`, `src/components/features/groups/delete-group-modal.tsx`, `src/components/features/groups/member-avatar.tsx`, `src/lib/rpc/groups.ts`, `src/hooks/use-groups-data.ts`.
- **Status**: Live.

### Notifications and Templates
Delivers multi-channel notifications across in-app notification logs, Supabase Realtime listeners, and browser Web Push. Notification messages are generated from customizable templates featuring motivational Malayalam pop-culture references and English alerts, interpolating variables such as `{{count}}`, `{{task_name}}`, and `{{sender_name}}`. Triggers include morning revision briefings, 6 PM inactivity warnings, 8 PM pending reviews, daily target completion, 1-day exam reminders, syllabus percentage milestones (25%, 50%, 75%, 100%), NCERT progress milestones, 3-hour continuous study break alerts, and squad wake-up pokes.
- **Files**: `src/app/notifications/page.tsx`, `src/components/features/notifications/notifications-view.tsx`, `src/components/features/notifications/notification-provider.tsx`, `src/components/features/notifications/enable-notifications.tsx`, `src/components/notifications/RealtimeNotificationListener.tsx`, `src/components/notifications/PushSubscriptionManager.tsx`, `src/lib/constants/notificationTemplates.json`, `src/lib/utils/notificationHelper.ts`, `src/lib/utils/sendWebPush.ts`, `src/app/actions/notificationActions.ts`.
- **Status**: Live.

### Guided Tour and Replay
A 21-step continuous cross-page interactive onboarding tour walking new users sequentially through Today, Revise, Focus, Syllabus, Classes, Exams, Groups, and Settings. Uses SVG cutout mask overlays with outer pulsing rings and smooth element scrolling. First-time users see a dismissible welcome modal; completion or dismissal status is persisted in `profiles.has_completed_tour` and `localStorage`. A "Replay tour" button in Settings resets the tour run state to step 0 and redirects the user to `/today?tour=start`.
- **Files**: `src/components/tour/continuous-tour.tsx`, `src/components/tour/tours.ts`, `src/components/tour/use-tour.ts`, `src/components/features/settings/settings-view.tsx`.
- **Status**: Live.

### Android Timer Notification
Maintains a persistent system notification on Android devices and supported browsers while the study timer is active. When running, the notification displays the current activity, start time, and two action buttons: "Pause" and "Stop". When paused, the notification updates to show "Paused at [time]" with "Resume" and "Stop" actions. The service worker captures action clicks and routes the user directly to `/focus?timer=pause`, `/focus?timer=resume`, or `/focus?timer=stop`. The notification is dismissed automatically when the session stops.
- **Files**: `src/lib/focus/timer-notification.ts`, `scripts/build-sw.js`, `public/sw.js`, `src/components/features/focus/focus-view.tsx`.
- **Status**: Live.

### PWA Install App Popup
A progressive web app (PWA) installation guide presented to users on mobile and desktop devices. It provides clear, platform-specific instructions (e.g. Safari Share button > "Add to Home Screen" on iOS; Chrome menu > "Install app" on Android). Dismissals persist `install_prompt_seen = true` to the `profiles` table in Supabase and localStorage. The popup is automatically suppressed while a guided tour run is active.
- **Files**: `src/components/features/install/install-app-popup.tsx`, `src/lib/rpc/profile.ts`.
- **Status**: Live.

### NCERT Textbook Tracker
Allows users to monitor foundational reading across NCERT textbooks for Classes 6 through 12. Users can create books with chapter counts, view completion progress bars, check off completed chapters with recorded completion dates, and edit or delete books.
- **Files**: `src/app/(app)/ncert/page.tsx`, `src/components/features/ncert/ncert-view.tsx`, `src/components/features/ncert/chapter-modal.tsx`, `src/components/features/ncert/edit-book-modal.tsx`, `src/components/features/ncert/delete-book-modal.tsx`, `src/components/features/ncert/delete-chapter-modal.tsx`, `src/lib/rpc/ncert.ts`.
- **Status**: Live.

### To-Do FAB and Slide-Over
A persistent floating action button (FAB) mounted across application pages opening a slide-over drawer. Aspirants can view today's tasks, tick off items, and batch-schedule syllabus topics, subtopics, or PTS exam revision topics into today's to-do list.
- **Files**: `src/components/features/todos/todo-fab.tsx`, `src/components/features/todos/todo-popup.tsx`, `src/components/features/todos/todo-card.tsx`, `src/lib/rpc/todos.ts`.
- **Status**: Live.

### Try Again (PDF Question Paper + Answer Key)
Allows aspirants to upload one or more question paper files (required, PDF or TXT) and answer key files (optional, PDF or TXT) and take an interactive practice set directly in the browser without ever uploading PDFs to the server. Code identifiers and database table names (`quizzes`, `quiz_questions`, `quiz_attempts`) remain unchanged.
- **Upload limits**: Maximum **60 MB** per file (checked before reading). Multiple files per zone are appended (never replaced), skipping duplicates matching both `name` and `size`. Wrong-box placement (e.g. an answer key dropped into the Question paper zone) is detected from content and reported.
- **Parsing**: Uses `pdfjs-dist` (`5.6.205`, worker bundled through Next.js, no CDN) with two-column-aware line grouping (y tolerance 3 units) and repeated running header/footer stripping (lines appearing on ≥ 5 pages and < 80 characters, excluding protected content lines). Supports publisher patterns centralized in `QUIZ_PARSER_CONFIG`.
- **Key formats**: Supports Format A (`N ANSWER X` with `PYQ LINK`, `STRATEGY`, `BACKGROUND`, `SOURCES`, and verdict bullets), Format B (`Question No.: N` with `Answer: (x)`, `Solving Route:`, `Detailed answer key:`, and `Source:`), and plain text keys (`1. A`, `2-B`, `3) C`, inline `Answer: (b)`).
- **Security**: All question text, options, and structured explanations are stored and rendered strictly as plain text (no `dangerouslySetInnerHTML`).
- **Runner, Results, Review & Redo Wrong Only**: Renders one question at a time in a two-column desktop layout matching the prototype (`TRY_AGAIN.html`) with a side number grid and keyboard shortcuts (`1`–`5` / `A`–`E`, arrow keys). Results and Review screens show **Redo wrong only** whenever the wrong count is above 0 (answered and incorrect; unanswered and no-key questions are excluded). Redo attempts store `scope = 'wrong'` and `question_numbers`; normal attempts store `scope = 'all'`.
- **Persistence**: Per-user saved sets, questions, and attempts stored in Supabase (`quizzes`, `quiz_questions`, `quiz_attempts`) with strict `auth.uid() = user_id` RLS policies. Missing-table errors (`PGRST205`, `42P01`) map via `translateError` to a clear migration 016 message.
- **Files**: `src/app/(app)/try-again/page.tsx`, `src/components/features/quiz/quiz-view.tsx`, `src/components/features/quiz/quiz-upload-panel.tsx`, `src/components/features/quiz/quiz-drop-zone.tsx`, `src/components/features/quiz/quiz-runner.tsx`, `src/components/features/quiz/quiz-results.tsx`, `src/components/features/quiz/quiz-review.tsx`, `src/components/features/quiz/quiz-list.tsx`, `src/hooks/use-quiz-data.ts`, `src/lib/rpc/quiz.ts`, `src/lib/quiz/types.ts`, `src/lib/quiz/config.ts`, `src/lib/quiz/extract-pdf.ts`, `src/lib/quiz/parse-questions.ts`, `src/lib/quiz/parse-key.ts`, `src/lib/quiz/build-quiz.ts`, `src/lib/quiz/client-files.ts`, `supabase/migrations/016_pdf_quiz.sql`.
- **Status**: Implemented on `feature/pdf-quiz` (migration `016_pdf_quiz.sql` awaits manual execution by project owner).

---

## 5. Data Model

The data model is defined across `src/types/database.ts` and `supabase/migrations/*.sql`. All tables have Row Level Security (RLS) enabled.

### Tables

| Table | Primary Key | Key Columns | Per-User | RLS Protection & Rules |
|---|---|---|---|---|
| `profiles` | `id` (uuid) | `display_name`, `email`, `phone`, `show_subject_to_groups`, `time_zone` (default 'Asia/Kolkata'), `avatar_id`, `optional_subject`, `has_completed_tour`, `install_prompt_seen`, `created_at` | Yes (`id = auth.uid()`) | Users can read and update their own profile row. Group members can read display names, avatars, and subject (if `show_subject_to_groups` is true). |
| `settings` | `user_id` (uuid) | `late_pending_days`, `revision_gaps` (int[]), `pts_revision_gaps` (int[]), `mandatory_rules` (jsonb), `exam_date`, `notifications_enabled`, `updated_at` | Yes (`user_id = auth.uid()`) | Strict per-user isolation: `using (user_id = auth.uid()) with check (user_id = auth.uid())`. |
| `topics` | `id` (uuid) | `user_id`, `paper`, `subject`, `topic`, `archived`, `completed_on`, `revision_log` (jsonb), `next_due`, `manual_done`, `created_at`, `updated_at` | Yes (`user_id = auth.uid()`) | Strict per-user isolation: `user_id = auth.uid()`. |
| `subtopics` | `id` (uuid) | `topic_id` (fk `topics.id`), `name`, `done`, `done_on`, `revision_log` (jsonb), `next_due`, `created_at` | Indirect (via `topic_id`) | Protected by joining parent topic: `topics.user_id = auth.uid()`. |
| `classes` | `id` (uuid) | `user_id`, `class_date`, `start_time`, `end_time`, `subject`, `teacher`, `venue`, `status`, `sync_to_calendar`, `calendar_event_id`, `created_at` | Yes (`user_id = auth.uid()`) | Strict per-user isolation: `user_id = auth.uid()`. |
| `time_log` | `id` (uuid) | `user_id`, `log_date`, `subject`, `topic`, `activity`, `start_time`, `end_time`, `created_at` | Yes (`user_id = auth.uid()`) | Strict per-user isolation: `user_id = auth.uid()`. |
| `active_timer` | `user_id` (uuid) | `activity`, `subject`, `topic`, `start_time`, `paused_at`, `updated_at` | Yes (`user_id = auth.uid()`) | Single active row per user: `user_id = auth.uid()`. |
| `ncert_chapters` | `id` (uuid) | `user_id`, `class_level`, `subject`, `chapter_no`, `topic`, `done`, `done_on`, `created_at` | Yes (`user_id = auth.uid()`) | Strict per-user isolation: `user_id = auth.uid()`. |
| `groups` | `id` (uuid) | `name`, `invite_code` (unique text), `created_by` (uuid), `created_at` | Shared entity | Viewable by members of the group. Deletable and editable only by group creator/admins. |
| `group_members` | `(group_id, user_id)` | `role` ('admin'\|'member'), `joined_at` | Shared relation | Members of a group can view co-members; users can join via valid code or leave. |
| `pts_tests` | `id` (uuid) | `user_id`, `test_no`, `title`, `type`, `test_date`, `start_time`, `end_time`, `covers` (text[]), `notes`, `score`, `completed`, `created_at`, `updated_at` | Yes (`user_id = auth.uid()`) | Composite unique `(id, user_id)`. RLS restricts all operations to `user_id = auth.uid()`. |
| `pts_topics` | `id` (uuid) | `test_id`, `user_id`, `label`, `done`, `done_on`, `revision_log` (jsonb), `next_due`, `created_at`, `updated_at` | Yes (`user_id = auth.uid()`) | Foreign key `(test_id, user_id)` referencing `pts_tests(id, user_id)`. RLS restricts to `user_id = auth.uid()`. |
| `todos` | `id` (uuid) | `user_id`, `due_date`, `topic_id`, `subtopic_id`, `pts_topic_id`, `done`, `done_on`, `created_at` | Yes (`user_id = auth.uid()`) | Strict per-user isolation: `user_id = auth.uid()`. |
| `notifications` | `id` (uuid) | `user_id`, `sender_id`, `sender_name`, `type`, `title`, `body`, `action_route`, `priority`, `is_read`, `created_at` | Yes (`user_id = auth.uid()`) | Users can read and update their own notifications. Authenticated users can insert rows (for wake-up pokes). Realtime enabled. |
| `user_activity_logs` | `id` (uuid) | `user_id`, `activity_date`, `last_active_at`, `updated_at` | Yes (`user_id = auth.uid()`) | Unique on `(user_id, activity_date)`. RLS restricts all operations to `user_id = auth.uid()`. |
| `push_subscriptions` | `id` (uuid) | `user_id`, `endpoint` (unique text), `p256dh`, `auth`, `created_at` | Yes (`user_id = auth.uid()`) | RLS restricts select, insert, update, delete to `user_id = auth.uid()`. |
| `calendar_connections` | `user_id` (uuid) | `google_email`, `refresh_token`, `status` ('connected'\|'needs_reconnect'), `updated_at` | Yes (`user_id = auth.uid()`) | Stores Google OAuth refresh tokens. Managed server-side via Supabase service-role client. |
| `device_tokens` | `token` (text) | `user_id`, `platform`, `updated_at` | Yes (`user_id = auth.uid()`) | Maps FCM device tokens to users. Claimed via RPC `claim_device_token`. |
| `quizzes` | `id` (uuid) | `user_id` (fk `auth.users`), `title`, `question_count`, `answered_key_count`, `key_format`, `source_files` (jsonb), `warnings` (jsonb), `created_at`, `updated_at` | Yes (`user_id = auth.uid()`) | Composite unique `(id, user_id)`. RLS enabled with explicit select/insert/update/delete policies requiring `auth.uid() = user_id`. Defined in `supabase/migrations/016_pdf_quiz.sql`. |
| `quiz_questions` | `id` (uuid) | `quiz_id`, `user_id` (fk `auth.users`), `question_number`, `question_text`, `options` (jsonb), `correct_answer`, `explanation` (jsonb), `warnings` (jsonb), `created_at` | Yes (`user_id = auth.uid()`) | Foreign key `(quiz_id, user_id)` referencing `quizzes(id, user_id)` on delete cascade. Indexes on `quiz_id` and `user_id`. Explicit select/insert/update/delete RLS policies for `auth.uid() = user_id`. |
| `quiz_attempts` | `id` (uuid) | `quiz_id`, `user_id` (fk `auth.users`), `answers` (jsonb), `total_questions`, `with_key_count`, `answered_count`, `correct_count`, `wrong_count`, `score_percent`, `scope` ('all'\|'wrong'), `question_numbers` (int[]\|null), `completed_at`, `created_at` | Yes (`user_id = auth.uid()`) | Foreign key `(quiz_id, user_id)` referencing `quizzes(id, user_id)` on delete cascade. Indexes on `quiz_id` and `user_id`. Explicit select/insert/update/delete RLS policies for `auth.uid() = user_id`. |

---

### Database RPC Functions

1. **`recalc_topic(p_topic_id uuid)`**: Recalculates parent topic completion status and next revision due date based on user settings (`revision_gaps`). If a topic has subtopics, sets parent topic `next_due` to `NULL` so subtopics schedule revisions individually.
2. **`set_subtopic_done(p_subtopic_id uuid, p_done boolean)`**: Marks a subtopic as completed or incomplete, sets `done_on`, initializes `revision_log` and `next_due`, and triggers parent topic recalculation.
3. **`set_topic_done(p_topic_id uuid, p_done boolean)`**: Marks a topic without subtopics as completed or incomplete, updating `completed_on` and `next_due`.
4. **`complete_revision(p_topic_id uuid)`**: Logs a completed revision on a topic, appends current date to `revision_log`, advances revision stage, and calculates next due date according to `revision_gaps`.
5. **`complete_subtopic_revision(p_subtopic_id uuid)`**: Logs a completed revision on a subtopic, appends current date to `revision_log`, advances revision stage, and updates `next_due`.
6. **`undo_revision(p_topic_id uuid)`**: Pops the most recent entry from a topic's `revision_log` and reverts `next_due` to the previous stage.
7. **`undo_subtopic_revision(p_subtopic_id uuid)`**: Pops the most recent entry from a subtopic's `revision_log` and reverts `next_due`.
8. **`start_timer(p_subject text, p_topic text, p_activity text, p_start timestamptz)`**: Upserts an active timer row in `active_timer` for the calling user.
9. **`pause_timer()`**: Sets `paused_at` timestamp on caller's active timer row.
10. **`resume_timer()`**: Resets `paused_at` to null and adjusts `start_time` forward by the elapsed pause duration.
11. **`end_paused_timer()`**: Ends a paused timer session, calculating active duration before pausing.
12. **`update_running_start(p_start timestamptz)`**: Updates the start time of the active timer.
13. **`stop_timer(p_log_date date, p_start timestamptz, p_end timestamptz)`**: Saves a completed session into `time_log` and deletes caller's row from `active_timer`. Returns total seconds logged.
14. **`update_time_log(p_id uuid, p_start timestamptz, p_end timestamptz)`**: Updates start and end timestamps on a saved `time_log` entry.
15. **`create_group(p_name text)`**: Generates a unique 6-character random alphanumeric invite code, inserts a group, and adds the creator as admin.
16. **`join_group_by_code(p_code text)`**: Validates invite code and adds caller as a `member` of the group.
17. **`leave_group(p_group_id uuid)`**: Removes caller from the group membership table.
18. **`delete_group(p_group_id uuid)`**: Verifies caller is group admin, deletes all group members, and removes the group row.
19. **`update_group_name(p_group_id uuid, p_name text)`**: Verifies caller is group admin and updates the group's name.
20. **`my_groups()`**: Returns all groups joined by the caller along with member count and role.
21. **`group_live_status(p_group_id uuid)`**: Returns live studying status for all members in a group (studying state, active activity, and subject if permitted).
22. **`group_leaderboard(p_group_id uuid, p_start date, p_end date)`**: Aggregates total seconds studied per member within a given date range.
23. **`send_wakeup_poke(p_recipient uuid, p_title text, p_body text, p_action_route text)`**: Verifies 2-hour poke cooldown and creates a wake-up notification row for a peer.
24. **`claim_device_token(p_token text)`**: Associates an FCM device push token with the authenticated user in `device_tokens`.
25. **`calendar_status()`**: Queries `calendar_connections` to check if caller has an active Google Calendar integration.
26. **`pts_upsert_test(...)`**: Inserts or updates a Prelims Test Series test row.
27. **`pts_delete_test(p_id uuid)`**: Deletes a PTS test and cascades to associated topics.
28. **`pts_set_test_completed(p_id uuid, p_completed boolean)`**: Toggles overall test completion flag.
29. **`pts_add_topic(p_test_id uuid, p_label text)`**: Adds a study topic to an exam test.
30. **`pts_edit_topic(p_id uuid, p_label text)`**: Renames an exam topic.
31. **`pts_delete_topic(p_id uuid)`**: Deletes an exam topic.
32. **`pts_set_topic_done(p_id uuid, p_done boolean)`**: Marks exam topic complete and schedules initial revision based on `pts_revision_gaps`.
33. **`pts_complete_revision(p_topic_id uuid)`**: Logs revision completion for an exam topic and calculates next due date.
34. **`pts_undo_revision(p_topic_id uuid)`**: Reverts the last revision stage of an exam topic.
35. **`pts_cards()`**: Fetches all PTS tests for the user, including progress calculations and nested topic arrays.
36. **`pts_revisions_due()`**: Returns exam topics requiring revision bucketed into overdue, today, and next 7 days.
37. **`pts_dashboard()`**: Returns aggregated metrics (countdown to next test, overdue counts, due today counts, total tests).
38. **`pts_gaps()`**: Reads user's PTS revision intervals from settings.
39. **`user_today()`**: Returns the current date in Asia/Kolkata timezone.
40. **`load_syllabus_template(p_items json)` / `import_syllabus(p_items json)`**: Bulk loads syllabus topics and subtopics into `topics` and `subtopics` tables.

---

## 6. Background Jobs and APIs

All server endpoints are implemented under `src/app/api` and `src/app/actions`:

### 1. `/api/notifications/cron` (`src/app/api/notifications/cron/route.ts`)
- **Authentication**: Requires HTTP header `Authorization: Bearer <CRON_SECRET>`.
- **Method**: `GET` and `POST`.
- **Query Parameter**: `?type=MORNING | INACTIVITY_6PM | PENDING_8PM`.
- **Schedule (Vercel Cron in `vercel.json`)**:
  - `0 2 * * *` (02:00 UTC = 07:30 IST): `type=MORNING`.
    - Queries revisions due today from `topics` and `subtopics`.
    - Dispatches `MORNING_REVISION` notification with revision count.
    - Runs `checkAndSendTestReminder1Day` to alert users of tests scheduled for tomorrow.
  - `30 12 * * *` (12:30 UTC = 18:00 IST): `type=INACTIVITY_6PM`.
    - Checks hours logged today. If low/inactive, sends `INACTIVITY_6PM` check-in alert.
    - Runs `checkAndSendDailyFocusComplete` to reward users who achieved their daily target hours.
  - `30 14 * * *` (14:30 UTC = 20:00 IST): `type=PENDING_8PM`.
    - Checks pending revisions and pending classes for today.
    - Dispatches `PENDING_8PM` evening reminder.
    - Runs `checkAndSendDailyFocusComplete` if targets were reached later in the evening.
    - Runs `checkAndSendRevisionDueTomorrow` to preview upcoming revisions.
    - Runs `checkAndSendSyllabusMilestones` to celebrate reaching 25%, 50%, 75%, and 100% paper completion.
    - Runs `checkAndSendNcertProgress` for textbook completion milestones.
- **Delivery**: Inserts rows into the `notifications` table and calls `sendWebPushToUser` for VAPID browser push.

### 2. `/api/calendar/connect` (`src/app/api/calendar/connect/route.ts`)
- **Method**: `POST`.
- **Purpose**: Accepts a Google OAuth refresh token and email, and stores them in `calendar_connections` via the Supabase admin service-role client.

### 3. `/api/calendar/callback` (`src/app/api/calendar/callback/route.ts`)
- **Method**: `GET`.
- **Purpose**: OAuth 2.0 callback endpoint handling redirects from Google. Exchanges authorization `code` for session credentials, extracts `provider_refresh_token`, persists it to `calendar_connections`, and redirects back to `/classes?calendar_connected=true`.

### 4. `/api/calendar/sync` (`src/app/api/calendar/sync/route.ts`)
- **Method**: `POST`.
- **Purpose**: Obtains a fresh Google access token using the stored refresh token. Fetches user classes from `classes`, formats ISO datetimes with `Asia/Kolkata` timezone, and synchronizes events to Google Calendar using deterministic IDs (`c<clean-uuid>`).

### 5. Server Actions (`src/app/actions/notificationActions.ts`)
- `sendWakeUpPoke(recipientId)`: Validates 2-hour cooldown and invokes `send_wakeup_poke` RPC.
- `triggerStudyBreakNotification()`: Dispatches a 3-hour study break alert.
- `logDailyUserActivity()`: Upserts caller's activity timestamp into `user_activity_logs`.
- `getUserNotifications()`: Fetches the 30 most recent notifications for caller.
- `markNotificationAsRead(id)`: Marks an individual notification as read.
- `markAllNotificationsAsRead()`: Marks all unread notifications for caller as read.

---

## 7. Configuration

All environment variables used across client, server, and scripts:

| Variable Name | Required / Optional | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Required** | The base HTTPS URL for the remote Supabase project instance (e.g. `https://<project-ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Required** | Public Supabase anon key used by browser and server client instances for standard queries and session validation. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Required** | High-privilege secret key used server-side in API cron jobs, calendar token storage, and administrative operations. |
| `CRON_SECRET` | **Required** | Secret bearer token required to authenticate Vercel Cron requests to `/api/notifications/cron`. |
| `NEXT_PUBLIC_GOOGLE_CALENDAR_ENABLED` | Optional | Feature flag (`'true'` or `'false'`). Toggles visibility of Google Calendar connection cards and sync buttons on `/classes`. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_ID` | Optional | Google Cloud OAuth 2.0 Client ID for Google Calendar API token exchange. Required when calendar sync is enabled. |
| `GOOGLE_CLIENT_SECRET` / `GOOGLE_OAUTH_CLIENT_SECRET` | Optional | Google Cloud OAuth 2.0 Client Secret for Google Calendar API token exchange. Required when calendar sync is enabled. |
| `NEXT_PUBLIC_SITE_URL` | Optional | Canonical origin URL of the deployed web application (e.g. `https://revizora.app`). |
| `NEXT_PUBLIC_SUPPORT_TELEGRAM_URL` | Optional | Support and community Telegram link displayed in footer and help modals. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Optional | Public VAPID key passed to the browser service worker to generate push subscriptions. |
| `VAPID_PRIVATE_KEY` | Optional | Private VAPID key used by `web-push` on the server to sign outgoing Web Push payloads. |
| `VAPID_SUBJECT` | Optional | Contact URL or mailto address (e.g. `mailto:support@revizora.app`) identifying the push sender. |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Optional | Firebase Web API key for Firebase Cloud Messaging (FCM). |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Optional | Firebase Project ID for FCM configuration. |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Optional | Firebase Cloud Messaging Sender ID. |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Optional | Firebase Web Application ID. |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | Optional | Firebase Web Push certificate VAPID key. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Optional | JSON service account credentials for Firebase Admin SDK server-side push messaging. |
| `NODE_ENV` | Optional | Node environment (`'development'`, `'production'`, or `'test'`). |

---

## 8. Auth and Access

- **Authentication System**: Built on Supabase Auth. Users can sign in or sign up using either **Email + Password** or **Phone Number + Password**. Email confirmation is disabled by default in migration 006 to provide immediate onboarding.
- **Profile Initialization**: Upon successful signup, a record is created or upserted into `profiles` with default `avatar_id: 1` and display name, and cached locally in `localStorage` under `upsc_user_profile_cache`.
- **Route Protection**: Managed via Next.js middleware (`src/middleware.ts` and `src/lib/supabase/middleware.ts`).
  - Public routes: `/login`, `/signup`, `/forgot-password`, `/reset-password`, static assets (`/manifest.webmanifest`, `/sw.js`, images, icons), `/api/notifications/cron`, and `/api/calendar/*`.
  - Protected routes: All routes under `/(app)` (`/today`, `/focus`, `/revise`, `/pts`, `/try-again`, `/syllabus`, `/classes`, `/ncert`, `/groups`, `/analytics`, `/profile`, `/settings`, `/notifications`). Unauthenticated requests are redirected to `/login`.
  - Authenticated requests visiting auth pages (`/login`, `/signup`) are automatically redirected to `/`.
- **Google OAuth & Calendar Linking**: Users connect their Google Calendar account by calling `supabase.auth.linkIdentity({ provider: 'google', options: { scopes: 'https://www.googleapis.com/auth/calendar.events', queryParams: { access_type: 'offline', prompt: 'consent' } } })`, falling back to `signInWithOAuth` if manual linking is restricted. Stored refresh tokens allow server-side background calendar sync without requiring constant re-authentication.

---

## 9. Testing and Release

### Automated Test Suite
Revizora features a comprehensive test suite of **365 passing automated tests** across 68 test suites covering domain logic, security boundaries, parser resilience, and UI layouts:

```bash
# Run the complete automated test suite
npm test
```

Under the hood, `npm test` runs:
```bash
npx tsx --test "tests/**/*.test.ts" "src/**/*.test.ts"
```

Key test suites:
- `tests/unit-logic.test.ts`: Spaced repetition calculations, study hour allocations, Asia/Kolkata date helpers, and settings model defaults.
- `tests/pts-logic.test.ts`: PTS dashboard metrics, countdown arithmetic, and test series topic revisions.
- `tests/schemas-and-errors.test.ts`: Zod schema validation, Postgres/RLS error translation, and API route security checks.
- `tests/responsive-and-security.test.ts`: Upload denial-of-service limits (2 MB / 2,000 topics), route protection bypass verification, and stress testing.
- `tests/continuous-tour.test.ts`: Guided tour step transitions, storage state, and target validations.
- `tests/focus-timer-*.test.ts`: Focus timer pause/resume math, Android notification formatting, and session edit overlap validation.
- `tests/quiz-parser.test.ts`: Unit tests for plain text Q+A, key header rules, numbered statements, `< 4` options warning, corrupt PDF handling, XSS plain-text safety, scoring/wrong filter excluding unanswered, wrong-box detection, 60 MB upload limit, duplicate skipping, and repeated furniture stripping.
- `tests/quiz-fixtures.test.ts`: Real PDF fixture acceptance tests loaded from `QUIZ_FIXTURE_DIR` (skips cleanly when fixture files are missing).
- `tests/quiz-redo.test.ts`: Redo-wrong-only selection logic (`wrongQuestionNumbers`, excluding unanswered/no-key, order preservation, empty list hides button) and `translateError` mappings for `PGRST205`, `42P01`, and `42501`/RLS.

### Build and Lint Commands
```bash
# 1. Build Service Worker (inlines public Firebase credentials)
npm run build:sw

# 2. Build full Next.js production application
npm run build

# 3. Run ESLint code quality check
npm run lint

# 4. Start production server
npm start
```

### Git Branch and PR Workflow
- The `main` branch is protected and contains production-ready code.
- Contributors and AI tools must work in short-lived feature or fix branches branched directly from `origin/main` (e.g. `feature/<name>` or `fix/<name>`).
- Direct pushes to `main` are prohibited. All changes must be delivered via Pull Requests.
- PRs must pass automated tests (`npm test`) and maintain documentation synchronization before merging.

### Database Migration Rule
- **Production SQL is NEVER executed automatically by AI agents or scripts.**
- All schema additions, triggers, and RPC functions are authored as numbered `.sql` migration files in `supabase/migrations/`.
- Production SQL is inspected and executed manually by the project owner in the Supabase Dashboard SQL Editor.

---

## 10. Known Issues and Open Items

1. **RPC Name Discrepancy in `src/lib/rpc/groups.ts`**:
   `groupLiveStatusRpc` calls `supabase.rpc('group_members_status', params)`, whereas migration `005_fix_groups_functions.sql` and `Database` type define the function as `group_live_status`.
2. **Database Types Missing Recent Tables**:
   `src/types/database.ts` does not include types for `push_subscriptions` (migration 008), `calendar_connections` (used in calendar sync), or `device_tokens` (used in `devices.ts`).
3. **Database Types Missing Recent RPCs**:
   The `Database['public']['Functions']` interface in `src/types/database.ts` is missing declarations for `delete_group`, `update_group_name`, `send_wakeup_poke`, `claim_device_token`, `calendar_status`, and `import_syllabus`.
4. **Missing `venue` Column Fallback**:
   Because the `venue` column on the `classes` table was added in a later migration, older database instances may throw error code `42703` / `PGRST204`. `src/lib/rpc/classes.ts` includes defensive logic (`isMissingVenueError`) that retries inserts without venue.
5. **ESLint Errors on React 19 Compiler Rules**:
   `npm run lint` flags warnings and errors primarily related to `react-hooks/set-state-in-effect` (calling `setMounted(true)` synchronously in `useEffect`) and `@typescript-eslint/no-explicit-any` casts in legacy hooks (`use-syllabus.ts`, `use-classes-data.ts`).
6. **Untracked Local Mockup Assets**:
   Local reference screenshots `scratchpad/install-popup-laptop.png` and `scratchpad/install-popup-phone.png` remain untracked in the working copy.

---

## 11. How to Add a Feature

Checklist for contributors and AI tools before making changes:

- [ ] **1. Read This Specification First**: Familiarize yourself with the existing data model, RPC patterns, and date conventions (`getKolkataTodayString()`).
- [ ] **2. Create a Feature Branch**: Always branch from `origin/main` (`git checkout -b feature/<feature-name> origin/main`).
- [ ] **3. Preserve Protected Files**: Never modify `.env.local`, never delete app files, and never touch `main` directly.
- [ ] **4. Write Migrations Carefully**: If database changes are needed, create a new file in `supabase/migrations/` (e.g. `010_<name>.sql`). Do not attempt to run SQL against production.
- [ ] **5. Follow Existing UI Conventions**:
  - Use Tailwind CSS with dark mode support (`bg-[#E6ECF5] dark:bg-[#0B1220]`).
  - Use `GlassCard` and `GlassCardInner` for container cards.
  - Use Lucide React icons.
  - Use `translateError` for user-facing friendly error messages.
- [ ] **6. Add Automated Unit Tests**: Create a dedicated test file in `tests/<feature-name>.test.ts` covering happy paths, edge cases, and boundary dates.
- [ ] **7. Verify All Tests Pass**: Run `npm test` and ensure all test suites pass without regression.
- [ ] **8. Update Documentation in the Same PR**: Update `docs/REVIZORA_SPEC.md` to reflect any new routes, features, environment variables, or database tables.
- [ ] **9. Submit a Pull Request**: Provide a clear description and wait for maintainer review.

---

## 12. Changelog

Derived from the repository commit and pull request history:

- **2026-12-24** (`feature/pdf-quiz`): Added `/try-again` route ("Try Again") for browser-only PDF/TXT practice sets, Format A & Format B answer key parsing, structured explanations, prototype-aligned runner/results/review screens, redo-wrong-only attempts (`scope`/`question_numbers` on `quiz_attempts` in migration `016_pdf_quiz.sql`), `translateError` table-missing (`PGRST205`/`42P01`) and RLS messages, exact `pdfjs-dist@5.6.205` dependency, and `tests/quiz-parser.test.ts` + `tests/quiz-fixtures.test.ts` + `tests/quiz-redo.test.ts`.
- **2026-11-13** (`feature/install-app-popup`, PR #45): Added "Install Revizora on your phone" PWA install popup with platform detection, tour integration, and profile persistence.
- **2026-11-13** (`fix/hide-calendar-buttons`, PR #44): Conditionally hid Google Calendar sync buttons and status cards behind `NEXT_PUBLIC_GOOGLE_CALENDAR_ENABLED`.
- **2026-11-12** (`fix/notification-templates`, PR #43): Synchronized and updated notification templates in `notificationTemplates.json` and updated test assertions.
- **2026-11-12** (`feature/google-calendar-sync`, PR #42): Implemented Google Calendar OAuth connection, deterministic class event synchronization, and reconnect handling.
- **2026-11-12** (`feature/study-sections`, PR #41): Introduced dynamic study sections model (up to 10 sections), custom section names, and 390px mobile-optimized UI.
- **2026-11-12** (`feature/focus-phone-notification`, PR #40): Implemented persistent Android timer notification with Pause/Resume/Stop actions and service worker routing.
- **2026-11-12** (`feature/edit-group-and-time-log`, PR #39): Enabled editing saved study session bounds with collision validation and allowed admins to edit group names.
- **2026-11-12** (`feature/tour-continuous`, PR #38): Implemented 21-step continuous cross-page guided onboarding tour with returning-user modal and replay button.
- **2026-11-10** (`fix/test-suite-after-exam-changes`, PR #37): Updated test suite assertions following Prelims Test Series route and schema updates.
- **2026-11-10** (`chore/remove-old-tour`, PR #36): Removed legacy Onborda and v2 tour implementations in favor of the continuous tour engine.
- **2026-11-10** (`feat/upload-modal-simplify`, PR #35): Simplified timetable and syllabus upload modal flow and added AI prompt templates.
- **2026-11-10** (`feat/today-layout`, PR #34): Modernized Today dashboard card layout, action triggers, and progress rings.
- **2026-11-10** (`todo-exam-items`, PR #33): Added multi-item batch selection for exam revision topics to the To-Do FAB.
- **2026-11-09** (`syllabus-collapsed-by-default`, PR #32): Made syllabus subjects and topics collapsed by default with Expand All / Collapse All controls.
- **2026-11-09** (`settings-revision-gap-note`, PR #31): Added explanatory notes for syllabus vs PTS test revision gap intervals.
- **2026-11-09** (`fix-settings-label-case`, PR #30): Normalized label case handling in settings allocation rules.
- **2026-11-09** (`venue-display-today`, PR #29): Added venue display to today's classes card and fallback error handling for missing venue column.
- **2026-11-09** (`fix-classes-sort-by-date`, PR #28): Fixed upcoming classes sorting by earliest date/time and past classes by most recent date.
- **2026-11-09** (`fix-classes-status-sync`, PR #27): Synchronized class status updates with Today dashboard class hour calculations.
- **2026-11-09** (`focus-page-text`, PR #26): Cleaned up helper text and activity descriptions on the Focus page.
- **2026-11-09** (`classes-upload-venue`, PR #25): Added venue column parsing support in timetable CSV and JSON uploads.
- **2026-11-09** (`settings-rules-text`, PR #24): Refined guidance copy for study time allocation tiers in settings.
- **2026-11-09** (`fix-date-picker-mobile`, PR #23): Fixed mobile popover clipping by setting collision-aware right-alignment on time and date pickers.
- **2026-11-09** (`remove-header-text`, PR #22): Streamlined header layouts across core views.
- **2026-11-09** (`today-clickable-cards`, PR #21): Made summary cards on Today dashboard clickable links routing to Revise, Focus, and Classes.
- **2026-11-08** (`fix-notification-routes`, PR #20): Corrected notification deep-link routing for Android notifications and push alerts.
- **2026-11-07** (`feature-coffee-button`, PR #19): Added "Buy me a coffee" creator support button to the global layout.
- **2026-11-07** (`help-telegram-links`, PR #18): Added Telegram community and support links.
- **2026-11-07** (`notify-group2-daily`, PR #17): Added daily evening 8 PM cron notifications with syllabus and NCERT milestones.
- **2026-11-07** (`notify-daily-focus-complete`, PR #16): Added automated daily focus target completion notifications.
- **2026-11-07** (`fix-push-sender`, PR #15): Fixed Web Push VAPID payload signing and notification dispatch.
- **2026-11-07** (`fix-device-token-claim`, PR #14): Added `claim_device_token` RPC and device token management for FCM.
- **2026-11-07** (`security-remove-preview-bypass`, PR #13): Hardened middleware route protection against unauthorized `?preview=true` bypasses.
- **2026-11-07** (`fix-revise-todo-sync`, PR #12): Synchronized revision completion state between Revise queues and To-Do lists.
- **2026-11-07** (`friendly-error-pages`, PR #11): Added error boundaries and friendly error translation for Postgres and RLS errors.
- **2026-11-06** (`fix-classes-dropdown-clipping`, PR #10): Fixed status dropdown clipping inside fixed-height scroll containers.
- **2026-11-06** (`subtopic-revisions`, PR #5): Added per-subtopic revision scheduling and automatic parent topic recalculation triggers.
- **2026-11-06** (`login-email-only`, PR #4): Added dedicated email/phone detection and authentication flows.
