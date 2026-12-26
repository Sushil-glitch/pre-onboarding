# Testing Guide — AE Pre-Onboarding Platform

## Running Automated Tests
```bash
cd backend
npm test
```

## Production Build Verification
```bash
cd frontend
npm run build
```

## Key Security & Workflow Verification Checklist
- Easy Role Switch & hardcoded credentials removed from production UI (`Layout.jsx`).
- Users cannot escalate their own `role` or `accountStatus` via `PATCH /api/v1/users/:id`.
- `INVITED`, `INACTIVE`, and `SUSPENDED` accounts are blocked from login and API access.
- `TRAINER_MANAGER` cross-department data isolation enforced on `GET /api/v1/users/:id` and `PATCH /api/v1/users/:id/onboarding`.
- Role/department/status changes revoke active refresh tokens immediately.
- CSV exports neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
- Technology department onboarding works end-to-end: Dashboard, Technical Profile, System Setup Checklist, Learning Hub, Practical Assignments (with resubmission history & review), Project Library, Resource Center, Support Tickets, and Completion Certificates.
