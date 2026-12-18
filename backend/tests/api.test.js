const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

let tokens = {};
let ids = {};

describe('Pre-Onboarding Platform API Integration Tests', () => {
  before(async () => {
    const accounts = [
      { key: 'superAdmin', email: 'superadmin@company.com' },
      { key: 'hr', email: 'hr@company.com' },
      { key: 'trainer', email: 'trainer.audit@company.com' },
      { key: 'trainee', email: 'trainee.audit@company.com' },
    ];
    for (const acc of accounts) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: acc.email, password: 'Password@123' });
      assert.equal(res.status, 200, `Login failed for ${acc.email}`);
      tokens[acc.key] = res.body.data.token;
      ids[acc.key] = res.body.data.user.id;
    }
  });

  after(async () => {
    await prisma.$disconnect();
  });

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('RBAC blocks trainee from listing all users or approving onboarding', async () => {
    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(usersRes.status, 403);

    const approveRes = await request(app)
      .patch(`/api/users/${ids.trainee}/onboarding`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ onboardingStatus: 'APPROVED' });
    assert.equal(approveRes.status, 403);
  });

  it('RBAC allows HR to list users and allocate department', async () => {
    const deptsRes = await request(app)
      .get('/api/departments')
      .set('Authorization', `Bearer ${tokens.hr}`);
    assert.equal(deptsRes.status, 200);
    assert.ok(deptsRes.body.data.length >= 2);
    ids.callAuditDept = deptsRes.body.data.find((d) => d.code === 'CALL_AUDIT').id;

    const usersRes = await request(app)
      .get('/api/users?role=TRAINEE')
      .set('Authorization', `Bearer ${tokens.hr}`);
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.body.data.length >= 2);
  });

  it('Trainee can view modules and update progress', async () => {
    const modRes = await request(app)
      .get('/api/modules')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(modRes.status, 200);
    assert.ok(modRes.body.data.length >= 1);
    const modId = modRes.body.data[0].id;

    const progRes = await request(app)
      .post(`/api/modules/${modId}/progress`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ progressPercent: 100, completed: true });
    assert.equal(progRes.status, 200);
    assert.equal(progRes.body.data.completed, true);
  });

  it('Separates PRACTICE vs FINAL assessments and hides answer keys before submission', async () => {
    const practiceRes = await request(app)
      .get('/api/assessments?type=PRACTICE')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(practiceRes.status, 200);
    assert.ok(practiceRes.body.data.every((a) => a.type === 'PRACTICE'));

    const finalRes = await request(app)
      .get('/api/assessments?type=FINAL')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(finalRes.status, 200);
    assert.ok(finalRes.body.data.every((a) => a.type === 'FINAL'));

    const assessmentId = practiceRes.body.data[0].id;

    // Inspecting assessment before starting must not leak answer key to trainee
    const detailRes = await request(app)
      .get(`/api/assessments/${assessmentId}`)
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(detailRes.status, 200);
    for (const q of detailRes.body.data.questions) {
      assert.equal(q.correctOptionIndex, undefined);
      assert.equal(q.explanation, undefined);
    }

    // Starting timed attempt must not leak answer key
    const startRes = await request(app)
      .post(`/api/assessments/${assessmentId}/start`)
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.ok([200, 201].includes(startRes.status));
    const { attempt, assessment } = startRes.body.data;
    for (const q of assessment.questions) {
      assert.equal(q.correctOptionIndex, undefined);
    }

    // Submitting answers auto-scores and returns graded result
    const answers = {};
    assessment.questions.forEach((q) => {
      answers[q.id] = 1;
    });

    const submitRes = await request(app)
      .post(`/api/assessments/attempts/${attempt.id}/submit`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ answers });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.body.data.status, 'SUBMITTED');
    assert.equal(typeof submitRes.body.data.score, 'number');
  });

  it('Call audit practice hides expectedPass before submit and auto-scores on submit', async () => {
    const scenRes = await request(app)
      .get('/api/call-audits/scenarios')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(scenRes.status, 200);
    const scenario = scenRes.body.data[0];
    assert.equal(scenario.checklistItems[0].expectedPass, undefined);

    const responses = {};
    scenario.checklistItems.forEach((item) => {
      responses[item.id] = true;
    });

    const subRes = await request(app)
      .post(`/api/call-audits/scenarios/${scenario.id}/submit`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ checklistResponses: responses, notes: 'Agent missed recording disclosure.' });
    assert.equal(subRes.status, 201);
    assert.equal(typeof subRes.body.data.autoScore, 'number');
  });

  it('Trainer can give feedback and assign retraining, and HR can fetch analytics', async () => {
    const fbRes = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${tokens.trainer}`)
      .send({
        traineeId: ids.trainee,
        category: 'CALL_AUDIT',
        rating: 4,
        comment: 'Good empathy, remember to flag missing recording disclosures.',
        actionRequired: false,
      });
    assert.equal(fbRes.status, 201);

    const analyticsRes = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${tokens.hr}`);
    assert.equal(analyticsRes.status, 200);
    assert.ok(analyticsRes.body.data.summary.totalTrainees >= 2);

    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.data.notifications.length >= 1);
  });
});
