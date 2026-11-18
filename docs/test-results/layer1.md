# Layer 1 Logic Test Results (L1 Unit & Logic)

- **Branch**: `test/layer1-logic` (created from `main`)
- **Date**: 2026-11-18
- **Test File**: `tests/layer1-logic.test.ts`
- **Specification Source**: [docs/TEST_PLAN.md](file:///d:/Projects/upsc_web/docs/TEST_PLAN.md) Section 5.1 (L1 Unit and logic) & Section 10.2 (Functional: study logic)

---

## 1. Test Results Summary

| Test ID | Area / Title | Status | Tested Pure Function | Implementation File |
| :--- | :--- | :--- | :--- | :--- |
| **ALC-001** | Target at 0 class hours | ✅ **PASS** | `allocationFor(0)` | `src/lib/allocation.ts` |
| **ALC-002** | Target at boundary 4 hours | ✅ **PASS** | `allocationFor(4)` | `src/lib/allocation.ts` |
| **ALC-003** | Target recalculates on attendance change | ✅ **PASS** | `allocationFor(attendedHours)` | `src/lib/allocation.ts` |
| **FOC-001** | Pause and resume time math | ✅ **PASS** | `calculateElapsedSeconds`, `calculateResumedStartTime`, `calculateEffectiveSessionBounds` | `src/lib/focus/timer-logic.ts` |
| **FOC-002** | Session edit collision | ✅ **PASS** | `checkSessionOverlap`, `validateTimeLogSession` | `src/lib/focus/time-log-edit.ts` |
| **FOC-003** | End time before start time | ✅ **PASS** | `isEndAfterStart`, `validateTimeLogSession` | `src/lib/focus/time-log-edit.ts` |
| **REV-001** | Stage progression (1, 7, 30 days) | ✅ **PASS** | `calculateRevisionNextDue` | `src/lib/revisions.ts` |
| **REV-002** | Undo restores previous stage | ✅ **PASS** | `calculateRevisionNextDue` (popped revision log math) | `src/lib/revisions.ts` |
| **REV-003** | Midnight boundary (Asia/Kolkata) | ✅ **PASS** | `getKolkataTodayString`, `isSameKolkataDay`, `getKolkataDateParts` | `src/lib/kolkata-date.ts` |
| **REV-004** | Overdue bucket | ✅ **PASS** | `bucketRevisions`, `daysOverdue` | `src/lib/revisions.ts` |
| **PTS-001** | PTS revision gaps (1, 2, 4, 7 days) | ✅ **PASS** | `calculateRevisionNextDue`, `calculateTopicFields`, `DEFAULT_PTS_REVISION_GAPS` | `src/lib/pts.ts` |
| **PTS-002** | Countdown to next test | ✅ **PASS** | `computePtsDashboardSummary` | `src/lib/pts.ts` |
| **CLS-001** | Upcoming classes sorted | ✅ **PASS** | `sortUpcomingClasses`, `compareUpcomingClasses` | `src/lib/classes/sort-classes.ts` |
| **GRP-001** | Leaderboard periods | ✅ **PASS** | `getKolkataLeaderboardRanges` | `src/lib/kolkata-date.ts` |
| **NOT-001** | Template variable interpolation | ✅ **PASS** | `getNotificationPayload` | `src/lib/utils/notificationHelper.ts` |

---

## 2. Failures

**Total Failures: 0**

There were no test failures. All 15 newly created tests passed on their initial execution.

---

## 3. Functions Tied to Components or Database (Hard to Test as Pure L1)

Per instructions, the following functions from Section 10.2 were identified as tightly coupled to React components, TanStack Query hooks, or Supabase database/RPC layers and are categorized under higher test levels (L2/L3/L4) rather than pure L1 unit tests:

1. **`CLS-002: Venue fallback on old schema` (L2/L3 - Database/RPC)**:
   - **Location**: `src/lib/rpc/classes.ts` (`insertClass`)
   - **Reason**: This logic requires a live Supabase client connection to catch a missing-column PostgreSQL error (`column "venue" of relation "classes" does not exist`) and re-issue the insert query without the `venue` payload. It cannot be tested purely without mocking the network/PostgreSQL layer or running against a test database.

2. **`SYL-001: Subtopic revision avoids duplicates` (L3/L4 - Query Hook & Database)**:
   - **Location**: `src/hooks/use-revisions-data.ts` (`queryFn` in `useRevisionsData`)
   - **Reason**: The suppression of parent topics when subtopics exist is executed within an asynchronous TanStack Query function that fetches relational data (`topics` joined with `subtopics(*)`) directly from Supabase. While the resulting `RevisionItem[]` can be bucketed purely with `bucketRevisions`, the deduplication step itself is embedded inside the Supabase query processing loop.

3. **`REV-002: Undo mutation & RPC execution` (L2/L3 - Supabase RPC & React Query)**:
   - **Location**: `src/hooks/use-revisions-data.ts` (`undoRevisionMutation`) & `src/lib/rpc/revisions.ts` (`undoRevisionRpc`)
   - **Reason**: While the mathematical rollback (popping the last log entry and recalculating the previous due date) was tested purely in `tests/layer1-logic.test.ts`, the full state restoration involves calling the `undo_revision` stored procedure in Supabase and mutating client-side cache entries.

4. **`ALC-003: Interactive Attendance Toggle & Cache Sync` (L4 - UI Component & Hook)**:
   - **Location**: `src/hooks/use-classes-data.ts` (`updateClassStatus`) & `src/components/features/today/today-view.tsx`
   - **Reason**: While target recalculation based on attended hours was verified purely via `allocationFor(attendedHours)`, the end-to-end flow of clicking a status toggle, firing a Supabase mutation, and triggering reactive recalculation across dashboard widgets is a component/integration behavior.

---

## 4. Test Suite Execution Metrics

- **New Tests Added**: 15 tests across 6 describe suites in `tests/layer1-logic.test.ts`
- **New Test File Execution**:
  ```text
  ℹ tests 15
  ℹ suites 7
  ℹ pass 15
  ℹ fail 0
  ℹ cancelled 0
  ℹ skipped 0
  ℹ todo 0
  ℹ duration_ms 1442.6012
  ```
- **Total Test Suite (`npm test`) Before**: 365 tests (68 suites)
- **Total Test Suite (`npm test`) After**: 380 tests (75 suites)
- **Overall Status**: ✅ All 380 tests passing (0 failing, 0 skipped)
