# Pre-Onboarding Training & Assessment API Documentation

Base URL: `/api` (also available as JSON at `GET /api/docs`)

## Authentication
- `POST /api/auth/login` — `{ email, password }` -> `{ token, user }`
- `GET /api/auth/me` — Bearer token required
- `POST /api/auth/change-password` — `{ currentPassword, newPassword }`

## Roles & RBAC
- `SUPER_ADMIN`: Full system control, user/role management, departments, assessments, onboarding approval.
- `HR`: Employee management, department allocation, onboarding approval, view analytics.
- `TRAINER_MANAGER`: Training modules, call audit & mock sales review, assessments, trainer feedback, retraining.
- `TRAINEE`: Training modules & progress, call audit practice, mock sales practice, timed practice/final assessments, attempt history, notifications.

## Key Security Rules
1. Practice (`PRACTICE`) and Final (`FINAL`) assessments are strictly separated by `type`.
2. Answer keys (`correctOptionIndex`, `explanation`) and `idealPitch` / `expectedPass` are stripped for `TRAINEE` users before submission.
3. Assessment timers are enforced server-side via `expiresAt`.

## Core Endpoints
- **Departments**: `GET/POST /api/departments`, `PATCH/DELETE /api/departments/:id`
- **Employees & Onboarding**: `GET/POST /api/users`, `GET/PATCH/DELETE /api/users/:id`, `PATCH /api/users/:id/allocate-department`, `PATCH /api/users/:id/onboarding`
- **Training Modules**: `GET/POST /api/modules`, `GET/PATCH/DELETE /api/modules/:id`, `POST /api/modules/:id/progress`
- **Call Audits**: `GET/POST /api/call-audits/scenarios`, `POST /api/call-audits/scenarios/:id/submit`, `GET /api/call-audits/submissions`, `PATCH /api/call-audits/submissions/:id/review`
- **Mock Sales**: `GET/POST /api/mock-sales/scenarios`, `POST /api/mock-sales/scenarios/:id/submit`, `GET /api/mock-sales/submissions`, `PATCH /api/mock-sales/submissions/:id/review`
- **Assessments**: `GET/POST /api/assessments`, `GET/DELETE /api/assessments/:id`, `POST /api/assessments/:id/start`, `POST /api/assessments/attempts/:attemptId/submit`, `GET /api/assessments/attempts/history`, `GET /api/assessments/attempts/:attemptId`
- **Feedback**: `GET/POST /api/feedback`
- **Retraining**: `GET/POST /api/retraining`, `PATCH /api/retraining/:id/status`
- **Analytics**: `GET /api/analytics/dashboard`
- **Notifications**: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
