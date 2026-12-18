const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

let tokens = {};
let ids = {};
const created = { moduleId: null, assessmentId: null, scenarioId: null };

describe('OnboardPro v1 API Integration Tests', () => {
  before(async () => {
    const accounts = [
      { key: 'superAdmin', email: 'superadmin.ae@gmail.com', password: 'superadmin@123' },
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
      if (res.body.data.user.departmentId) {
        ids.departmentId = res.body.data.user.departmentId;
      }
    }
  });

  after(async () => {
    if (created.assessmentId) {
      await prisma.assessment.delete({ where: { id: created.assessmentId } }).catch(() => {});
    }
    if (created.scenarioId) {
      await prisma.callAuditScenario.delete({ where: { id: created.scenarioId } }).catch(() => {});
    }
    if (created.moduleId) {
      await prisma.trainingModule.delete({ where: { id: created.moduleId } }).catch(() => {});
    }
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

  it('Super Admin can list users with pagination and export CSV', async () => {
    const usersRes = await request(app)
      .get('/api/v1/users?page=1&limit=10')
      .set('Authorization', `Bearer ${tokens.superAdmin}`);
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.body.pagination.total >= 3);

    const csvRes = await request(app)
      .get('/api/v1/users/export/csv')
      .set('Authorization', `Bearer ${tokens.superAdmin}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.text, /EmployeeCode,FullName,Email/);
  });

  it('Manager can create a module and trainee can complete it', async () => {
    const createMod = await request(app)
      .post('/api/v1/modules')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        title: 'Integration Test Module',
        description: 'Temporary test module for verification',
        content: 'Detailed compliance steps for verification.',
        durationMinutes: 15,
        departmentId: ids.departmentId,
      });
    assert.equal(createMod.status, 201);
    created.moduleId = createMod.body.data.id;

    const modRes = await request(app)
      .get('/api/v1/modules')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(modRes.status, 200);
    assert.ok(modRes.body.data.some((m) => m.id === created.moduleId));

    const assignMod = await request(app)
      .post(`/api/v1/modules/${created.moduleId}/assign`)
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ traineeId: ids.trainee, isMandatory: true });
    assert.equal(assignMod.status, 201);

    const progRes = await request(app)
      .post(`/api/v1/modules/${created.moduleId}/progress`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ progressPercent: 100, completed: true });
    assert.equal(progRes.status, 200);
    assert.equal(progRes.body.data.completed, true);

    // Bulk import PDF/Text draft -> Manager verifies & approves -> Trainee receives notification
    const bulkRes = await request(app)
      .post('/api/v1/modules/bulk-import')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .field('title', 'Bulk Imported SOP Draft')
      .field('departmentId', ids.departmentId)
      .field('traineeId', ids.trainee)
      .attach('file', Buffer.from('Sample SOP compliance policy content.'), 'sop-draft.txt');
    assert.equal(bulkRes.status, 201);
    assert.equal(bulkRes.body.data.status, 'DRAFT');

    const approveRes = await request(app)
      .patch(`/api/v1/modules/${bulkRes.body.data.id}`)
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ status: 'PUBLISHED' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.status, 'PUBLISHED');

    await prisma.trainingModule.delete({ where: { id: bulkRes.body.data.id } }).catch(() => {});
  });

  it('Assessment separation, hidden answer keys, autosave, and auto-scoring work', async () => {
    const createAss = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        title: 'Integration Test Practice',
        description: 'Temporary practice assessment',
        type: 'PRACTICE',
        departmentId: ids.departmentId,
        durationMinutes: 10,
        passingScore: 70,
        maxAttempts: 5,
        questions: [
          {
            questionType: 'MCQ',
            category: 'Compliance',
            prompt: 'Which step is mandatory on every inbound call?',
            options: ['Skip greeting', 'Recording disclosure', 'Hang up', 'Ask for CVV'],
            correctOptionIndex: 1,
            points: 100,
          },
        ],
      });
    assert.equal(createAss.status, 201);
    created.assessmentId = createAss.body.data.id;

    const assignAss = await request(app)
      .post(`/api/v1/assessments/${created.assessmentId}/assign`)
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ traineeId: ids.trainee });
    assert.equal(assignAss.status, 201);

    const notifRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.data.notifications.length >= 1);

    const startRes = await request(app)
      .post(`/api/v1/assessments/${created.assessmentId}/start`)
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(startRes.status, 201);
    const { attempt, assessment } = startRes.body.data;
    assert.equal(assessment.questions[0].correctOptionIndex, undefined);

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
    assert.equal(submitRes.body.data.score, 100);
    assert.equal(submitRes.body.data.passed, true);
  });

  it('Call audit practice hides expectedPass and returns scoreBreakdown on submit', async () => {
    const createScen = await request(app)
      .post('/api/v1/call-audits/scenarios')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        title: 'Integration Test Call Audit',
        description: 'Temporary call audit scenario',
        callType: 'Inbound Support',
        durationSeconds: 120,
        departmentId: ids.departmentId,
        transcript: [{ speaker: 'Agent', timestamp: '00:01', text: 'Hello, this call is recorded.' }],
        checklistItems: [
          { id: 'c1', criterion: 'Greeting & disclosure', category: 'Compliance', weight: 100, expectedPass: true },
        ],
      });
    assert.equal(createScen.status, 201);
    created.scenarioId = createScen.body.data.id;

    const scenRes = await request(app)
      .get('/api/v1/call-audits/scenarios')
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(scenRes.status, 200);
    const scenario = scenRes.body.data.find((s) => s.id === created.scenarioId);
    assert.equal(scenario.checklistItems[0].expectedPass, undefined);

    const subRes = await request(app)
      .post(`/api/v1/call-audits/scenarios/${created.scenarioId}/submit`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ checklistResponses: { c1: true }, notes: 'Verified disclosure.' });
    assert.equal(subRes.status, 201);
    assert.equal(subRes.body.data.autoScore, 100);
    assert.ok(Array.isArray(subRes.body.data.scoreBreakdown));
  });
});
