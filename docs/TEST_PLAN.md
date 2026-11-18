<<<<<<< HEAD
# Revizora Complete Test Plan
=======
﻿# Revizora Complete Test Plan
>>>>>>> test/security

Version 1.0 | Status: Draft for review | Application: Revizora (Next.js 16, Supabase, Web Push, Firebase) | Reference: REVIZORA\_SPEC.md

## 1. Document Control

| Item | Detail |
| --- | --- |
| Document owner | Project owner |
| Test executor | QA lead, with Antigravity agent support |
| Approvers | Project owner |
| Review cycle | Before each release and after every major feature |

## 2. Purpose

This plan defines how Revizora will be tested before release. It sets the scope, test levels, environments, test cases, security and responsiveness checks, defect handling, and the criteria that decide whether a build is ready to ship. Its main goal is to confirm that student study data stays private and correct, that daily study targets and spaced revision schedules calculate accurately, and that the app works on the phones students actually use.

## 3. Scope

### 3.1 In scope

- All routes in the spec, section 3 (Today, Focus, Revise, PTS, Syllabus, Classes, NCERT, Groups, Notifications, Analytics, Profile, Settings, and the auth pages).
- Features in spec section 4: study sections and allocation, focus timer, revision queues, syllabus, classes and timetable upload, Google Calendar sync (behind its feature flag), PTS tracker, accountability groups, notifications, guided tour, Android timer notification, PWA install popup, NCERT tracker, and the To-Do FAB.
- Backend: Supabase schema, RLS policies, RPC functions, migrations 001 to the latest, and Edge Functions (calendar-sync).
- API routes: /api/notifications/cron, /api/calendar/connect, /api/calendar/callback, /api/calendar/sync.
- Security, responsiveness, accessibility, performance, and offline behaviour.

### 3.2 Out of scope (for this version)

- Load testing beyond the expected maximum of one hundred concurrent users (to be planned separately).
- Third-party service internals (Google, Firebase, Supabase) beyond verifying our integration.
- Native iOS builds, which do not exist yet.
- Content accuracy of UPSC syllabus data, which is reviewed separately by subject experts.

## 4. Test Objectives

1. Verify that every functional requirement in the spec works as described.
2. Verify that users can only access their own data, including through the API, RPC, and realtime channels.
3. Verify that date, time, and spaced repetition calculations are correct in the Asia/Kolkata time zone.
4. Verify that the app is usable and readable on phones from 360px to desktop widths, in light and dark mode.
5. Identify defects early, classify them by severity, and track them to closure.
6. Produce evidence that supports a release decision.

## 5. Test Strategy

### 5.1 Test levels

| Level | Purpose | Executed by | Trigger |
| --- | --- | --- | --- |
| L1 Unit and logic | Pure functions: allocation tiers, SRS intervals, timer math, parsers, validators | Developer and agent | Every commit (CI) |
| L2 Database and RLS | Migrations, constraints, RLS, RPC behaviour | Agent, reviewed by QA | Every migration, nightly |
| L3 API | Route handlers, auth guards, input validation, cron security | Agent | Every PR touching routes |
| L4 Component | React components, forms, modals, upload flows | Agent | Every PR touching UI |
| L5 End-to-end | Full user journeys in a real browser | QA and agent | Before each release, nightly |
| L6 Responsive and visual | Layouts at multiple viewports, dark and light mode | QA | Before each release |
| L7 Security | Authorisation, injection, session, upload abuse, dependency scan | Security reviewer | Before each release, monthly |
| L8 Device and PWA | Install popup, service worker, Android notification, push | QA on real devices | Before each release |
| L9 Non-functional | Performance, offline, concurrency, backup and restore | QA | Before each release |
| L10 User acceptance | Real aspirants complete set tasks | Project owner with beta users | Before public release |

### 5.2 Test types

