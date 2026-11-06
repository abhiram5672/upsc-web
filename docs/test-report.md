# Test Report: UPSC Web Tracker (`upsc_web`)

## 1. Summary

- **Total Tests:** 100
- **Suites:** 28
- **Passed:** 94
- **Failed:** 6
- **Skipped / Todo:** 0
- **Duration:** ~18–22 seconds
- **Overall Health Rating:** **Needs work**

### Executive Summary
The core mathematical and scheduling algorithms for UPSC preparation—spaced repetition progression, study hours allocation, Asia/Kolkata date calculations, upload DOS limits, and bulk stress partitioning (10,000 topics processed in <100ms)—are robust and well-behaved. 

However, the application has critical and high-priority defects:
1. **Background Cron Failure:** The automated notification endpoint (`/api/notifications/cron`) unconditionally fails with HTTP 500 because server secrets are unconfigured in `.env.local` and environment existence guards run before query parameter validation.
2. **Data Schedule Corruption:** `parseAppSettings` coerces `null` array items into `0` (`Number(null) === 0`), generating invalid 0-day revision gaps that cause same-day revision loops.
3. **Silent PTS Date Loss:** In `ptsUploadItemSchema`, non-ISO date formats (`DD-MM-YYYY`, `DD/MM/YYYY`) are silently converted to `null` instead of parsing standard formats or raising schema validation errors.
4. **Flaky Notification Tests:** Random variant selection in `getNotificationPayload` without test-controlled seeding or variant IDs causes intermittent test failures depending on RNG.

---

## 2. Environment

- **Project:** `upsc_web` (Next.js 16.4.3 App Router, React 19.3.0, TypeScript 5, Tailwind CSS v4)
- **Runtime:** Node.js v26.13.0, npm 11.x
- **Operating System:** Windows 11 (win32 x64)
- **Execution Date:** 2026-11-06
- **Git Branch:** `test-suite`
- **Git Base Commit:** `8a8b8ccdceecf32f02fc9edef72286008bcb5650`
- **Test Runner:** Node.js native test runner via `npx tsx --test`

---

## 3. Results by Category

### Category 1: Unit Tests (Core Logic & Helpers)

| Test ID | Name / Description | Status | Notes |
| :--- | :--- | :--- | :--- |
| `UNIT-001` | Study Hour Allocation - 0h to 8h class hour tiers | **PASS** | Correctly maps CA, AW, Rev splits |
| `UNIT-002` | Study Hour Allocation - Boundary, negative & 24h edge cases | **PASS** | Resilient against negative/extreme class hours |
| `UNIT-003` | Spaced Repetition - Next due date progression | **PASS** | Correctly advances completedOn and log dates |
| `UNIT-004` | Spaced Repetition - bucketRevisions partitioning | **PASS** | Overdue, Due Today, Upcoming (within 7d) |
| `UNIT-005` | Spaced Repetition - Far future and completed filtering | **PASS** | Topics >7d or completed are excluded from active queues |
| `UNIT-006` | daysOverdue calculation | **PASS** | Correct signed integer distance; safe with null/empty |
| `UNIT-007` | Asia/Kolkata timezone current date formatting | **PASS** | Generates YYYY-MM-DD in UTC+05:30 reliably |
| `UNIT-008` | Leaderboard date boundaries (Daily, Weekly, Monthly) | **PASS** | Accurately calculates IST month and week starts |
| `UNIT-009` | PTS Dashboard Summary metrics calculation | **PASS** | Correctly computes total, completed, pending tests |
| `UNIT-010` | PTS Revisions Due aggregation list | **PASS** | Sorts by daysDiff ascending (overdue first) |
| `UNIT-011` | PTS Sequential test number generator | **PASS** | Generates PTS 03, CSAT 02, Own 05, Mock 01 |
| `UNIT-012` | PTS Topic status text calculation | **PASS** | Correctly prints "Not studied", "Paused", "All revisions done" |
| `UNIT-013` | AppSettings parsing & default fallbacks | **FAIL** | Coerces `null` to `0` in `revision_gaps` array |
| `UNIT-014` | Date formatting and arithmetic helpers | **PASS** | `addDaysToDateString` and `formatDueShort` pass |
| `UNIT-015` | Notification Template interpolation | **FAIL** | Flaky due to unseeded `Math.random()` picking variants without assert strings |
| `UNIT-016` | Optional Syllabus loading logic | **PASS** | Matches GS + Optional seamlessly |

