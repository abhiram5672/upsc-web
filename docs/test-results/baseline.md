# Test Baseline Report

- **Branch**: `test/baseline` (created from `origin/main`)
- **Date**: 2026-11-15
- **Environment**: Node.js v26.13.0, Next.js 16.4.3 (Turbopack)

---

## 1. Executive Summary

| Verification Step | Command | Result | Details |
| --- | --- | --- | --- |
| **Linting** | `npm run lint` | ❌ FAILED | 39 errors, 55 warnings (94 total problems) |
| **Unit & Integration Tests** | `npm test` | ✅ PASSED | 365 passed, 0 failed, 68 test suites |
| **Production Build** | `npm run build` | ✅ PASSED | TypeScript check passed; 27/27 routes compiled |

---

## 2. Test Execution Results (`npm test`)

- **Total Test Suites**: 68
- **Total Tests**: 365
- **Passing Tests**: 365
- **Failing Tests**: 0
- **Skipped / Cancelled / Todo**: 0
- **Duration**: ~53.29 seconds
- **Exit Code**: 0

### Summary Output
```text
ℹ tests 365
ℹ suites 68
ℹ pass 365
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 53294.3164
```

---

## 3. Lint Execution Results (`npm run lint`)

- **Exit Code**: 1
- **Total Problems**: 94
- **Errors**: 39
- **Warnings**: 55

### Error Breakdown by Rule
- `@typescript-eslint/no-explicit-any`: 19
- `react-hooks/set-state-in-effect`: 17
- `react-hooks/purity`: 2
- `@typescript-eslint/ban-ts-comment`: 1

### Complete List of 39 Lint Errors

| # | File | Location | Rule | Message |
|---|------|----------|------|---------|
| 1 | `src/app/(app)/layout.tsx` | 32:5 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 2 | `src/components/features/notifications/enable-notifications.tsx` | 23:5 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 3 | `src/components/features/notifications/notifications-view.tsx` | 89:10 | `react-hooks/purity` | Error: Cannot call impure function during render (`Date.now` is an impure function) |
| 4 | `src/components/features/profile/profile-view.tsx` | 93:9 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 5 | `src/components/features/pts/pts-test-modal.tsx` | 34:7 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 6 | `src/components/features/pts/upload-exams-modal.tsx` | 137:7 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 7 | `src/components/features/syllabus/add-topic-modal.tsx` | 56:7 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 8 | `src/components/features/syllabus/syllabus-view.tsx` | 83:9 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 9 | `src/components/features/syllabus/syllabus-view.tsx` | 197:5 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 10 | `src/components/features/syllabus/upload-syllabus-modal.tsx` | 142:7 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 11 | `src/components/features/todos/todo-popup.tsx` | 115:7 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 12 | `src/components/layout/app-layout.tsx` | 73:9 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 13 | `src/components/notifications/NotificationBellDropdown.tsx` | 81:10 | `react-hooks/purity` | Error: Cannot call impure function during render (`Date.now` is an impure function) |
| 14 | `src/components/notifications/PushSubscriptionManager.tsx` | 49:5 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 15 | `src/components/notifications/RealtimeNotificationListener.tsx` | 209:24 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 16 | `src/components/notifications/RealtimeNotificationListener.tsx` | 223:29 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 17 | `src/components/notifications/RealtimeNotificationListener.tsx` | 223:63 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 18 | `src/components/ui/custom-select.tsx` | 73:5 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 19 | `src/components/ui/date-picker.tsx` | 114:5 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 20 | `src/components/ui/date-picker.tsx` | 122:9 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 21 | `src/context/theme-context.tsx` | 36:5 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 22 | `src/hooks/use-classes-data.ts` | 156:55 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 23 | `src/hooks/use-classes-data.ts` | 158:59 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 24 | `src/hooks/use-classes-data.ts` | 162:25 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 25 | `src/hooks/use-classes-data.ts` | 163:38 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 26 | `src/hooks/use-syllabus.ts` | 246:32 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 27 | `src/hooks/use-syllabus.ts` | 249:50 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 28 | `src/hooks/use-syllabus.ts` | 249:58 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 29 | `src/hooks/use-syllabus.ts` | 252:57 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 30 | `src/hooks/use-syllabus.ts` | 321:56 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 31 | `src/hooks/use-syllabus.ts` | 322:41 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 32 | `src/hooks/use-syllabus.ts` | 325:63 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 33 | `src/hooks/use-syllabus.ts` | 326:69 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 34 | `src/hooks/use-syllabus.ts` | 327:31 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 35 | `src/hooks/use-syllabus.ts` | 333:47 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 36 | `src/hooks/use-syllabus.ts` | 523:95 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 37 | `src/hooks/use-syllabus.ts` | 525:50 | `@typescript-eslint/no-explicit-any` | Unexpected any. Specify a different type |
| 38 | `src/hooks/use-user-profile.ts` | 63:5 | `react-hooks/set-state-in-effect` | Error: Calling setState synchronously within an effect can trigger cascading renders |
| 39 | `supabase/functions/calendar-sync/index.ts` | 429:3 | `@typescript-eslint/ban-ts-comment` | Use "@ts-expect-error" instead of "@ts-ignore", as "@ts-ignore" will do nothing if the following line is error-free |

---

## 4. Build Execution Results (`npm run build`)

- **Exit Code**: 0
- **TypeScript**: Passed in 33.5s
- **Compilation**: Compiled successfully with Next.js 16.4.3 (Turbopack) in 64s
- **Static Page Generation**: 27/27 routes generated successfully

### Compiled Routes
```text
Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /analytics
├ ƒ /api/calendar/callback
├ ƒ /api/calendar/connect
├ ƒ /api/calendar/sync
├ ƒ /api/notifications/cron
├ ○ /apple-icon.png
├ ○ /classes
├ ○ /focus
├ ○ /forgot-password
├ ○ /groups
├ ƒ /groups/[id]
├ ○ /icon.png
├ ○ /login
├ ○ /manifest.webmanifest
├ ○ /ncert
├ ○ /notifications
├ ○ /profile
├ ○ /pts
├ ○ /pts-tests
├ ○ /reset-password
├ ○ /revise
├ ○ /settings
├ ○ /signup
├ ○ /syllabus
└ ○ /today
```

---

## 5. TEST_PLAN.md Entry Criteria Assessment

According to [docs/TEST_PLAN.md](file:///d:/Projects/upsc_web/docs/TEST_PLAN.md#L108-L114) Section 8.1:
> **Entry criteria (testing can start when)**:
> - The build passes `npm run build` and `npm run lint` without errors.
> - Known issues from spec section 10 are resolved or documented with a workaround.
> - The staging environment is provisioned and seeded.
> - The test branch is created from `origin/main`.

**Evaluation**:
1. `npm run build`: ✅ PASSED
2. `npm run lint`: ❌ FAILED (39 ESLint errors present on baseline)
3. Test branch created from `origin/main`: ✅ PASSED (`test/baseline`)