Functional, regression, smoke, security, usability, accessibility, compatibility, performance, and exploratory testing. Exploratory sessions are time-boxed (60 minutes) and recorded.

### 5.3 Approach

Risk-based. Areas handling personal data, time calculations, and the cron notifications receive the most depth. Each release runs a smoke suite first. Failures in the smoke suite stop further testing until resolved.

## 6. Test Environment and Data

### 6.1 Environments

| Environment | Purpose | Database | Rules |
| --- | --- | --- | --- |
| Local | Developer runs | Supabase local or dedicated test project | Safe to reset |
| Staging | Release candidate testing | Dedicated staging project, never production | Reset before each cycle |
| Production | Live users | Production project | No test data, no agent access, changes only via reviewed migrations |

### 6.2 Browsers and devices

| Category | Target |
| --- | --- |
| Desktop | Chrome (latest two versions), Edge, Firefox, Safari (macOS) |
| Android | Chrome on a mid-range device (4 GB RAM) and a low-end device (2 GB RAM or less), Samsung Internet |
| iOS | Safari on iPhone (latest iOS and one version earlier) |
| Viewports | 360px, 390px, 414px, 768px tablet, 1280px, 1920px |

### 6.3 Test data

- Seed accounts: at least four users (User A, User B, admin of a group, a non-member), plus one user with no data (new user).
- Standard syllabus upload file (CSV and JSON), a timetable file with a venue column and one without, and an oversize file (above 2 MB) for limit tests.
- A PTS schedule file with varied test types (PTS, CSAT, ART, COMP, MOCK, OWN).
- All seed data is stored in version control under `tests/fixtures/` so results are reproducible.

## 7. Roles and Responsibilities

| Role | Responsibility |
| --- | --- |
| Project owner | Approves the plan, makes release decisions, runs the database migrations manually |
| QA lead | Owns the test plan, test log, defect triage, and reports |
| Developer | Fixes defects, writes unit tests for new code |
| Security reviewer | Runs security tests and reviews findings |
| Antigravity agent | Writes and runs automated tests on test branches; reports findings; does not change production or feature code without approval |
| Beta testers | Complete acceptance tasks and report usability issues |

## 8. Entry and Exit Criteria

### 8.1 Entry criteria (testing can start when)

- The build passes `npm run build` and `npm run lint` without errors.
- Known issues from spec section 10 are resolved or documented with a workaround.
- The staging environment is provisioned and seeded.
- The test branch is created from `origin/main`.

### 8.2 Exit criteria (release can proceed when)

- All smoke tests pass.
- `npm test` passes with no regressions from the baseline.
- Zero open critical or high severity defects.
- Medium defects have an agreed fix date or documented workaround.
- 100% of RLS and route-protection tests pass.
- 95% of end-to-end journeys pass on the primary browsers.
- Responsive checks pass at all viewports in section 6.2.
- The privacy policy and data deletion flow have been verified.
- The project owner has signed off.

## 9. Requirements Traceability

Every requirement in the spec maps to one or more test areas. The full matrix is maintained in the test log, with one row per requirement and columns for test IDs, status, and last run date.

| Spec feature | Test IDs | Levels |
| --- | --- | --- |
| Study sections and allocation | ALC-001 to ALC-020 | L1, L4, L5 |
| Focus timer and session edit | FOC-001 to FOC-025 | L1, L2, L4, L5 |
| Android timer notification | NOT-A01 to NOT-A08 | L8 |
| Revision queues and SRS | REV-001 to REV-025 | L1, L2, L5 |
| Syllabus tracking and uploads | SYL-001 to SYL-025 | L1, L3, L4, L5 |
| Classes and timetable upload | CLS-001 to CLS-025 | L1, L3, L4, L5 |
| Google Calendar sync | CAL-001 to CAL-015 | L3, L5 |
| PTS tracker | PTS-001 to PTS-020 | L1, L2, L5 |
| Accountability groups | GRP-001 to GRP-025 | L2, L5, L7 |
| Notifications and templates | NOT-001 to NOT-020 | L1, L3, L5 |
| Guided tour | TUR-001 to TUR-010 | L4, L5 |
| PWA install popup | PWA-001 to PWA-008 | L5, L8 |
| NCERT tracker | NCE-001 to NCE-010 | L4, L5 |
| To-Do FAB | TDO-001 to TDO-010 | L4, L5 |
| Auth and route protection | AUT-001 to AUT-020 | L3, L5, L7 |
| Settings and profile | SET-001 to SET-015 | L4, L5 |
| Analytics | ANA-001 to ANA-010 | L2, L5 |

