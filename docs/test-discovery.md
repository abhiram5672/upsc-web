# Project Discovery Report: UPSC Web ("upsc_web")

**Date:** 2026-11-06  
**Target Project:** UPSC Web Application (`upsc_web`)  
**Directory:** `d:\Projects\upsc_web`  
**Git Branch:** `test-suite` (created from `main` @ commit `8a8b8cc`)

---

## 1. Project Overview & Architecture

`upsc_web` is a modern full-stack web application designed for civil services exam preparation tracking. It implements syllabus coverage tracking, spaced repetition revision intervals, Pomodoro/stopwatch study timers, class timetables, NCERT completion checklists, Prelims Test Series (PTS) exam scheduling, peer study groups with realtime status, analytics charts, and push notification automation.

### Technical Stack & Runtime
- **Runtime:** Node.js `v26.13.0` with npm `11.20.0`
- **Language:** TypeScript 5 (`tsconfig.json` targeting ES2017 with Next.js plugin and `@/*` path alias)
- **Framework:** Next.js `16.4.3` (App Router architecture with Turbopack)
- **UI Library:** React `19.3.0` & React DOM `19.3.0`
- **Styling & Components:** Tailwind CSS `^4`, `@base-ui/react: ^1.9.0`, `lucide-react`, `tw-animate-css`, `class-variance-authority`, `shadcn`
- **Data Fetching & State:** `@tanstack/react-query: ^5.105.1`
- **Backend & Database:** Supabase (`@supabase/supabase-js: ^2.118.0`, `@supabase/ssr: ^0.12.7`) with PostgreSQL, RLS policies, and RPC stored procedures
- **Validation:** `zod: ^4.6.7`
- **Notifications & Push:** `web-push: ^3.6.7`, `firebase: ^13.2.0`, Web Push Service Worker (`public/sw.js`, `public/firebase-messaging-sw.js`)
- **Hosting & Deployment:** Vercel (`vercel.json`) with scheduled cron triggers

---

## 2. Directory Tree Structure

*(Excluding `node_modules`, `.next`, `package-lock.json`, and build cache)*

