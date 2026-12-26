const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

let tokens = {};
let ids = {};
const created = {
  moduleId: null,
  bulkModuleId: null,
  assessmentId: null,
  scenarioId: null,
  salesScenarioId: null,
  feedbackId: null,
  retrainingId: null,
};

describe('OnboardPro Full Module-by-Module Integration Tests', () => {
  before(async () => {
    const accounts = [
      { key: 'superAdmin', email: 'superadmin.ae@gmail.com', password: 'superadmin@123' },
      { key: 'hr', email: 'hr.ae@gmail.com', password: 'hr@123' },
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
    if (created.assessmentId) await prisma.assessment.delete({ where: { id: created.assessmentId } }).catch(() => {});
    if (created.scenarioId) await prisma.callAuditScenario.delete({ where: { id: created.scenarioId } }).catch(() => {});
    if (created.salesScenarioId) await prisma.mockSalesScenario.delete({ where: { id: created.salesScenarioId } }).catch(() => {});
    if (created.bulkModuleId) await prisma.trainingModule.delete({ where: { id: created.bulkModuleId } }).catch(() => {});
    if (created.moduleId) await prisma.trainingModule.delete({ where: { id: created.moduleId } }).catch(() => {});
    if (created.feedbackId) await prisma.trainerFeedback.delete({ where: { id: created.feedbackId } }).catch(() => {});
    if (created.retrainingId) await prisma.retrainingAssignment.delete({ where: { id: created.retrainingId } }).catch(() => {});
    await prisma.notification.deleteMany({ where: { userId: ids.trainee } }).catch(() => {});
    await prisma.onboardingApproval.deleteMany({ where: { traineeId: ids.trainee } }).catch(() => {});
    await prisma.statusHistory.deleteMany({ where: { userId: ids.trainee } }).catch(() => {});
    await prisma.user.update({
      where: { id: ids.trainee },
      data: { onboardingStatus: 'NOT_STARTED', onboardingNotes: null, approvedById: null, approvedAt: null },
    }).catch(() => {});
    await prisma.$disconnect();
  });

  it('Health, readiness, Swagger JSON, and refresh-token rotation work', async () => {
    const health = await request(app).get('/api/health');
    assert.equal(health.status, 200);
    const ready = await request(app).get('/api/ready');
    assert.equal(ready.status, 200);
    const docs = await request(app).get('/api/docs.json');
    assert.equal(docs.status, 200);

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({ email: 'employee.ae@gmail.com', password: 'employee@123' });
    assert.equal(loginRes.status, 200);
    const refreshRes = await agent.post('/api/v1/auth/refresh');
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.data.token);
  });

  it('RBAC enforces permissions across all 4 roles', async () => {
    const traineeUsers = await request(app).get('/api/v1/users').set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(traineeUsers.status, 403);

    const hrUsers = await request(app).get('/api/v1/users?page=1&limit=10').set('Authorization', `Bearer ${tokens.hr}`);
    assert.equal(hrUsers.status, 200);
    assert.ok(hrUsers.body.pagination.total >= 4);

    const alloc = await request(app)
      .patch(`/api/v1/users/${ids.trainee}/allocate-department`)
      .set('Authorization', `Bearer ${tokens.hr}`)
      .send({ departmentId: ids.departmentId, trainerId: ids.manager });
    assert.equal(alloc.status, 200);
  });

  it('Training modules: create, bulk import draft, approve, assign, and trainee completion sync', async () => {
    const createMod = await request(app)
      .post('/api/v1/modules')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        title: 'Verification Module',
        description: 'Module created by Manager',
        content: 'Detailed compliance training content.',
        durationMinutes: 20,
        departmentId: ids.departmentId,
      });
    assert.equal(createMod.status, 201);
    created.moduleId = createMod.body.data.id;

    const assignMod = await request(app)
      .post(`/api/v1/modules/${created.moduleId}/assign`)
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ traineeId: ids.trainee, isMandatory: true });
    assert.equal(assignMod.status, 201);

    const traineeMods = await request(app).get('/api/v1/modules').set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(traineeMods.status, 200);
    assert.ok(traineeMods.body.data.some((m) => m.id === created.moduleId));

    const progRes = await request(app)
      .post(`/api/v1/modules/${created.moduleId}/progress`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ progressPercent: 100, completed: true });
    assert.equal(progRes.status, 200);
    assert.equal(progRes.body.data.completed, true);

    const bulkRes = await request(app)
      .post('/api/v1/modules/bulk-import')
      .set('Authorization', `Bearer ${tokens.superAdmin}`)
      .field('title', 'Bulk Draft SOP')
      .field('departmentId', ids.departmentId)
      .field('traineeId', ids.trainee)
      .attach('file', Buffer.from('Compliance SOP text.'), 'sop.txt');
    assert.equal(bulkRes.status, 201);
    assert.equal(bulkRes.body.data.status, 'DRAFT');
    created.bulkModuleId = bulkRes.body.data.id;

    const approveRes = await request(app)
      .patch(`/api/v1/modules/${created.bulkModuleId}`)
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ status: 'PUBLISHED' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.status, 'PUBLISHED');
  });

  it('Call Audit & Mock Sales: create, trainee submit, and manager review sync', async () => {
    const createCall = await request(app)
      .post('/api/v1/call-audits/scenarios')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        title: 'Call Audit Verification',
        description: 'Verify greeting and disclosure',
        callType: 'Inbound Support',
        durationSeconds: 120,
        departmentId: ids.departmentId,
        transcript: [{ speaker: 'Agent', timestamp: '00:01', text: 'Hello, this call is recorded.' }],
        checklistItems: [{ id: 'c1', criterion: 'Disclosure', category: 'Compliance', weight: 100, expectedPass: true }],
      });
    assert.equal(createCall.status, 201);
    created.scenarioId = createCall.body.data.id;

    const submitCall = await request(app)
      .post(`/api/v1/call-audits/scenarios/${created.scenarioId}/submit`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ checklistResponses: { c1: true }, notes: 'Clear disclosure.' });
    assert.equal(submitCall.status, 201);
    assert.equal(submitCall.body.data.autoScore, 100);

    const reviewCall = await request(app)
      .patch(`/api/v1/call-audits/submissions/${submitCall.body.data.id}/review`)
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ trainerScore: 95, trainerFeedback: 'Well audited.' });
    assert.equal(reviewCall.status, 200);
    assert.equal(reviewCall.body.data.trainerScore, 95);

    const createSales = await request(app)
      .post('/api/v1/mock-sales/scenarios')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        title: 'SalesPoint Verification',
        description: 'Handle price objection',
        customerPersona: 'Retail owner',
        objections: ['Too expensive'],
        evaluationCriteria: [{ id: 'e1', criterion: 'ROI', maxPoints: 100 }],
        idealPitch: 'Focus on ROI and time saved.',
        departmentId: ids.departmentId,
      });
    assert.equal(createSales.status, 201);
    created.salesScenarioId = createSales.body.data.id;

    const submitSales = await request(app)
      .post(`/api/v1/mock-sales/scenarios/${created.salesScenarioId}/submit`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ pitchResponse: 'Our POS saves 10 hours a week.', objectionResponses: { 0: 'ROI pays back in month 1.' } });
    assert.equal(submitSales.status, 201);

    const reviewSales = await request(app)
      .patch(`/api/v1/mock-sales/submissions/${submitSales.body.data.id}/review`)
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ trainerScore: 90, trainerFeedback: 'Strong ROI framing.' });
    assert.equal(reviewSales.status, 200);
  });

  it('Assessments, Feedback, Retraining, Onboarding Approval, and Analytics sync properly', async () => {
    const createAss = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        title: 'Final Verification Exam',
        description: 'Verification exam',
        type: 'FINAL',
        departmentId: ids.departmentId,
        durationMinutes: 10,
        passingScore: 70,
        maxAttempts: 3,
        questions: [
          {
            questionType: 'MCQ',
            category: 'Compliance',
            prompt: 'Mandatory step?',
            options: ['Skip', 'Disclosure'],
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

    const startRes = await request(app)
      .post(`/api/v1/assessments/${created.assessmentId}/start`)
      .set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(startRes.status, 201);
    const { attempt, assessment } = startRes.body.data;
    assert.equal(assessment.questions[0].correctOptionIndex, undefined);

    const submitRes = await request(app)
      .post(`/api/v1/assessments/attempts/${attempt.id}/submit`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ answers: { [assessment.questions[0].id]: 1 } });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.body.data.score, 100);
    assert.equal(submitRes.body.data.passed, true);

    const fbRes = await request(app)
      .post('/api/v1/feedback')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ traineeId: ids.trainee, category: 'ASSESSMENT', rating: 5, comment: 'Ready for onboarding.' });
    assert.equal(fbRes.status, 201);
    created.feedbackId = fbRes.body.data.id;

    const rtRes = await request(app)
      .post('/api/v1/retraining')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ traineeId: ids.trainee, reason: 'Optional refresher', targetScore: 85 });
    assert.equal(rtRes.status, 201);
    created.retrainingId = rtRes.body.data.id;

    const rtDone = await request(app)
      .patch(`/api/v1/retraining/${created.retrainingId}/status`)
      .set('Authorization', `Bearer ${tokens.trainee}`)
      .send({ status: 'COMPLETED' });
    assert.equal(rtDone.status, 200);

    // Only Super Admin can grant final PO Pass/Fail approval (HR & Manager must receive 403)
    const hrAttempt = await request(app)
      .patch(`/api/v1/users/${ids.trainee}/onboarding`)
      .set('Authorization', `Bearer ${tokens.hr}`)
      .send({ onboardingStatus: 'ONBOARDING_APPROVED', onboardingNotes: 'Should be blocked' });
    assert.equal(hrAttempt.status, 403);

    const approve = await request(app)
      .patch(`/api/v1/users/${ids.trainee}/onboarding`)
      .set('Authorization', `Bearer ${tokens.superAdmin}`)
      .send({ onboardingStatus: 'ONBOARDING_APPROVED', onboardingNotes: 'All checks passed' });
    assert.equal(approve.status, 200);

    const traineeDash = await request(app).get('/api/v1/analytics/dashboard').set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(traineeDash.status, 200);
    assert.equal(traineeDash.body.data.summary.onboardingStatus, 'ONBOARDING_APPROVED');

    const notifs = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${tokens.trainee}`);
    assert.equal(notifs.status, 200);
    assert.ok(notifs.body.data.notifications.length >= 3);
  });

  it('Regression: Trainer isolation, StatusHistory logging, manual evaluation sync, and HR notification', async () => {
    const salesTrainerLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'trainer.sales.ae@gmail.com', password: 'trainer@123' });
    assert.equal(salesTrainerLogin.status, 200);
    const salesTrainerToken = salesTrainerLogin.body.data.token;

    // Cross-department trainer should get 403 on Call Audit trainee profile & onboarding update
    const forbiddenProfile = await request(app)
      .get(`/api/v1/users/${ids.trainee}`)
      .set('Authorization', `Bearer ${salesTrainerToken}`);
    assert.equal(forbiddenProfile.status, 403);

    const forbiddenOnboard = await request(app)
      .patch(`/api/v1/users/${ids.trainee}/onboarding`)
      .set('Authorization', `Bearer ${salesTrainerToken}`)
      .send({ onboardingStatus: 'READY_FOR_ONBOARDING' });
    assert.equal(forbiddenOnboard.status, 403);

    // Trainer cannot grant final ONBOARDING_APPROVED
    const trainerApprove = await request(app)
      .patch(`/api/v1/users/${ids.trainee}/onboarding`)
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ onboardingStatus: 'ONBOARDING_APPROVED' });
    assert.equal(trainerApprove.status, 403);

    // Trainer can mark trainee READY_FOR_ONBOARDING and HR receives notification
    const trainerReady = await request(app)
      .patch(`/api/v1/users/${ids.trainee}/onboarding`)
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({ onboardingStatus: 'READY_FOR_ONBOARDING', onboardingNotes: 'Verified by trainer' });
    assert.equal(trainerReady.status, 200);

    const hrNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokens.hr}`);
    assert.equal(hrNotifs.status, 200);
    assert.ok(hrNotifs.body.data.notifications.some((n) => n.title === 'Trainee Ready for Final Approval'));

    // Descriptive Final assessment -> manual evaluation -> UNDER_REVIEW + StatusHistory
    const descAss = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${tokens.manager}`)
      .send({
        title: 'Descriptive Final Exam',
        description: 'Manual eval test',
        type: 'FINAL',
        departmentId: ids.departmentId,
        durationMinutes: 10,
        passingScore: 70,
        maxAttempts: 3,
        questions: [
          {
            questionType: 'DESCRIPTIVE',
            category: 'Communication',
            prompt: 'Explain call disclosure.',
            options: [],
            points: 100,
          },
        ],
      });
    assert.equal(descAss.status, 201);
    const descAssId = descAss.body.data.id;

    try {
      const startDesc = await request(app)
        .post(`/api/v1/assessments/${descAssId}/start`)
        .set('Authorization', `Bearer ${tokens.trainee}`);
      assert.equal(startDesc.status, 201);
      const attemptId = startDesc.body.data.attempt.id;
      const qId = startDesc.body.data.assessment.questions[0].id;

      const submitDesc = await request(app)
        .post(`/api/v1/assessments/attempts/${attemptId}/submit`)
        .set('Authorization', `Bearer ${tokens.trainee}`)
        .send({ answers: { [qId]: 'Always disclose recording at start of call.' } });
      assert.equal(submitDesc.status, 200);
      assert.equal(submitDesc.body.data.manualEvaluationPending, true);

      const evalRes = await request(app)
        .patch(`/api/v1/assessments/attempts/${attemptId}/evaluate`)
        .set('Authorization', `Bearer ${tokens.manager}`)
        .send({ score: 88, evaluationNotes: 'Clear and accurate explanation.' });
      assert.equal(evalRes.status, 200);
      assert.equal(evalRes.body.data.status, 'EVALUATED');
      assert.equal(evalRes.body.data.passed, true);

      const profileRes = await request(app)
        .get(`/api/v1/users/${ids.trainee}`)
        .set('Authorization', `Bearer ${tokens.hr}`);
      assert.equal(profileRes.status, 200);
      assert.ok(profileRes.body.data.statusHistory.length >= 2);
    } finally {
      await prisma.assessment.delete({ where: { id: descAssId } }).catch(() => {});
      await prisma.notification.deleteMany({ where: { userId: ids.hr } }).catch(() => {});
    }
  });

  it('Technology Dept: invite flow, profile, setup checklist, assignment review, support ticket, and certificate', async () => {
    const techDept = await prisma.department.findUnique({ where: { code: 'TECHNOLOGY' } });
    assert.ok(techDept, 'TECHNOLOGY department must be seeded');

    // 1. Admin invites a Technology employee
    const inviteRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${tokens.hr}`)
      .send({
        employeeCode: 'TECH-TEST-01',
        fullName: 'Test Tech Employee',
        email: 'tech.test@example.com',
        sendInvite: true,
        role: 'TRAINEE',
        departmentId: techDept.id,
        specialization: 'FULL_STACK_DEVELOPER',
      });
    assert.equal(inviteRes.status, 201);
    assert.equal(inviteRes.body.data.accountStatus, 'INVITED');
    assert.ok(inviteRes.body.inviteToken);
    const techUserId = inviteRes.body.data.id;

    try {
      // 2. INVITED account cannot log in before accepting invite
      const blockedLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'tech.test@example.com', password: 'AnyPassword@123' });
      assert.equal(blockedLogin.status, 403);

      // 3. Employee accepts invite and sets password
      const acceptRes = await request(app)
        .post('/api/v1/auth/accept-invite')
        .send({ token: inviteRes.body.inviteToken, password: 'TechPassword@123' });
      assert.equal(acceptRes.status, 200);

      // 4. Login as activated Tech employee
      const techLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'tech.test@example.com', password: 'TechPassword@123' });
      assert.equal(techLogin.status, 200);
      const techToken = techLogin.body.data.token;

      // 5. Save technical profile
      const profRes = await request(app)
        .put('/api/v1/tech/technical-profiles/me')
        .set('Authorization', `Bearer ${techToken}`)
        .send({
          qualification: 'B.Tech',
          institution: 'Test University',
          branch: 'CS',
          graduationYear: 2025,
          programmingLanguages: ['JavaScript', 'SQL'],
          skills: [{ name: 'React', level: 'Intermediate' }],
          githubUrl: 'https://github.com/example/tech-test',
        });
      assert.equal(profRes.status, 200);
      assert.ok(profRes.body.data.completionPercent > 0);

      // 6. Setup checklist progress
      const setupList = await request(app).get('/api/v1/tech/setup-checklists').set('Authorization', `Bearer ${techToken}`);
      assert.equal(setupList.status, 200);
      assert.ok(setupList.body.data.length > 0);
      const firstTool = setupList.body.data[0];
      const progRes = await request(app)
        .patch(`/api/v1/tech/setup-checklists/${firstTool.id}/progress`)
        .set('Authorization', `Bearer ${techToken}`)
        .send({ status: 'COMPLETED' });
      assert.equal(progRes.status, 200);

      // 7. Practical assignment submit & HR/Lead review
      const assignList = await request(app).get('/api/v1/tech/assignments').set('Authorization', `Bearer ${techToken}`);
      assert.equal(assignList.status, 200);
      assert.ok(assignList.body.data.length > 0);
      const firstAssign = assignList.body.data[0];
      const subRes = await request(app)
        .post(`/api/v1/tech/assignments/${firstAssign.id}/submit`)
        .set('Authorization', `Bearer ${techToken}`)
        .send({ githubUrl: 'https://github.com/example/repo', comments: 'Initial submission' });
      assert.equal(subRes.status, 201);

      const revRes = await request(app)
        .patch(`/api/v1/tech/assignments/submissions/${subRes.body.data.id}/review`)
        .set('Authorization', `Bearer ${tokens.hr}`)
        .send({ status: 'APPROVED', marks: 92, feedback: 'Clean implementation.' });
      assert.equal(revRes.status, 200);
      assert.equal(revRes.body.data.status, 'APPROVED');

      // 8. Support ticket creation & reply
      const tktRes = await request(app)
        .post('/api/v1/tech/support-tickets')
        .set('Authorization', `Bearer ${techToken}`)
        .send({ subject: 'Need repo access', category: 'GitHub access', priority: 'MEDIUM', description: 'Please add me to training repo.' });
      assert.equal(tktRes.status, 201);

      // 9. Certificate locked before approval, issued after approval
      const earlyCert = await request(app)
        .post(`/api/v1/tech/certificates/issue/${techUserId}`)
        .set('Authorization', `Bearer ${tokens.hr}`);
      assert.equal(earlyCert.status, 400);

      const approveRes = await request(app)
        .patch(`/api/v1/users/${techUserId}/onboarding`)
        .set('Authorization', `Bearer ${tokens.superAdmin}`)
        .send({ onboardingStatus: 'ONBOARDING_APPROVED', onboardingNotes: 'Completed all checks' });
      assert.equal(approveRes.status, 200);

      const certRes = await request(app)
        .post(`/api/v1/tech/certificates/issue/${techUserId}`)
        .set('Authorization', `Bearer ${tokens.hr}`);
      assert.equal(certRes.status, 201);
      assert.ok(certRes.body.data.certificateCode.startsWith('AE-CERT-'));

      // 10. Tech dashboard returns real aggregated metrics
      const techDash = await request(app).get('/api/v1/tech/tech-dashboard').set('Authorization', `Bearer ${techToken}`);
      assert.equal(techDash.status, 200);
      assert.equal(techDash.body.data.hasCertificate, true);
      assert.ok(techDash.body.data.overallProgress > 0);
    } finally {
      await prisma.user.delete({ where: { id: techUserId } }).catch(() => {});
    }
  });
});