## 10. Representative Test Cases

The full case list lives in the test log. The cases below set the standard for the detail and format expected.

### 10.1 Security and data isolation

| ID | Title | Steps | Expected result | Priority |
| --- | --- | --- | --- | --- |
| SEC-001 | User cannot read another user's study sessions | Log in as User A, request User B's time\_log rows via the API | Zero rows returned or request denied | Critical |
| SEC-002 | User cannot update another user's syllabus | As User A, send an update for a topic owned by User B | Update rejected, no rows changed | Critical |
| SEC-003 | Preview bypass blocked | Request a protected route with `?preview=true` while logged out | Redirect to /login | Critical |
| SEC-004 | Authenticated user redirected from auth pages | Log in, visit /login | Redirect to / | High |
| SEC-005 | Cron endpoint requires secret | Call /api/notifications/cron without the secret header | HTTP 401 or 403, no notifications sent | Critical |
| SEC-006 | Group membership enforced | As non-member, request /groups/\[id\] data for that group | Access denied | Critical |
| SEC-007 | Poke cooldown enforced server-side | Send two wake-up pokes within 2 hours from the UI and directly via the RPC | Second poke rejected by the server, not only the UI | High |
| SEC-008 | Upload size limit enforced | Upload a 3 MB CSV | Rejected with friendly error | High |
| SEC-009 | Upload row limit enforced | Upload a file with 2,500 topics | Rejected at 2,000 | High |
| SEC-010 | Script injection in names blocked | Set display name, group name, or topic to a script tag | Stored as text, rendered escaped, no script runs | Critical |
| SEC-011 | Calendar tokens not exposed | Inspect client responses and storage after connecting Google Calendar | No refresh token in browser | Critical |
| SEC-012 | Session expiry handled | Let the session expire, perform an action | User prompted to log in again, no data loss silently | High |
| SEC-013 | Password reset works only with valid link | Use an expired or altered reset link | Rejected | High |
| SEC-014 | Realtime channels filtered per user | Subscribe to realtime as User A, change User B's rows | No event received for User B's rows | Critical |

### 10.2 Functional: study logic

| ID | Title | Steps | Expected result | Priority |
| --- | --- | --- | --- | --- |
| ALC-001 | Target at 0 class hours | Set tiers, attend 0 classes | Default tier target shown | High |
| ALC-002 | Target at boundary 4 hours | Attend exactly 4 hours | Tier for 4h applied, not the 0h tier | High |
| ALC-003 | Target recalculates on attendance change | Mark class Attended, then Missed | Today targets update each time | High |
| FOC-001 | Pause and resume time math | Start, run 60s, pause 30s, resume, stop after 60s more | Logged duration 120s | Critical |
| FOC-002 | Session edit collision | Edit a session to overlap another | Validation error, no save | High |
| FOC-003 | End time before start time | Set end earlier than start | Validation error | High |
| REV-001 | Stage progression | Log revision at stage 0, 1, 2 | Next due dates follow 1, 7, 30 days | Critical |
| REV-002 | Undo restores previous stage | Log, then undo | Stage and due date restored | High |
| REV-003 | Midnight boundary (Kolkata) | Log a revision at 23:59 and 00:01 IST | Correct bucket for each day | Critical |
| REV-004 | Overdue bucket | Set due date two days ago | Appears in Overdue only | High |
| PTS-001 | PTS revision gaps | Complete a PTS topic | Revisions scheduled at 1, 2, 4, 7 days | Critical |
| PTS-002 | Countdown to next test | Next test tomorrow | Shows 1 day remaining | Medium |
| CLS-001 | Upcoming classes sorted | Add classes on different dates | Sorted earliest date and time first | Medium |
| CLS-002 | Venue fallback on old schema | Insert class where venue column missing | Retry without venue succeeds | High |
| SYL-001 | Subtopic revision avoids duplicates | Complete a topic with subtopics | Only subtopic queue entries, no parent duplicate | High |
| GRP-001 | Leaderboard periods | Study sessions across day, week, month boundaries | Totals match each period | High |
| NOT-001 | Template variable interpolation | Trigger notification with count and task\_name | Variables replaced, none left as braces | High |