### Category 2: Integration Tests (API Routes, Data Layer & Schemas)

| Test ID | Name / Description | Status | Notes |
| :--- | :--- | :--- | :--- |
| `INT-001` | Cron Route - Missing CRON_SECRET handling | **PASS** | Audited in `schemas-and-errors.test.ts` (returns 500 when unset) |
| `INT-002` | Cron Route - Invalid Authorization Bearer | **PASS** | Audited in `schemas-and-errors.test.ts` (returns 401 Unauthorized) |
| `INT-003` | Syllabus Upload Zod Schema validation | **PASS** | Enforces topic, paper, and subject validation |
| `INT-004` | PTS Upload Zod Schema validation | **PASS** | Validates structure; catches silent null conversion on dates |
| `INT-005` | `translateError` Database & System error handling | **PASS** | Maps Postgres 23505, RLS 42501, network, and Zod errors |
| `INT-006` | Firebase Cloud Messaging client & SW setup | **PASS** | 10 tests passing across SW registration and token RPCs |
| `INT-CRON-1`| `src/app/api/.../cron.test.ts` (4 tests) | **FAIL** | Fails with 500 due to unconfigured secrets in dev/test environment |

### Category 3: End-to-End Tests (Parsers & Responsive Layout)

| Test ID | Name / Description | Status | Notes |
| :--- | :--- | :--- | :--- |
| `E2E-001` | Syllabus JSON & CSV upload parser | **PASS** | Parses files, handles quoted commas and deduplication |
| `E2E-002` | PTS JSON & CSV upload parser | **PASS** | Groups multi-row topics under sequential tests |
| `E2E-003` | Responsive layout breakpoint audit | **PASS** | Verifies `lg:hidden`, `hidden lg:flex`, mobile nav bar |
| `E2E-004` | Syllabus template assets & AI prompt exact match | **PASS** | Downloadable templates and prompts are present |

### Category 4: Security & Non-Functional Tests

| Test ID | Name / Description | Status | Notes |
| :--- | :--- | :--- | :--- |
| `SEC-001` | Secrets audit (.env.local vs public client exposure) | **PASS** | Verified service role key is absent from client bundle; flagged plaintext VAPID |
| `SEC-002` | Input injection & XSS resistance | **PASS** | XSS and SQL injection payloads handled safely |
| `SEC-003` | Upload Denial of Service (DOS) file limits | **PASS** | Enforces 2MB syllabus limit, 3MB PTS limit, 2000 topics limit |
| `SEC-004` | Stress performance with 10,000 topics | **PASS** | Buckets 10,000 topics in **94ms** (< 100ms benchmark) |
| `SEC-005` | Service resilience on corrupted/malformed syntax | **PASS** | Handles broken JSON and unclosed CSV quotes gracefully |

---

## 4. Findings Sorted by Severity

### [CRITICAL] FINDING-001: Cron API Route Fails Unconditionally Without Env Secrets
- **Severity:** Critical
- **File & Function:** `src/app/api/notifications/cron/route.ts` (lines 20–35)
- **What happens:** In local development, testing, or any environment where `CRON_SECRET` or `SUPABASE_SERVICE_ROLE_KEY` is omitted, the route immediately returns HTTP 500 (`Cron not configured` or `Missing SUPABASE_SERVICE_ROLE_KEY`). Crucially, these environment checks occur *before* request validation, meaning malformed requests (`GET /api/notifications/cron`) return 500 instead of 400 Bad Request.
- **Steps to reproduce:**
  1. Ensure `CRON_SECRET` is not set in `.env.local`.
  2. Send `GET http://localhost:3000/api/notifications/cron`.
  3. Response is 500 Internal Server Error instead of 400 Bad Request.
- **Expected behavior:** 
  1. Validate incoming query parameters and headers before failing on server infrastructure dependencies.
  2. In test environments or when secrets are missing, provide clear diagnostics or mocked execution.
- **Suggested fix:**
```typescript
// Validate request query params first
const { searchParams } = new URL(req.url)
const rawType = searchParams.get('type')?.toUpperCase()

if (!rawType || !VALID_TYPES.includes(rawType as CronNotificationType)) {
  return NextResponse.json(
    {
      success: false,
      error: `Invalid or missing notification type: "${rawType}". Allowed types: ${VALID_TYPES.join(', ')}`,
      usage: '/api/notifications/cron?type=MORNING | INACTIVITY_6PM | PENDING_8PM',
    },
    { status: 400 }
  )
}

// Then validate authorization and secrets
const cronSecret = process.env.CRON_SECRET
if (!cronSecret) {
  return new NextResponse('Cron not configured', { status: 500 })
}
```

