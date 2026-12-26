# OnboardPro — Website Audit & Production-Readiness Report

## 1. Project Overview
**OnboardPro** is a full-stack Call Audit & SalesPoint pre-onboarding training, practice, assessment, and approval platform.

- **Frontend (`frontend/`)**: React 19, Vite 6, React Router v7, Tailwind CSS v4, Axios (with JWT refresh-token interceptor), Lucide React, Recharts, Motion (`motion/react`).
- **Backend (`backend/`)**: Node.js, Express.js (`/api/v1`), Prisma ORM (`@prisma/client` 6.x), PostgreSQL (Neon-ready), JWT + HttpOnly refresh token rotation, bcryptjs, Zod validation, Helmet, CORS, `express-rate-limit`, Multer, Swagger UI (`/api/docs`).
- **Database Schema**: Normalized relational schema in `backend/prisma/schema.prisma` covering `Department`, `User`, `RefreshToken`, `ActivityLog`, `PlatformSetting`, `TrainingModule`, `TrainingMaterial`, `TrainingAssignment`, `ModuleProgress`, `CallAuditScenario`, `AuditCriterion`, `CallAuditSubmission`, `MockSalesScenario`, `MockSalesSubmission`, `Assessment`, `Question`, `AssessmentAssignment`, `AssessmentAttempt`, `TrainerFeedback`, `RetrainingAssignment`, `OnboardingApproval`, `StatusHistory`, and `Notification`.

---

## 2. Identified User Roles
The codebase defines **4** RBAC roles (`enum Role` in `backend/prisma/schema.prisma`), with **3 primary operational workflow roles** (HR/Admin, Trainer/Manager, and Trainee):

1. **HR (`HR`)** (and **Super Admin (`SUPER_ADMIN`)**):
   - **Responsibilities**: Employee registration, department & trainer allocation, CSV exports, department/platform management, and final onboarding approval (`ONBOARDING_APPROVED` / `REJECTED`).
   - **Dashboard**: `/hr/dashboard` (and `/super-admin/dashboard`).
2. **Trainer / Manager (`TRAINER_MANAGER`)**:
   - **Responsibilities**: Create/bulk-import/verify training modules, create Call Audit & Mock Sales scenarios, create & assign Practice/Final assessments, evaluate descriptive/practical attempts, leave coaching feedback, assign retraining, and mark trainees `READY_FOR_ONBOARDING`.
   - **Dashboard**: `/trainer/dashboard`.
3. **Trainee / Employee (`TRAINEE`)**:
   - **Responsibilities**: Complete assigned training modules, submit Call Audit & Mock Sales practice scenarios, take timed Practice & Final assessments, complete retraining assignments, and track onboarding status & notifications.
   - **Dashboard**: `/trainee/dashboard`.

---

## 3. Complete Functionality Checklist