### 10.3 Upload and import

| ID | Title | Steps | Expected result | Priority |
| --- | --- | --- | --- | --- |
| UPL-001 | Valid CSV syllabus | Upload standard file | All topics created | High |
| UPL-002 | Malformed CSV | Upload with missing columns | Clear error, no partial import | High |
| UPL-003 | JSON with extra fields | Upload JSON with unknown keys | Known fields imported, unknown ignored or rejected clearly | Medium |
| UPL-004 | Duplicate topic names | Upload duplicates | Handled consistently, no crash | Medium |
| UPL-005 | Non-English characters | Upload Malayalam text | Stored and displayed correctly | High |

### 10.4 Auth

| ID | Title | Steps | Expected result | Priority |
| --- | --- | --- | --- | --- |
| AUT-001 | Sign up with email | Complete signup | Profile created with avatar\_id 1 | Critical |
| AUT-002 | Sign up with phone | Complete signup with phone | Profile created | High |
| AUT-003 | Wrong password | Login with wrong password | Friendly error, no account details leaked | High |
| AUT-004 | Forgot password email | Request reset | Email sent, link works once | High |
| AUT-005 | Account deletion | Delete account from app | User and all personal rows removed | Critical |

## 11. Responsiveness and UI

### 11.1 Viewport matrix

Each core screen (Today, Focus, Revise, Syllabus, Classes, Groups, Settings) is checked at 360px, 390px, 414px, 768px, 1280px, and 1920px.

### 11.2 Checks at each viewport

- No horizontal scrolling on the page body.
- Text readable without zoom, with a minimum body size of 14px on mobile.
- Modals and popovers not clipped; date and time pickers open fully on mobile.
- Buttons at least 44px tall on touch screens.
- Dark and light mode both readable; contrast meets WCAG AA.
- Fixed headers and the To-Do FAB do not cover content or the browser bar.
- Safe-area insets respected on notched phones.

### 11.3 Visual regression

Screenshot comparison for the main screens at 390px and 1280px, in both themes. Any visual change is reviewed by QA before approval.

## 12. Accessibility

Target WCAG 2.2 Level AA.

- Keyboard: every control reachable and operable with Tab, Enter, and Escape; visible focus indicator.
- Screen reader: labels on all inputs and icon buttons; timer announcements are not excessive.
- Colour: status is never shown by colour alone (overdue, due today, and next 7 days also use text or icons).
- Motion: respect reduced motion settings for the tour pulse and confetti.
- Language: correct lang attribute for English and Malayalam content.

Tools: axe DevTools or axe-core in Playwright, plus a manual pass with a screen reader on one desktop and one Android device.

## 13. Security Testing

### 13.1 Checklist