```
upsc_web/
├── AGENTS.md
├── README.md
├── components.json
├── eslint.config.mjs
├── next-env.d.ts
├── next.config.ts
├── package.json
├── tsconfig.json
├── vercel.json
├── public/
│   ├── firebase-messaging-sw.js           # FCM service worker
│   ├── manifest.json                      # PWA manifest
│   ├── sw.js                              # Main service worker
│   └── templates/                         # Import CSV/JSON templates
│       ├── exams-example.csv
│       ├── exams-example.json
│       ├── syllabus-example.csv
│       ├── syllabus-example.json
│       └── upsc-gs-template.json
├── scripts/
│   └── build-sw.js                        # Service worker build script
├── src/
│   ├── middleware.ts                      # Supabase session refresh middleware
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx                     # Root HTML layout with fonts & providers
│   │   ├── page.tsx                       # Landing / redirect page
│   │   ├── (auth)/                        # Authentication routes
│   │   │   ├── login/page.tsx
│   │   │   ├── signup/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── reset-password/page.tsx
│   │   ├── (app)/                         # Authenticated application shell
│   │   │   ├── layout.tsx                 # App layout with navigation & theme
│   │   │   ├── today/page.tsx             # Daily focus & dashboard view
│   │   │   ├── focus/page.tsx             # Live study stopwatch & timer
│   │   │   ├── syllabus/page.tsx          # Syllabus breakdown & topic tracker
│   │   │   ├── revise/page.tsx            # Spaced repetition revision dashboard
│   │   │   ├── pts/page.tsx               # Prelims Test Series manager
│   │   │   ├── pts-tests/page.tsx         # PTS tests catalog
│   │   │   ├── classes/page.tsx           # Class schedules & attendance
│   │   │   ├── ncert/page.tsx             # NCERT Class 6-12 chapter tracker
│   │   │   ├── groups/page.tsx            # Study groups directory
│   │   │   ├── groups/[id]/page.tsx       # Live group status & leaderboard
│   │   │   ├── analytics/page.tsx         # Study time metrics & graphs
│   │   │   ├── settings/page.tsx          # Study rules & revision gaps settings
│   │   │   └── profile/page.tsx           # User profile & subject privacy
│   │   └── api/
│   │       └── notifications/
│   │           └── cron/
│   │               ├── route.ts           # Cron notification dispatch handler
│   │               └── cron.test.ts       # Test for cron route
│   ├── components/
│   │   ├── features/                      # Feature-specific view components
│   │   │   ├── analytics/analytics-view.tsx
│   │   │   ├── classes/classes-view.tsx
│   │   │   ├── focus/focus-view.tsx
│   │   │   ├── groups/groups-view.tsx, group-detail-view.tsx
│   │   │   ├── ncert/ncert-view.tsx, chapter-modal.tsx
│   │   │   ├── notifications/notifications-view.tsx
│   │   │   ├── pts/pts-view.tsx, pts-test-card.tsx, pts-test-modal.tsx
│   │   │   ├── revise/revise-view.tsx
│   │   │   ├── settings/settings-view.tsx
│   │   │   ├── syllabus/syllabus-view.tsx, topic-card.tsx
│   │   │   └── today/today-view.tsx
│   │   ├── layout/app-layout.tsx
│   │   └── ui/                            # Base UI primitives (button, input, card, etc.)
│   ├── hooks/                             # React Query & custom business hooks
│   └── lib/                               # Core domain logic & utilities
│       ├── allocation.ts                  # Daily study hours allocation logic
│       ├── auth.ts                        # Auth helpers & session checks
│       ├── kolkata-date.ts                # Asia/Kolkata timezone calculations
│       ├── pts.ts                         # PTS calculations, metrics & bucketing
│       ├── revisions.ts                   # Spaced repetition bucketing & next due date
│       ├── settings.ts                    # App settings models & parsing
│       ├── time.ts                        # Timezone re-exports
│       ├── utils.ts                       # Classnames merger helper
│       ├── pts/                           # PTS file upload & parsing
│       │   ├── parse-upload.ts
│       │   └── upload-schema.ts
│       ├── syllabus/                      # Syllabus file upload & parsing
│       │   ├── parse-upload.ts
│       │   ├── upload-schema.ts
│       │   ├── upsc-template.json
│       │   └── optional/
│       ├── utils/
│       │   ├── notificationHelper.ts      # Template generator & interpolation
│       │   └── sendWebPush.ts             # VAPID web push dispatcher
│       └── supabase/                      # Supabase client, server, and middleware
│           ├── client.ts
│           ├── server.ts
│           └── middleware.ts
└── supabase/
    ├── functions/calendar-sync/           # Edge function for Google Calendar sync
    └── migrations/                        # SQL schema & migrations (001 to 009)
```

---

## 3. Entry Points & Handlers

1. **Client & Server Application Entry:**
   - Root Layout: `src/app/layout.tsx` wraps `QueryProvider`, font definitions, and `ThemeContext`.
   - Middleware: `src/middleware.ts` intercepts requests, refreshes Supabase auth cookies, and manages authenticated session redirects.
   - Root Route: `src/app/page.tsx` checks session; redirects unauthenticated visitors to `/login` and authenticated users to `/today`.

2. **Routes & Screens:**
   - **Auth:** `/login`, `/signup`, `/forgot-password`, `/reset-password`
   - **Core App Views:**
     - `/today`: Today overview, mandatory study requirements vs logged time.
     - `/focus`: Live study stopwatch with start, pause, manual adjust, and activity logging (`ca`, `aw`, `rev`).
     - `/syllabus`: Hierarchical syllabus navigator with completion checkmarks, subtopic editing, and CSV/JSON upload.
     - `/revise`: Overdue, Today, and Upcoming (7 days) revision queue.
     - `/pts`: Prelims Test Series catalog, topic checklists, and CSV/JSON exam schedule upload.
     - `/classes`: Daily timetable tracking with duration calculation and attendance status.
     - `/ncert`: Class 6–12 chapter checklist categorized by subject.
     - `/groups` & `/groups/[id]`: Study groups with realtime active study indicators and leaderboards.
     - `/analytics`: Study hour distribution charts and historical trend visualizations.
     - `/settings`: Revision intervals, daily study target rules, and theme preferences.
     - `/profile`: Aspirant name, email, and group privacy toggles.

3. **Server Handlers & API Routes:**
   - `/api/notifications/cron`: Next.js Route Handler supporting `GET` and `POST` for automated push notification dispatch triggered by Vercel Cron.