| Area | Functionality | Status | Notes / Evidence |
|---|---|---|---|
| Auth & Session | Login (`POST /api/v1/auth/login`), JWT + HttpOnly refresh rotation (`/refresh`), Logout | PASS | Tested via `node --test` and 3-context Playwright E2E |
| Auth & Session | Change Password (`POST /api/v1/auth/change-password`) | FIXED AND RETESTED | Added Change Password modal + `mustChangePassword` prompt in `Layout.jsx` |
| Auth & Session | Forgot/Reset Password (`POST /api/v1/auth/forgot-password`, `/reset-password`) | BLOCKED (Email) | Backend endpoints work; SMTP delivery not configured in local env (`SMTP_HOST` empty) |
| RBAC | Frontend `ProtectedRoute` & 403 Unauthorized page | PASS | Verified 5/5 restricted routes blocked for `TRAINEE` in Playwright |
| RBAC | Backend `authenticate`, `authorize`, and Trainer data isolation | FIXED AND RETESTED | Added cross-department isolation on `GET /users/:id` and `PATCH /users/:id/onboarding` |
| Employees | Create, filter, search, paginate, allocate dept/trainer, CSV export | FIXED AND RETESTED | Fixed trainer dropdown pagination bug & enabled Trainer status review |
| Departments | List, create, edit, delete departments | FIXED AND RETESTED | Added Edit (`PATCH`) and Delete (`DELETE`) UI in `DepartmentsPage.jsx` |
| Training Modules | Create, bulk import PDF/Web (`DRAFT` -> `PUBLISHED`), assign, complete | FIXED AND RETESTED | Added `StatusHistory` logging and toast/error handling |
| Call Audits | Create scenario, audio/transcript player, weighted auto-score, trainer review | FIXED AND RETESTED | Added duplicate-submit guard, `StatusHistory`, and trainer notification |
| Mock Sales | Create scenario, branching conversation, pitch submission, trainer review | FIXED AND RETESTED | Added duplicate-submit guard, `StatusHistory`, and trainer notification |
| Assessments | Timed Practice & Final exams, autosave, flag, server-side auto-score | FIXED AND RETESTED | Fixed timer expiry stale-closure bug (`answersRef` / `flaggedRef`) |
| Attempt History | View attempts & manually evaluate pending descriptive/practical attempts | FIXED AND RETESTED | Added **Evaluate** modal in `AttemptsPage.jsx` + `onboardingStatus` sync |
| Feedback & Retraining | Leave feedback, assign retraining, update retraining status | FIXED AND RETESTED | Added transactional `StatusHistory` & trainer completion notification |
| Analytics & Reports | Role-specific dashboard KPIs, Recharts graphs, CSV export | PASS | Tested via API integration tests and Playwright |
| Notifications | In-app notification bell, mark read / read-all, live polling | FIXED AND RETESTED | Added 4s visibility-aware polling + `app:sync` event dispatch |
| Responsive UI | Screen widths `320px` to `1920px` | PASS | Zero horizontal overflow across all 9 tested widths |

---

## 4. Three-User Synchronisation Matrix

| Direction | Shared Workflow Tested | Before Fix | After Fix (Measured Delay) |
|---|---|---|---|
| **HR → Trainee → Trainer** | HR allocates department & trainer (`PATCH /users/:id/allocate-department`) | Trainer was not notified; `TRAINER_MANAGER` lacked status review action on `/employees` | Backend notifies both Trainee and assigned Trainer; `app:sync` refreshes views automatically |
| **HR → Trainer → Trainee** | HR registers trainee & allocates to trainer; Trainer assigns module | Trainee required manual page reload to see notification & module (`>5s`, `false` without reload) | **56 ms** notification sync, **1,432 ms** module list auto-sync without reload |
| **Trainer → Trainee → HR** | Trainer marks trainee `READY_FOR_ONBOARDING` (`PATCH /users/:id/onboarding`) | HR received no notification; UI blocked Trainer from setting `READY_FOR_ONBOARDING` | HR notified in **3,452 ms** without reload |
| **Trainer → HR → Trainee** | Trainer evaluates final exam / marks ready; HR grants `ONBOARDING_APPROVED` | Trainee `AuthContext` user state stayed stale until reload | Trainee dashboard reflects `ONBOARDING APPROVED` in **1,268 ms** + `StatusHistory` persisted |
| **Trainee → Trainer → HR** | Trainee completes module / submits Call Audit / Mock Sales / Final exam | No `StatusHistory` on auto-transitions; Trainer not notified on submissions; manual eval didn't update `onboardingStatus` | Transactional `StatusHistory` + Trainer notifications + manual eval updates `onboardingStatus` |
| **Trainee → HR → Trainer** | Trainee completes retraining (`PATCH /retraining/:id/status`) | Trainer not notified; no `StatusHistory` logged | Transactional `StatusHistory` to `ASSESSMENT_PENDING` + Trainer notified |

---

## 5. Bugs Identified and Fixed

1. **[P0 — Critical] Stale Notifications & Cross-User Data Without Page Reload** (`frontend/src/components/Layout.jsx`):
   - `fetchNotifications()` ran only once on mount. Fixed by adding 4-second visibility-aware polling, window focus refresh, and an `app:sync` custom event (with `hasFetchedNotifsRef` so even the 0→1 notification transition triggers sync) subscribed to by `DashboardPage`, `EmployeesPage`, `ModulesPage`, `CallAuditsPage`, `MockSalesPage`, `AssessmentsPage`, `AttemptsPage`, and `FeedbackRetrainingPage`.