- Authentication: session handling, expiry, logout clears client state, password policy enforced.
- Authorisation: RLS on every table, RPC permission checks, group admin actions restricted to admins.
- Input validation: all Zod schemas enforced on server; file uploads limited by size and rows.
- Output encoding: user-generated text (names, groups, topics, notes) escaped.
- Secrets: no service role keys, Firebase admin credentials, or Google refresh tokens in client bundles. Verify with a build scan.
- Headers: CSP, HSTS, X-Content-Type-Options, frame protection on production.
- Dependencies: `npm audit` with no unresolved high or critical findings.
- Cron and webhook endpoints: secret verification, rate limiting, no unauthenticated writes.
- Logging: no personal data or tokens in logs.

### 13.2 Tools

`npm audit`, OWASP ZAP baseline scan against staging, manual testing with two browser sessions to check cross-user access, and a supabase dashboard review of RLS policies.

### 13.3 Known risk areas to prioritise

- The `group_live_status` RPC mismatch (spec section 10, item 1) should be verified for access control once fixed.
- Calendar refresh token storage and reconnect handling.
- Preview route protection after the PR #13 fix (regression check).

## 14. Performance and Reliability

| Measure | Target |
| --- | --- |
| Today page load on a mid-range phone, 4G | Under 3 seconds to first meaningful content |
| Revise page with 500 due items | Under 1 second to render the list |
| Timer accuracy over 1 hour | Within 1 second drift |
| Syllabus upload with 2,000 topics | Completes within 10 seconds, no UI freeze |
| Leaderboard with 50 members | Under 1 second |
| Lighthouse performance score (mobile) | 80 or above |
| Cron job runtime for 1,000 users | Completes within the scheduled window with no duplicates |

## 15. Offline, Network, and Concurrency

- Network drops during a focus session: timer continues, state reconciles on reconnect.
- Network drops during a revision log: the user is told the action failed; no silent loss.
- Slow 3G simulation for core screens.
- Two tabs on the same account editing the same topic: last write wins without corrupting data.
- Two devices running the timer at once: the server state is authoritative and visible consistently.
- Two users poking each other simultaneously: both recorded, no duplicate notifications.

## 16. Localisation and Time

- Malayalam and English text in all notification templates, buttons, and error messages.
- Long strings do not overflow buttons or cards; tested with the longest translation.
- Date and time display follows Asia/Kolkata for all users, with correct handling for users in other zones.
- Tests around midnight IST, the start and end of weeks and months for leaderboard periods, and leap-day inputs.

## 17. Notifications and PWA

- Morning, 6 PM, 8 PM, and 1-day exam reminders delivered at the scheduled time (tolerance 5 minutes).
- Each notification type fires once per trigger, with no duplicates after cron retries.
- Users who decline permissions do not receive push messages.
- Android persistent timer notification shows the correct activity and time; Pause, Resume, and Stop actions update the timer and route correctly.
- Install popup shows the correct instructions for iOS Safari and Android Chrome, is suppressed during the tour, and does not reappear after dismissal.

## 18. Privacy and Compliance

- Account deletion removes all personal rows across tables, including group memberships and calendar connections, and revokes the Google token.
- Data export, if offered, contains only the requesting user's data.
- The privacy policy matches actual data collection (Supabase, Google Calendar, Firebase, Web Push).
- Consent for calendar access is requested with a clear explanation.
- Test data never includes real personal information.

## 19. Defect Management

### 19.1 Severity

| Severity | Definition | Example | Release impact |
| --- | --- | --- | --- |
| Critical | Data leak, data loss, security bypass, app unusable | User A sees User B's rows | Blocks release |
| High | Core feature wrong or broken, no workaround | Revision dates calculated incorrectly | Blocks release |
| Medium | Feature partly wrong, workaround exists | Tooltip misplaced on phone | Fix planned, may ship |
| Low | Cosmetic or minor text issue | Typo in a label | Fix when convenient |

### 19.2 Lifecycle

New, Triaged (severity and owner set), In Progress, Fixed (on branch), Verified (retested on staging), Closed. Reopened if the retest fails.

### 19.3 Target response times