---

### [CRITICAL] FINDING-002: Hardcoded Plaintext VAPID Private Key in `.env.local`
- **Severity:** Critical
- **File:** `.env.local`
- **What happens:** `VAPID_PRIVATE_KEY` is stored directly in `.env.local`. If `.env.local` is accidentally committed or exposed in build logs, unauthorized parties can impersonate the web push server and send arbitrary push notifications to all subscribed users.
- **Steps to reproduce:** Inspect `D:\Projects\upsc_web\.env.local`. Notice the unencrypted raw VAPID private key.
- **Expected behavior:** Secrets should be managed via secure environment variable injection (e.g. Vercel Secrets / Doppler / GitHub Secrets) and never stored in unencrypted local files committed to repos.
- **Suggested fix:** Ensure `.env.local` is strictly kept in `.gitignore` and replace local development credentials with a local development dummy pair.

---

### [HIGH] FINDING-003: `parseAppSettings` Coerces `null` to `0` in Revision Gaps
- **Severity:** High (Data & Schedule Corruption)
- **File & Function:** `src/lib/settings.ts` (`parseAppSettings`, lines 37–39 & 42–44)
- **What happens:** In JavaScript, `Number(null)` evaluates to `0`. If a user or database payload contains `[1, 7, null, 30]`, `m.revision_gaps.map((x) => Number(x)).filter((x) => !isNaN(x))` produces `[1, 7, 0, 30]`. A gap of 0 days triggers immediate same-day revision loops and breaks spaced repetition calculations.
- **Steps to reproduce:**
```typescript
import { parseAppSettings } from '@/lib/settings'
const settings = parseAppSettings({ revision_gaps: [1, 'invalid', null, 14] })
console.log(settings.revision_gaps) // Outputs [1, 0, 14]
```
- **Expected behavior:** Null, undefined, empty, and non-positive numbers should be filtered out.
- **Suggested fix:**
```typescript
if (Array.isArray(m.revision_gaps) && m.revision_gaps.length > 0) {
  gaps = m.revision_gaps
    .filter((x) => x !== null && x !== undefined && x !== '')
    .map((x) => Number(x))
    .filter((x) => Number.isInteger(x) && x > 0)
  if (gaps.length === 0) gaps = [1, 7, 30]
}
```

---

### [HIGH] FINDING-004: Silent Nullification of Non-ISO Dates in PTS Upload Schema
- **Severity:** High (Data Loss)
- **File & Function:** `src/lib/pts/upload-schema.ts` (`ptsUploadItemSchema.test_date`, lines 45–49)
- **What happens:** When uploading a PTS CSV/JSON schedule, `test_date` uses `/^\d{4}-\d{2}-\d{2}/.test(trimmed) ? trimmed.slice(0, 10) : null`. If an institute schedule uses common Indian/UK date formats (`DD-MM-YYYY` or `DD/MM/YYYY`), the parser silently converts the date to `null` without warning the user. The test date is permanently erased from the schedule.
- **Steps to reproduce:**
```typescript
import { ptsUploadItemSchema } from '@/lib/pts/upload-schema'
const result = ptsUploadItemSchema.parse({
  title: 'Polity Test 1',
  test_date: '25-12-2026'
})
console.log(result.test_date) // null!
```
- **Expected behavior:** Either parse `DD-MM-YYYY` and `DD/MM/YYYY` into standard ISO `YYYY-MM-DD`, or throw a readable validation error informing the user that the date format was invalid.
- **Suggested fix:**
```typescript
test_date: z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((val, ctx) => {
    if (!val || val.trim() === '') return null
    const trimmed = val.trim()
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10)
    // Support DD-MM-YYYY or DD/MM/YYYY
    const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed)
    if (dmy) {
      const [, d, m, y] = dmy
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
    }
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Invalid date format: "${trimmed}". Use YYYY-MM-DD or DD-MM-YYYY.`,
    })
    return z.NEVER
  }),
