# Comprehensive Test Plan: UPSC Web ("upsc_web")

**Project:** UPSC Web Application (`upsc_web`)  
**Test Framework:** Node.js Native Test Runner (`node:test`, `node:assert`, `npx tsx --test`)  
**Branch:** `test-suite`  
**Execution Command:** `npm test` (or `npx tsx --test tests/**/*.test.ts src/**/*.test.ts`)

---

## 1. Test Strategy & Scope

The test suite validates the core business logic, data models, schema validations, import parsers, timezone handling, security policies, and performance of the `upsc_web` application.
Tests are categorized into four distinct disciplines:
1. **UNIT**: Unit tests covering study hour allocations, spaced repetition date intervals, Asia/Kolkata timezone calculations, PTS exam aggregations, and settings models.
2. **INT**: Integration tests verifying API route validation, authentication guards, Zod upload schema parsing, and error translation.
3. **E2E / UI**: End-to-end user flows covering syllabus & exam CSV/JSON uploads, responsive layout breakpoints (375px, 768px, 1280px), and local state persistence.
4. **SEC / NF**: Security audits, XSS and SQL injection input sanitization, file upload DOS limits, and large dataset performance stress testing.

---

## 2. Test Cases Specification

### 2.1 Unit Tests (Core Logic, Calculations & Timezone)

| Test ID | Area | Target Function / File | Description & Expected Behavior |
| :--- | :--- | :--- | :--- |
| **UNIT-001** | Allocation Logic | `allocationFor` in `src/lib/allocation.ts` | Calculates exact CA, AW, and Rev hours for 0h, 4h, 6h, 8h class hour tiers. |
| **UNIT-002** | Allocation Logic | `allocationFor` in `src/lib/allocation.ts` | Handles fractional hours (3.99 vs 4.0), negative hours, excessive hours (16h+), and unsorted rule arrays safely. |
| **UNIT-003** | Spaced Repetition | `calculateRevisionNextDue` in `src/lib/revisions.ts` | Calculates next revision date from `completedOn` or log dates; returns null when max stages reached or completedOn is null. |
| **UNIT-004** | Spaced Repetition | `bucketRevisions` in `src/lib/revisions.ts` | Partitions topics into Overdue, Due Today, and Upcoming 7 days according to Asia/Kolkata timezone. |
| **UNIT-005** | Spaced Repetition | `bucketRevisions` in `src/lib/revisions.ts` | Filters out archived topics, uncompleted topics, and topics where `stage >= totalGaps`. |
| **UNIT-006** | Spaced Repetition | `daysOverdue` in `src/lib/revisions.ts` | Returns exact positive overdue days, 0 for today, negative for future, and safely handles null `nextDue`. |
| **UNIT-007** | Timezone IST | `getKolkataTodayString` & `isSameKolkataDay` in `src/lib/kolkata-date.ts` | Accurately generates YYYY-MM-DD for Asia/Kolkata and compares Date objects and ISO strings. |
| **UNIT-008** | Leaderboard Ranges | `getKolkataLeaderboardRanges` in `src/lib/kolkata-date.ts` | Generates daily, weekly (Monday to Sunday UTC calendar span), and monthly date ranges in IST. |
| **UNIT-009** | PTS Calculations | `computePtsDashboardSummary` in `src/lib/pts.ts` | Computes next test metrics, daysToNextTest, overdueCount, dueTodayCount, due7DaysCount, and completedTests. |
| **UNIT-010** | PTS Revisions | `computePtsRevisionsDueList` in `src/lib/pts.ts` | Aggregates and sorts due topic revisions: overdue first, then today, then upcoming 7 days ascending by daysDiff. |
| **UNIT-011** | PTS Test Numbering | `generateNextTestNo` in `src/lib/pts.ts` | Generates next sequential test number per prefix ('PTS 01', 'CSAT 02', 'MOCK 01', 'X 01'). |
| **UNIT-012** | PTS Topic Status | `calculateTopicFields` in `src/lib/pts.ts` | Computes `statusText` for unstudied topics, in-progress revisions, completed tests, and all-revisions-done. |
| **UNIT-013** | App Settings | `parseAppSettings` in `src/lib/settings.ts` | Parses settings map, handles nulls, filters NaN values, and falls back to default settings when empty. |
| **UNIT-014** | Date Arithmetic | `addDaysToDateString` & `formatDueShort` in `src/lib/pts.ts` | Adds calendar days to YYYY-MM-DD string; formats date to "DD MMM" short format. |
| **UNIT-015** | Notification Templates | `getNotificationPayload` in `src/lib/utils/notificationHelper.ts` | Interpolates template variables (`{{count}}`, `{{task_name}}`, `{{sender_name}}`); throws on invalid type. |

