# OnboardPro API v1 Documentation

Base URL: `/api/v1` (Interactive Swagger UI at `/api/docs`, OpenAPI JSON at `/api/docs.json`)

## Health & Readiness
- `GET /api/health` — Service liveness
- `GET /api/ready` — Database connectivity readiness

## Authentication
- `POST /api/v1/auth/login` — `{ email, password }` -> `{ token, user }` + HttpOnly `refreshToken` cookie
- `POST /api/v1/auth/refresh` — Rotate refresh token cookie and issue new access token
- `POST /api/v1/auth/logout` — Revoke refresh token cookie
- `GET /api/v1/auth/me` — Current authenticated user profile
- `POST /api/v1/auth/change-password` — `{ currentPassword, newPassword }`
- `POST /api/v1/auth/forgot-password` / `POST /api/v1/auth/reset-password`

## Role-Based Endpoints
- **Departments**: `GET/POST /api/v1/departments`, `PATCH/DELETE /api/v1/departments/:id`
- **Employees & Approvals**: `GET/POST /api/v1/users`, `GET /api/v1/users/export/csv`, `GET/PATCH/DELETE /api/v1/users/:id`, `PATCH /api/v1/users/:id/allocate-department`, `PATCH /api/v1/users/:id/onboarding`
- **Training Modules & Bulk Import**: `GET/POST /api/v1/modules`, `POST /api/v1/modules/bulk-import`, `POST /api/v1/modules/:id/assign`, `PATCH /api/v1/modules/:id`, `POST /api/v1/modules/:id/progress`
- **Call Audits**: `GET/POST /api/v1/call-audits/scenarios`, `POST /api/v1/call-audits/scenarios/:id/submit`, `GET /api/v1/call-audits/submissions`, `PATCH /api/v1/call-audits/submissions/:id/review`
- **Mock Sales**: `GET/POST /api/v1/mock-sales/scenarios`, `POST /api/v1/mock-sales/scenarios/:id/submit`, `GET /api/v1/mock-sales/submissions`, `PATCH /api/v1/mock-sales/submissions/:id/review`
- **Assessments**: `GET/POST /api/v1/assessments`, `POST /api/v1/assessments/:id/assign`, `POST /api/v1/assessments/:id/start`, `PATCH /api/v1/assessments/attempts/:attemptId/autosave`, `POST /api/v1/assessments/attempts/:attemptId/submit`, `PATCH /api/v1/assessments/attempts/:attemptId/evaluate`, `GET /api/v1/assessments/attempts/history`
- **Feedback & Retraining**: `GET/POST /api/v1/feedback`, `GET/POST /api/v1/retraining`, `PATCH /api/v1/retraining/:id/status`
- **Analytics & Reports**: `GET /api/v1/analytics/dashboard`, `GET /api/v1/analytics/performance/csv`
- **Notifications**: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `PATCH /api/v1/notifications/read-all`
- **Settings & Logs**: `GET/PUT /api/v1/settings`, `GET /api/v1/settings/activity-logs`