2. **[P0 — Critical] Cross-Department Trainer Data Isolation Gap** (`backend/src/routes/users.routes.js`):
   - `GET /users/:id` and `PATCH /users/:id/onboarding` allowed any `TRAINER_MANAGER` to view/update trainees outside their department or assignment. Fixed by enforcing `trainerId === req.user.id || departmentId === req.user.departmentId` on the server (returning `403` otherwise).
3. **[P0 — Critical] Missing `StatusHistory` & `onboardingStatus` Sync on Automatic Transitions** (`backend/src/routes/modules.routes.js`, `callAudits.routes.js`, `mockSales.routes.js`, `assessments.routes.js`, `retraining.routes.js`):
   - Wrapped status transitions in `prisma.$transaction` with `statusHistory.create(...)`, and fixed `PATCH /assessments/attempts/:attemptId/evaluate` so evaluating a `FINAL` descriptive/practical attempt updates `onboardingStatus` (`UNDER_REVIEW` or `RETRAINING_REQUIRED`).
4. **[P1 — High] Assessment Timer Expiry Stale-Closure Bug** (`frontend/src/pages/AssessmentsPage.jsx`):
   - When the countdown timer reached `0`, `handleSubmitAttempt()` read stale `answers` and `flagged` from the initial render closure. Fixed using `answersRef` and `flaggedRef` and added `submitting` state to prevent duplicate submissions.
5. **[P1 — High] Missing Manual Evaluation UI for Descriptive/Practical Attempts** (`frontend/src/pages/AttemptsPage.jsx`):
   - Staff had no UI to grade attempts where `manualEvaluationPending === true`. Added an **Evaluate** button and modal wired to `PATCH /api/v1/assessments/attempts/:attemptId/evaluate`.
6. **[P1 — High] Trainer Blocked from `READY_FOR_ONBOARDING` in Frontend & Paginated Trainer Dropdown** (`frontend/src/pages/EmployeesPage.jsx`):
   - `EmployeesPage` hid status review actions from `TRAINER_MANAGER` and derived the Allocate Trainer list from the current page of 15 users. Fixed by fetching `role=TRAINER_MANAGER&limit=100` separately and enabling `Review Status` for `TRAINER_MANAGER` (excluding `ONBOARDING_APPROVED`, which remains restricted to HR/Super Admin).
7. **[P1 — High] Missing Change Password UI & `mustChangePassword` Enforcement** (`frontend/src/components/Layout.jsx`):
   - Added a Change Password modal in the sidebar and automatic prompt when `user.mustChangePassword` is `true`.
8. **[P2 — Medium] Missing Favicon Causing 404 Console Errors on Every Page** (`frontend/index.html`):
   - Added an inline SVG data-URI favicon, eliminating all 404 console errors.
9. **[P2 — Medium] Missing Error Handling, Duplicate Submit Guards, and Department Edit/Delete UI** (`CallAuditsPage.jsx`, `MockSalesPage.jsx`, `ModulesPage.jsx`, `FeedbackRetrainingPage.jsx`, `DepartmentsPage.jsx`):
   - Added `try/catch` + toast feedback, `submitting` states, state reset on scenario switch, and Edit/Delete controls on `DepartmentsPage.jsx`.

---

## 6. UI/UX Improvements Implemented
- Added **Change Password** modal and `mustChangePassword` workflow in `Layout.jsx`.
- Added **Evaluate** modal with score & evaluation notes on `AttemptsPage.jsx`.
- Added **Review Status** action for Trainers and role-filtered onboarding status options on `EmployeesPage.jsx`.
- Added **Edit** and **Delete** (with confirmation dialog) actions and responsive `overflow-x-auto` table wrapper on `DepartmentsPage.jsx`.
- Verified **0 horizontal overflow** across all 9 required screen widths (`320px`, `375px`, `390px`, `425px`, `768px`, `1024px`, `1280px`, `1440px`, `1920px`).

---

