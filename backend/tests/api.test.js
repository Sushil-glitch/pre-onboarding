const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

let tokens = {};
let ids = {};

describe('OnboardPro v1 API Integration Tests', () => {
  before(async () => {
    const accounts = [
      { key: 'superAdmin', email: 'superadmin.ae@gmail.com', password: 'superadmin@123' },
      { key: 'hr', email: 'hr@company.com', password: 'Password@123' },
      { key: 'manager', email: 'manager.ae@gmail.com', password: 'manager@123' },
      { key: 'trainee', email: 'employee.ae@gmail.com', password: 'employee@123' },
    ];
    for (const acc of accounts) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: acc.email, password: acc.password });
      assert.equal(res.status, 200, `Login failed for ${acc.email}`);
      tokens[acc.key] = res.body.data.token;
      ids[acc.key] = res.body.data.user.id;
    }
  });

  after(async () => {
    await prisma.$disconnect();
  });

  it('GET /api/health, /api/ready, and /api/docs.json work', async () => {
    const health = await request(app).get('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');

    const ready = await request(app).get('/api/ready');
    assert.equal(ready.status, 200);
    assert.equal(ready.body.database, 'connected');

    const docs = await request(app).get('/api/docs.json');
    assert.equal(docs.status, 200);
    assert.equal(docs.body.openapi, '3.0.3');
  });

  it('Refresh token cookie rotation works', async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'employee.ae@gmail.com', password: 'employee@123' });
    assert.equal(loginRes.status, 200);

    const refreshRes = await agent.post('/api/v1/auth/refresh');
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.data.token);
  });

  it('RBAC blocks trainee from listing users, approving onboarding, or reading settings', async () => {
    const usersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(usersRes.status, 403);

    const approveRes = await request(app)
      .patch(`/api/v1/users/${ids.trainee}/onboarding`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ onboardingStatus: 'ONBOARDING_APPROVED' });
    assert.equal(approveRes.status, 403);

    const settingsRes = await request(app)
      .get('/api/v1/settings')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(settingsRes.status, 403);
  });

  it('HR can list users with pagination and export CSV', async () => {
    const usersRes = await request(app)
      .get('/api/v1/users?page=1&limit=10')
      .set('Authorization', `Bearer ${tokens.hr}`);
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.body.pagination.total >= 4);

    const csvRes = await request(app)
      .get('/api/v1/users/export/csv')
      .set('Authorization', `Bearer ${tokens.hr}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.text, /EmployeeCode,FullName,Email/);
  });

  it('Trainee can view modules and update progress', async () => {
    const modRes = await request(app)
      .get('/api/v1/modules')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(modRes.status, 200);
    assert.ok(modRes.body.data.length >= 1);

    const progRes = await request(app)
      .post(`/api/v1/modules/${modRes.body.data[0].id}/progress`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ progressPercent: 100, completed: true });
    assert.equal(progRes.status, 200);
    assert.equal(progRes.body.data.completed, true);
  });

  it('Assessment separation, hidden answer keys, autosave, and auto-scoring work', async () => {
    const practiceRes = await request(app)
      .get('/api/v1/assessments?type=PRACTICE')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(practiceRes.status, 200);
    assert.ok(practiceRes.body.data.every((a) => a.type === 'PRACTICE'));

    const assessmentId = practiceRes.body.data[0].id;
    const startRes = await request(app)
      .post(`/api/v1/assessments/${assessmentId}/start`)
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.ok([200, 201].includes(startRes.status));
    const { attempt, assessment } = startRes.body.data;
    for (const q of assessment.questions) {
      assert.equal(q.correctOptionIndex, undefined);
      assert.equal(q.correctIndices, undefined);
    }

    const autosaveRes = await request(app)
      .patch(`/api/v1/assessments/attempts/${attempt.id}/autosave`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ answers: { [assessment.questions[0].id]: 1 }, flaggedQuestions: [assessment.questions[0].id] });
    assert.equal(autosaveRes.status, 200);

    const submitRes = await request(app)
      .post(`/api/v1/assessments/attempts/${attempt.id}/submit`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ answers: { [assessment.questions[0].id]: 1 } });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.body.data.status, 'SUBMITTED');
    assert.equal(typeof submitRes.body.data.score, 'number');
    assert.ok(Array.isArray(submitRes.body.data.categoryBreakdown));
  });

  it('Call audit practice returns scoreBreakdown and missedCriteria on submit', async () => {
    const scenRes = await request(app)
      .get('/api/v1/call-audits/scenarios')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(scenRes.status, 200);
    const scenario = scenRes.body.data[0];
    assert.equal(scenario.checklistItems[0].expectedPass, undefined);

    const responses = {};
    scenario.checklistItems.forEach((item) => {
      responses[item.id] = true;
    });

    const subRes = await request(app)
      .post(`/api/v1/call-audits/scenarios/${scenario.id}/submit`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ checklistResponses: responses, notes: 'Missed disclosure check.' });
    assert.equal(subRes.status, 201);
    assert.ok(Array.isArray(subRes.body.data.scoreBreakdown));
    assert.ok(Array.isArray(subRes.body.data.missedCriteria));
  });
});
