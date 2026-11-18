# Security Test Results (SEC-001 to SEC-005)

- **Branch**: `test/security` (created from `main`)
- **Date**: 2026-11-18
- **Test File**: [tests/security.test.ts](file:///d:/Projects/upsc_web/tests/security.test.ts)
- **Environment**: Staging Supabase project (`https://ulnikzasyvntnbpoezpq.supabase.co`), Node.js v26.13.0
- **Specification Source**: [docs/TEST_PLAN.md](file:///d:/Projects/upsc_web/docs/TEST_PLAN.md) Section 10.1 (Security and data isolation)

---

## 1. Executive Summary

| Test Level | Total Cases (Subtests) | Passed | Failed | Credentials Used | Staging Project |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **L7 Security & Data Isolation** | **5 cases (10 subtests)** | **10** | **0** | **Public Anon Key only** with User Session Tokens | `ulnikzasyvntnbpoezpq` (Staging only, never production) |

All 5 security test cases passed. Per testing criteria, **a test passes when access is correctly denied**.
In addition, **positive controls** were executed first for SEC-001 and SEC-002, verifying that User B successfully reads and updates their own records before confirming that User A is denied access.

---

## 2. Test Execution Results by Test ID

| Test ID | Priority | Test Title | Positive Control Executed | Negative Security Check (Access Denied) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-001** | Critical | User cannot read another user's study sessions | **User B reads own study session**: User B creates a `time_log` row and queries it via `.from('time_log').select('*').eq('id', logId)`. Result: Exactly 1 row returned (`id` matches). ✅ | **User A requests User B's row**: User A sends request `.from('time_log').select('*').eq('id', userB_logId)`. Result: Exactly 0 rows returned (RLS policy `auth.uid() = user_id`). Access correctly denied. | ✅ **PASS** |
| **SEC-002** | Critical | User cannot update another user's syllabus | **User B updates own topic**: User B creates a syllabus topic and sends an update `.from('topics').update({ topic: 'User B Legitimate Update' }).eq('id', topicId)`. Result: Exactly 1 row modified, title updated. ✅ | **User A attempts to update User B's topic**: User A sends `.from('topics').update({ topic: 'Malicious Update by User A' }).eq('id', userB_topicId)`. Result: 0 rows modified. Verification confirms User B's topic title in the database remained completely untouched. Access correctly denied. | ✅ **PASS** |
| **SEC-003** | Critical | Preview bypass blocked | N/A (Route protection rule) | **Unauthenticated request with `?preview=true`**: Requests to protected routes (`/today`, `/focus`, `/revise`, `/syllabus`, `/classes`, `/pts`, `/groups`, `/analytics`, `/settings`) with `?preview=true` while logged out returned HTTP 307 redirect with `location: /login`. Query parameter `preview=true` is ignored. Access correctly denied. | ✅ **PASS** |
| **SEC-004** | High | Authenticated user redirected from auth pages | **Password Recovery Access**: Authenticated user visiting `/reset-password` during active recovery flow is allowed without redirection (HTTP 200). ✅ | **Auth Pages Redirect**: Authenticated user visiting `/login`, `/signup`, or `/forgot-password` returned HTTP 307 redirect to `/`. Access correctly handled. | ✅ **PASS** |
| **SEC-005** | Critical | Cron endpoint requires secret | N/A (Endpoint authentication) | **Unauthorized Cron Calls Rejected**: Calling GET or POST `/api/notifications/cron` without the secret header, with an empty header, with an invalid Bearer secret, or with a non-Bearer scheme returned HTTP 401 Unauthorized (`'Unauthorized'`). No background cron jobs or notifications were processed or sent. Access correctly denied. | ✅ **PASS** |

---

## 3. Staging Data Hygiene & Row Cleanup Verification

- **Service Role Key Removal**: The test file uses **zero service role keys**. All requests on staging are authenticated strictly via the public publishable anon key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) with user session tokens (`signInWithPassword`).
- **Targeted Staging Project**: `https://ulnikzasyvntnbpoezpq.supabase.co` (verified with assertion guard).
- **Cleanup Flow**: All test rows created during staging test execution are deleted within `finally` blocks by the owning user (User B) using their user session.
- **Verification Query Results**:
  - User A `time_log` count: **0**
  - User A `topics` count: **0**
  - User B `time_log` count: **0**
  - User B `topics` count: **0**
  - **Total remaining test rows in staging: 0**

---

## 4. Test Suite Execution & Comparison Analysis

### 4.1 Staging Test Suite Run (`RUN_STAGING_TESTS=1`)
```text
▶ SEC-001: User cannot read another user's study sessions
  ✔ verifies positive control (User B reads own study sessions) and negative control (User A cannot read User B sessions) (1721.6197ms)
✔ SEC-001: User cannot read another user's study sessions (1789.6223ms)
▶ SEC-002: User cannot update another user's syllabus
  ✔ verifies positive control (User B updates own topic) and negative control (User A cannot update User B topic) (2018.9279ms)
✔ SEC-002: User cannot update another user's syllabus (2023.8829ms)
▶ SEC-003: Preview bypass blocked
  ✔ redirects logged-out requests with ?preview=true to /login on protected routes (134.6001ms)
  ✔ redirects standard logged-out requests to /login without preview flag (13.7925ms)
✔ SEC-003: Preview bypass blocked (149.1667ms)
▶ SEC-004: Authenticated user redirected from auth pages
  ✔ redirects authenticated user visiting /login, /signup, or /forgot-password to / (47.5218ms)
  ✔ allows authenticated user on /reset-password during active recovery flow (19.2503ms)
✔ SEC-004: Authenticated user redirected from auth pages (69.8684ms)
▶ SEC-005: Cron endpoint requires secret
  ✔ rejects GET /api/notifications/cron without authorization header (HTTP 401) (6.2406ms)
  ✔ rejects POST /api/notifications/cron without authorization header (HTTP 401) (6.8463ms)
  ✔ rejects GET /api/notifications/cron with invalid or mismatched secret header (HTTP 401) (13.7566ms)
  ✔ rejects requests with malformed authorization header (non-bearer) (HTTP 401) (2.6916ms)
✔ SEC-005: Cron endpoint requires secret (30.9862ms)
ℹ tests 10
ℹ suites 5
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 7657.1989
```

### 4.2 Standard Offline Suite Run (`npm test`)
```text
ℹ tests 375
ℹ suites 73
ℹ pass 375
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

### 4.3 Test & Suite Count Difference Explanation (375 tests / 73 suites vs 380 tests / 75 suites)
- **Baseline Count** (on `origin/main`): **365 tests across 68 suites**.
- **Branch `test/layer1-logic`**: Added `tests/layer1-logic.test.ts` with **15 tests across 7 suites**, bringing that branch to **380 tests in 75 suites** (365 + 15 = 380; 68 + 7 = 75).
- **Branch `test/security`**: Branched directly from `origin/main` (which does not yet include the unmerged `test/layer1-logic` branch).
- Adding `tests/security.test.ts` (10 tests across 5 suites) to `origin/main`'s baseline yields:
  $$\text{Tests: } 365 + 10 = 375$$
  $$\text{Suites: } 68 + 5 = 73$$
- The 5-test and 2-suite difference ($380 - 375 = 5$ tests, $75 - 73 = 2$ suites) is accounted for by `test/layer1-logic` having 15 tests / 7 suites versus `test/security` having 10 tests / 5 suites relative to the baseline of 365 tests / 68 suites. Once both branches are merged into `main`, the combined test suite will contain $365 + 15 + 10 = 390$ tests across 80 suites.