## 7. Backend and Database Improvements
- Wrapped multi-table state updates (`User.onboardingStatus` + `StatusHistory` + `AssessmentAttempt` / `RetrainingAssignment`) in `prisma.$transaction` for atomicity and referential integrity.
- Added cross-role notifications (`Department Allocated` -> Trainer, `Call Audit / Mock Sales / Final Assessment Submitted` -> Trainer, `Ready for Final Approval` -> HR/Super Admin, `Retraining Completed` -> Trainer).
- Enforced server-side `TRAINER_MANAGER` trainee ownership/department isolation on `GET /users/:id` and `PATCH /users/:id/onboarding`.

---

## 8. Performance Improvements
- Implemented route-level code splitting using `React.lazy` + `Suspense` in `frontend/src/App.jsx`, reducing the main entry JS bundle from **1,003.44 kB** (`288.57 kB` gzip) to **508.44 kB** (`161.97 kB` gzip), with individual page chunks between `5.66 kB` and `16.53 kB`.
- Eliminated the `favicon.ico` 404 network request on every page load.
- Used `document.visibilityState === 'visible'` checks on polling intervals so background tabs do not generate unnecessary network traffic.

---

## 9. Files Modified
- `backend/src/routes/users.routes.js`
- `backend/src/routes/modules.routes.js`
- `backend/src/routes/callAudits.routes.js`
- `backend/src/routes/mockSales.routes.js`
- `backend/src/routes/assessments.routes.js`
- `backend/src/routes/retraining.routes.js`
- `backend/tests/api.test.js`
- `frontend/index.html`
- `frontend/src/App.jsx`
- `frontend/src/components/Layout.jsx`
- `frontend/src/pages/DashboardPage.jsx`
- `frontend/src/pages/EmployeesPage.jsx`
- `frontend/src/pages/DepartmentsPage.jsx`
- `frontend/src/pages/ModulesPage.jsx`
- `frontend/src/pages/CallAuditsPage.jsx`
- `frontend/src/pages/MockSalesPage.jsx`
- `frontend/src/pages/AssessmentsPage.jsx`
- `frontend/src/pages/AttemptsPage.jsx`
- `frontend/src/pages/FeedbackRetrainingPage.jsx`

---

## 10. Test Results with Supporting Evidence
- **Backend Integration & Regression Suite (`npm test` in `backend/`)**: **6/6 PASS** (`1,641 ms`), including the new regression test for Trainer isolation, `StatusHistory` logging, manual evaluation sync, and HR notification.
- **Frontend Production Build (`npm run build` in `frontend/`)**: **PASS** (`vite build` succeeded with 0 errors).
- **Playwright 3-User Simultaneous E2E & Responsive Verification**: **PASS**
  - Console errors: `0`
  - Uncaught page errors: `0`
  - Unexpected failed API requests: `0`
  - RBAC restricted route checks (`TRAINEE`): `5/5` blocked with `403 FORBIDDEN`
  - Live 3-user sync without reload: Trainer→Trainee notification (`56 ms`), module auto-sync (`1,432 ms`), Trainer→HR notification (`3,452 ms`), HR→Trainee approval sync (`1,268 ms`).
  - Responsive overflow across `320, 375, 390, 425, 768, 1024, 1280, 1440, 1920`: `0` overflows.

---

## 11. Remaining Issues and Blocked Tests
- **External Neon PostgreSQL & SMTP Email Delivery**: Marked **BLOCKED** for external credentials because no production `DATABASE_URL` or `SMTP_*` credentials were present in the workspace; all database tests were executed against an isolated local PostgreSQL-protocol test instance (`@electric-sql/pglite-socket`) without touching any production data.
- **Chunk Size Warning (`index` 508.44 kB / `DashboardPage` 414.32 kB)**: Non-blocking; `recharts` + `motion` vendor libraries account for the remaining chunk size.

---

## 12. Production Readiness Assessment
**Status: READY FOR DEPLOYMENT** (subject to configuring production `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, and optional `SMTP_*` environment variables in Render/Vercel).
All P0 and P1 synchronization, RBAC, data-integrity, and UI/UX defects identified during the audit have been resolved and verified with automated integration tests, production build checks, and 3-user Playwright E2E runs.