---

### 2.2 Integration Tests (Routes, Schemas & Validation)

| Test ID | Area | Target Function / File | Description & Expected Behavior |
| :--- | :--- | :--- | :--- |
| **INT-001** | Cron Route Auth | `GET` / `POST` in `src/app/api/notifications/cron/route.ts` | Rejects requests when `CRON_SECRET` is unset (500) or authorization header is invalid (401). |
| **INT-002** | Cron Query Validation | `GET` in `src/app/api/notifications/cron/route.ts` | Returns 400 Bad Request with allowed types usage when `?type` is missing or invalid. |
| **INT-003** | Syllabus Zod Schema | `syllabusUploadItemSchema` in `src/lib/syllabus/upload-schema.ts` | Validates required `paper`, `subject`, `topic` strings; trims whitespace and rejects blank strings. |
| **INT-004** | PTS Exam Zod Schema | `ptsUploadItemSchema` in `src/lib/pts/upload-schema.ts` | Validates `test_no`, `title`, `type` enum, and YYYY-MM-DD `test_date` pattern. |
| **INT-005** | Error Translation | `translateError` in `src/lib/errors/translate-error.ts` | Maps PostgreSQL error codes (`23505` duplicate, auth errors) to clean user-friendly messages. |
| **INT-006** | Optional Syllabus Filtering | `loadOptionalSyllabus` in `src/lib/syllabus/load-optional.test.ts` | Deduplicates optional subjects, handles "Not decided yet", and merges GS with optional topics. |

---

### 2.3 End-to-End Tests & File Upload Flows

| Test ID | Area | Target Function / File | Description & Expected Behavior |
| :--- | :--- | :--- | :--- |
| **E2E-001** | Syllabus Upload Flow | `parseSyllabusFile` in `src/lib/syllabus/parse-upload.ts` | Parses JSON and CSV syllabus files, handles quoted commas, and deduplicates subtopics. |
| **E2E-002** | PTS Exam Upload Flow | `parsePtsFile` in `src/lib/pts/parse-upload.ts` | Parses JSON array / object wrapper and CSV exam files; aggregates multiple topic rows per test. |
| **E2E-003** | Responsive Layout Breakpoints | Responsive styling in `src/components/layout/app-layout.tsx` | Validates responsive breakpoint rules for mobile (375px), tablet (768px), and desktop (1280px). |
| **E2E-004** | Local Storage Persistence | Local storage / theme persistence in `src/context/theme-context.tsx` | Verifies theme storage defaults and theme switching persistence. |

---

### 2.4 Security & Non-Functional Checks

| Test ID | Area | Target Function / File | Description & Expected Behavior |
| :--- | :--- | :--- | :--- |
| **SEC-001** | Secrets & Config Audit | `.env.local` & config files | Audits presence of client publishable keys and flags missing server secrets (`CRON_SECRET`). |
| **SEC-002** | Input Sanitization | Parsers & models in `parse-upload.ts` | Handles XSS (`<script>alert(1)</script>`) and SQL injection (`'; DROP TABLE;--`) strings safely without crashes. |
| **SEC-003** | Upload DOS Limits | `parseSyllabusFile` & `parsePtsFile` | Rejects files > 2 MB (syllabus) / > 3 MB (PTS) and uploads with > 2,000 topics / > 500 tests. |
| **SEC-004** | Performance Stress Test | `bucketRevisions` in `src/lib/revisions.ts` | Partitions 10,000 topics in under 50ms using epoch days arithmetic. |
| **SEC-005** | Service Resilience | Parsers and helper functions | Handles malformed JSON syntax, corrupted CSVs, and unexpected null objects gracefully with clear error messages. |

---

## 3. Implementation Plan

1. **Step 1:** Create `tests/unit-logic.test.ts` implementing UNIT-001 through UNIT-008 and UNIT-013 through UNIT-015.
2. **Step 2:** Create `tests/pts-logic.test.ts` implementing UNIT-009 through UNIT-012, UNIT-014, and E2E-002.
3. **Step 3:** Create `tests/schemas-and-errors.test.ts` implementing INT-003 through INT-005.
4. **Step 4:** Create `tests/responsive-and-security.test.ts` implementing E2E-003, SEC-001 through SEC-005.
5. **Step 5:** Update `package.json` with a dedicated `"test"` script (`tsx --test "tests/**/*.test.ts" "src/**/*.test.ts"`).
6. **Step 6:** Run the entire test suite and record the output in `docs/test-report.md`.