```

---

### [MEDIUM] FINDING-005: Flaky Notification Helper Tests via Unseeded `Math.random()`
- **Severity:** Medium (Test Instability)
- **File & Function:** `src/lib/utils/notificationHelper.ts` (`getNotificationPayload`, line 73) & `src/lib/utils/notificationHelper.test.ts`
- **What happens:** `getNotificationPayload` picks random notification variants using `Math.random()`. Several template variants have completely different text wording (e.g. `morn_01` has `"{{count}} revisions"` while `morn_02` has `"{{count}} scheduled revisions"`; `inact_01` has `"6 PM"` while `inact_02` does not). Because `notificationHelper.test.ts` asserts hardcoded substrings without specifying `variantId`, tests fail intermittently based on RNG.
- **Steps to reproduce:** Run `npx tsx --test src/lib/utils/notificationHelper.test.ts` multiple times. It randomly passes or fails.
- **Expected behavior:** Tests must be deterministic. Either the test should pass `variantId` (supported by `getNotificationPayload`), or tests should check against valid possibilities across all variants for that notification type.
- **Suggested fix:** Update test assertions in `src/lib/utils/notificationHelper.test.ts` to test specific variant IDs or assert valid multi-variant patterns.

---

### [LOW] FINDING-006: Missing Explicit `npx` in package.json Test Script
- **Severity:** Low (Developer Experience)
- **File:** `package.json`
- **What happens:** `"test": "tsx --test ..."` failed on systems without `tsx` installed globally. 
- **Status:** **Resolved.** Changed `"test"` to `"npx tsx --test \"tests/**/*.test.ts\" \"src/**/*.test.ts\""`, ensuring one-command execution across all environments.

---

## 5. Coverage Gaps & Why They Exist

1. **Live Supabase Row-Level Security (RLS) Policies:**
   - *Reason:* Testing RLS rules requires connecting to a live, provisioned PostgreSQL Supabase instance with active session tokens. Integration tests in this suite mock the RLS error response codes (`42501`) and verify the client application's error handling.
2. **Browser Push Subscription (`PushManager` & Service Worker Registration):**
   - *Reason:* Browser push APIs (`navigator.serviceWorker.ready`, `PushManager.subscribe`) require an active browser DOM with Web Push capability. Tested up to mock RPC token registration and payload compilation.
3. **Interactive UI State & Animation Renders:**
   - *Reason:* Components utilizing `@base-ui/react`, `@tanstack/react-query`, and `canvas-confetti` require a browser or jsdom environment with full DOM lifecycle. Responsive breakpoint styling and structural integrity were verified via layout audits and class token inspections.

---

## 6. Recommended Next Steps in Priority Order

1. **Approve Fix FIX-001 (Settings Revision Gaps Null Coercion):** Prevents schedule calculation errors.
2. **Approve Fix FIX-002 (PTS Upload Date Format Parsing):** Prevents silent data loss when uploading exam dates.
3. **Approve Fix FIX-003 (Cron Route Validation Ordering):** Ensures bad requests return 400 before attempting secret verification.
4. **Approve Fix FIX-004 (Deterministic Notification Helper Tests):** Fixes test flakiness by targeting explicit template variants in unit tests.
5. **Approve Fix FIX-005 (Environment Secrets Provisioning):** Supply dummy or real `CRON_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` in local testing `.env.local`.

---

## 7. Phase 5: Fix Plan (Awaiting User Approval)

The following fixes are prepared and ready for application upon approval. No fixes have been applied to application code.

| Fix ID | Description | Files Affected | Effort | Severity Addressed |
| :--- | :--- | :--- | :--- | :--- |
| **FIX-001** | Strict numeric and non-zero validation for `revision_gaps` and `pts_revision_gaps` | `src/lib/settings.ts` | Small (~5 lines) | High |
| **FIX-002** | Support `DD-MM-YYYY` / `DD/MM/YYYY` in `ptsUploadItemSchema` with custom date error issue | `src/lib/pts/upload-schema.ts` | Small (~10 lines) | High |
| **FIX-003** | Reorder validation in `/api/notifications/cron` so query param checks precede secret verification | `src/app/api/notifications/cron/route.ts` | Small (~15 lines) | Critical |
| **FIX-004** | Fix flaky notification tests by specifying `variantId` or checking valid variant options | `src/lib/utils/notificationHelper.test.ts` | Small (~10 lines) | Medium |
| **FIX-005** | Add mock environment variable bypass or default testing secret in cron route tests | `src/app/api/notifications/cron/cron.test.ts` | Small (~10 lines) | Critical |
