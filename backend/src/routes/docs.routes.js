const express = require('express');
const router = express.Router();

const apiDocs = {
  title: 'Call Audit & SalesPoint Pre-Onboarding API',
  version: '1.0.0',
  auth: 'Bearer JWT in Authorization header',
  roles: ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'],
  endpoints: [
    { method: 'GET', path: '/api/health', auth: 'Public', description: 'Service health check' },
    { method: 'POST', path: '/api/auth/login', auth: 'Public', description: 'Authenticate and receive JWT' },
    { method: 'GET', path: '/api/auth/me', auth: 'Authenticated', description: 'Current user profile' },
    { method: 'POST', path: '/api/auth/change-password', auth: 'Authenticated', description: 'Update password' },
    { method: 'GET', path: '/api/departments', auth: 'Authenticated', description: 'List departments' },
    { method: 'POST', path: '/api/departments', auth: 'SUPER_ADMIN, HR', description: 'Create department' },
    { method: 'GET', path: '/api/users', auth: 'SUPER_ADMIN, HR, TRAINER_MANAGER', description: 'List/filter employees' },
    { method: 'POST', path: '/api/users', auth: 'SUPER_ADMIN, HR', description: 'Create employee' },
    { method: 'PATCH', path: '/api/users/:id/allocate-department', auth: 'SUPER_ADMIN, HR', description: 'Allocate department & trainer' },
    { method: 'PATCH', path: '/api/users/:id/onboarding', auth: 'SUPER_ADMIN, HR', description: 'Final onboarding approval decision' },
    { method: 'GET', path: '/api/modules', auth: 'Authenticated', description: 'List training modules with progress' },
    { method: 'POST', path: '/api/modules/:id/progress', auth: 'Authenticated', description: 'Update trainee module progress' },
    { method: 'GET', path: '/api/call-audits/scenarios', auth: 'Authenticated', description: 'List call audit practice scenarios' },
    { method: 'POST', path: '/api/call-audits/scenarios/:id/submit', auth: 'Authenticated', description: 'Submit call audit checklist (auto-scored)' },
    { method: 'PATCH', path: '/api/call-audits/submissions/:id/review', auth: 'SUPER_ADMIN, HR, TRAINER_MANAGER', description: 'Trainer review for call audit' },
    { method: 'GET', path: '/api/mock-sales/scenarios', auth: 'Authenticated', description: 'List mock sales scenarios' },
    { method: 'POST', path: '/api/mock-sales/scenarios/:id/submit', auth: 'Authenticated', description: 'Submit sales pitch & objection responses' },
    { method: 'PATCH', path: '/api/mock-sales/submissions/:id/review', auth: 'SUPER_ADMIN, HR, TRAINER_MANAGER', description: 'Trainer review for mock sales' },
    { method: 'GET', path: '/api/assessments', auth: 'Authenticated', description: 'List PRACTICE or FINAL assessments' },
    { method: 'POST', path: '/api/assessments/:id/start', auth: 'Authenticated', description: 'Start timed assessment attempt (no answer keys)' },
    { method: 'POST', path: '/api/assessments/attempts/:attemptId/submit', auth: 'Authenticated', description: 'Submit & auto-score attempt' },
    { method: 'GET', path: '/api/assessments/attempts/history', auth: 'Authenticated', description: 'View attempt history' },
    { method: 'GET', path: '/api/feedback', auth: 'Authenticated', description: 'List trainer feedback' },
    { method: 'POST', path: '/api/feedback', auth: 'SUPER_ADMIN, HR, TRAINER_MANAGER', description: 'Create trainer feedback' },
    { method: 'GET', path: '/api/retraining', auth: 'Authenticated', description: 'List retraining assignments' },
    { method: 'POST', path: '/api/retraining', auth: 'SUPER_ADMIN, HR, TRAINER_MANAGER', description: 'Assign retraining' },
    { method: 'PATCH', path: '/api/retraining/:id/status', auth: 'Authenticated', description: 'Update retraining status' },
    { method: 'GET', path: '/api/analytics/dashboard', auth: 'Authenticated', description: 'Role-specific analytics & KPIs' },
    { method: 'GET', path: '/api/notifications', auth: 'Authenticated', description: 'List user notifications' },
    { method: 'PATCH', path: '/api/notifications/read-all', auth: 'Authenticated', description: 'Mark all notifications read' },
  ],
};

router.get('/', (req, res) => {
  res.json({ success: true, data: apiDocs });
});

module.exports = router;