4. **Background Jobs & Triggers:**
   - Vercel Cron (`vercel.json`): Triggers `/api/notifications/cron?type=MORNING` (01:30 UTC / 07:00 IST), `INACTIVITY_6PM` (12:30 UTC / 18:00 IST), and `PENDING_8PM` (14:30 UTC / 20:00 IST).
   - Service Workers: `public/sw.js` and `public/firebase-messaging-sw.js` handle background push notification display and clicks.
   - Realtime Listeners: `RealtimeNotificationListener.tsx` listens to Supabase websocket broadcast on `notifications` and `active_timer`.

---

## 4. User-Facing Features & Dependencies

### User-Facing Features
1. **Authentication:** Email & password authentication with password reset and display name persistence.
2. **Daily Targets:** Dynamic study hour allocation for Current Affairs (CA), Answer Writing (AW), and Revision (Rev) calculated against scheduled class hours.
3. **Syllabus & Upload:** Preloaded UPSC GS syllabus + optional subjects with support for custom JSON/CSV syllabus uploads.
4. **Spaced Repetition Engine:** Review scheduling based on customizable gaps (1, 7, 30 days) calculated in Asia/Kolkata timezone.
5. **Study Stopwatch:** Stopwatch timer with auto-sync to Supabase `active_timer` and session logging in `time_log`.
6. **PTS Exam Manager:** Test schedule tracking with auto-generated test numbers, topic coverage checklists, and JSON/CSV upload.
7. **Class Timetable:** Logging start/end times with duration and attendance status.
8. **NCERT Tracker:** Comprehensive Class 6–12 chapter tracker with status filters.
9. **Social Study Groups:** Real-time indicator showing which peer is studying live; daily/weekly/monthly study leaderboards.
10. **Pop-Culture Notifications:** Push notifications with template interpolation and Malayalam pop-culture motivational messages.

### External Dependencies & Services
- **Supabase Cloud:** Database, Auth, Storage, and Realtime websocket service.
- **Firebase:** Cloud Messaging Web SDK.
- **Web Push Protocol:** Direct VAPID payload delivery via `web-push`.
- **Vercel Infrastructure:** Serverless edge execution and Cron job scheduling.

---

## 5. Configuration & Secrets Handling

### Identified Secrets & Environment Variables
- `.env.local` contains:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - `NEXT_PUBLIC_FIREBASE_API_KEY`
  - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
  - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
  - `NEXT_PUBLIC_FIREBASE_APP_ID`
  - `NEXT_PUBLIC_FIREBASE_VAPID_KEY`
  - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
  - `VAPID_PRIVATE_KEY`
  - `VAPID_SUBJECT`
- **Missing Secrets in Environment:**
  - `CRON_SECRET` (Required by `/api/notifications/cron/route.ts` line 20)
  - `SUPABASE_SERVICE_ROLE_KEY` (Required by `/api/notifications/cron/route.ts` line 30)
  - *Impact:* The cron route returns HTTP 500 when called because these variables are undefined in `.env.local`.

---

## 6. Existing Tests & Test Runner Analysis

### Test Runner
- **Existing Framework:** The project was built using the **Node.js built-in test runner** (`node:test` and `node:assert`).
- **Execution Mechanism:** Node `v26.13.0` executes TypeScript tests directly using `npx tsx --test`.
- **Existing Test Coverage:**
  1. `src/app/api/notifications/cron/cron.test.ts` (4 tests) - *Failing (HTTP 500)*
  2. `src/lib/firebase/firebase.test.ts` (10 tests) - *Passing*
  3. `src/lib/syllabus/load-optional.test.ts` (5 tests) - *Passing*
  4. `src/lib/syllabus/parse-upload.test.ts` (5 tests) - *Passing*
  5. `src/lib/syllabus/upload-flow.test.ts` (3 tests) - *Passing*
  6. `src/lib/utils/notificationHelper.test.ts` (6 tests) - *1 failing (Flaky text match)*
- **Baseline Test Result:** 33 total tests (28 passed, 5 failed, 0 skipped).

---

## 7. Assumptions & Testing Scope

1. **Test Runner Choice:** `npx tsx --test` will be the unified command to run all existing and new tests across the project.
2. **Test File Organization:** In accordance with prompt instructions, new tests will be implemented in a dedicated `/tests` root folder, cleanly separating test suites from application code while keeping existing `src/**/*.test.ts` files intact.
3. **Network Isolation:** Unit and validation tests will run with local mock fixtures and schemas rather than mutating live Supabase production tables.