| Severity | Triage | Fix target |
| --- | --- | --- |
| Critical | Same day | 48 hours |
| High | Within 2 days | 1 week |
| Medium | Within 1 week | Next release |
| Low | Next review | Backlog |

### 19.4 Bug report template

Title, environment (browser, device, viewport, build), steps to reproduce, expected result, actual result, evidence (screenshot or log), severity, and linked test ID.

## 20. Schedule

| Phase | Duration | Output |
| --- | --- | --- |
| 0. Setup and baseline | Week 1 | Staging environment, clean baseline, fixed known issues |
| 1. Logic, database, and security | Weeks 2 to 3 | L1, L2, L3, and SEC test results |
| 2. UI, responsive, accessibility | Weeks 4 to 5 | L4, L6, and accessibility reports |
| 3. End-to-end and device | Weeks 6 to 7 | L5, L8, and device results |
| 4. Non-functional and privacy | Week 8 | L9 and privacy verification |
| 5. Beta and sign-off | Weeks 9 to 10 | L10 results, final report, sign-off |

Durations assume one QA lead working part-time with agent support. Adjust for team size.

## 21. Automation and Continuous Integration

- GitHub Actions runs `npm run lint`, `npm test`, and `npm run build` on every pull request. Merges are blocked on failure.
- Playwright smoke suite runs nightly against staging.
- Full end-to-end suite runs before each release.
- Security scan (`npm audit`) runs weekly.
- Test results are archived for each build.

## 22. Antigravity Agent Guidelines

1. Work only on test branches created from `origin/main`.
2. Use only the staging environment and test credentials.
3. Never modify `.env.local`, production migrations, or `main`.
4. Do not change feature code to make tests pass. Report the failure instead.
5. Every finding must include: test ID, steps, expected result, actual result, environment, and evidence.
6. Write tests in the `tests/` folder following the existing naming pattern.
7. Stop and ask the QA lead before any action that deletes data or changes a database schema.

## 23. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Staging data differs from production | Medium | High | Seed data scripts, schema parity checks |
| Agent makes unsafe changes | Low | High | Branch rules, read-only production access, review before merge |
| Google or Firebase policy changes | Medium | Medium | Monitor provider changelogs, keep integration tests |
| Device fragmentation on Android | High | Medium | Test on a defined device matrix, beta program |
| Known issues delay start | High | Medium | Fix in Phase 0 |
| Insufficient beta testers | Medium | Medium | Recruit from study groups early |

## 24. Reporting and Metrics

Weekly test status report covering: tests planned, executed, passed, failed, and blocked; open defects by severity; coverage of requirements in section 9; and risks. Key metrics: pass rate, defect density per module, defect escape rate after release, and time to fix critical defects.

## 25. Sign-off

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| QA lead |  | Approved / Rejected |  |
| Security reviewer |  | Approved / Rejected |  |
| Project owner |  | Approved / Rejected |  |

## Appendix A: Known Issues to Resolve Before Phase 1

1. RPC name mismatch: `groupLiveStatusRpc` calls `group_members_status`, but the migration and types use `group_live_status`.
2. Missing database types for `push_subscriptions`, `calendar_connections`, and `device_tokens`.
3. Missing RPC declarations for `delete_group`, `update_group_name`, `send_wakeup_poke`, `claim_device_token`, `calendar_status`, and `import_syllabus`.
4. Venue column fallback: confirm CLS-002 passes on both old and new schema.
5. ESLint errors for React 19 compiler rules and `any` casts in `use-syllabus.ts` and `use-classes-data.ts`.
6. Untracked screenshots in `scratchpad/` to be excluded from version control.

## Appendix B: Glossary

- **RLS**: Row Level Security, Supabase's per-row access control.
- **RPC**: Remote procedure call, a database function called from the app.
- **SRS**: Spaced repetition system.
- **PWA**: Progressive web app.
- **E2E**: End-to-end test, run through a real browser.
- **Smoke test**: A short set of critical checks run on every build.
