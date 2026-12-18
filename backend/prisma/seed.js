const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding OnboardPro database with starter modules, scenarios, and assessments...');

  // 1. Departments
  const callAuditDept = await prisma.department.upsert({
    where: { code: 'CALL_AUDIT' },
    update: {},
    create: {
      name: 'Call Audit',
      code: 'CALL_AUDIT',
      description: 'Quality assurance, compliance verification, and call scoring operations.',
    },
  });

  const salesPointDept = await prisma.department.upsert({
    where: { code: 'SALESPOINT' },
    update: {},
    create: {
      name: 'SalesPoint',
      code: 'SALESPOINT',
      description: 'Outbound & inbound consultative sales, objection handling, and conversion.',
    },
  });

  // 2. Platform Setting
  await prisma.platformSetting.upsert({
    where: { key: 'default_passing_score' },
    update: {},
    create: {
      key: 'default_passing_score',
      value: 75,
      description: 'Default passing percentage for final exams',
    },
  });

  // 3. Core Users
  await prisma.user.upsert({
    where: { email: 'superadmin.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-001',
      fullName: 'AE Super Admin',
      email: 'superadmin.ae@gmail.com',
      passwordHash: await bcrypt.hash('superadmin@123', 10),
      role: 'SUPER_ADMIN',
      accountStatus: 'ACTIVE',
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  const aeManager = await prisma.user.upsert({
    where: { email: 'manager.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-002',
      fullName: 'AE Manager',
      email: 'manager.ae@gmail.com',
      passwordHash: await bcrypt.hash('manager@123', 10),
      role: 'TRAINER_MANAGER',
      accountStatus: 'ACTIVE',
      departmentId: callAuditDept.id,
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  const aeEmployee = await prisma.user.upsert({
    where: { email: 'employee.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-003',
      fullName: 'AE Employee',
      email: 'employee.ae@gmail.com',
      passwordHash: await bcrypt.hash('employee@123', 10),
      role: 'TRAINEE',
      accountStatus: 'ACTIVE',
      departmentId: callAuditDept.id,
      trainerId: aeManager.id,
      onboardingStatus: 'TRAINING_IN_PROGRESS',
    },
  });

  await prisma.user.upsert({
    where: { email: 'hr.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-004',
      fullName: 'AE HR Manager',
      email: 'hr.ae@gmail.com',
      passwordHash: await bcrypt.hash('hr@123', 10),
      role: 'HR',
      accountStatus: 'ACTIVE',
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  // 4. Training Modules
  let complianceModule = await prisma.trainingModule.findFirst({
    where: { title: 'Workplace Compliance & Data Security' },
  });
  if (!complianceModule) {
    complianceModule = await prisma.trainingModule.create({
      data: {
        title: 'Workplace Compliance & Data Security',
        description: 'Mandatory PCI-DSS, PII handling, and customer privacy standards.',
        content:
          '1. Never record or store full card numbers or CVV.\n2. Always verify two customer identifiers before sharing account details.\n3. Report suspected data incidents within 15 minutes to Compliance.',
        durationMinutes: 25,
        orderIndex: 1,
        isRequired: true,
        status: 'PUBLISHED',
        createdById: aeManager.id,
        materials: {
          create: [
            {
              title: 'Compliance SOP Handbook',
              type: 'SOP',
              contentText: 'Standard operating procedure for PII & PCI compliance.',
              orderIndex: 1,
            },
          ],
        },
      },
    });
  }

  if (!(await prisma.trainingModule.findFirst({ where: { title: 'Call Audit Rubric & QA Scoring Framework' } }))) {
    await prisma.trainingModule.create({
      data: {
        title: 'Call Audit Rubric & QA Scoring Framework',
        description: 'Learn how to score greeting, disclosure, active listening, and fatal compliance errors.',
        content:
          'Every call is evaluated across 5 pillars:\n- Opening & Recording Disclosure (15%)\n- Customer Verification (20%)\n- Issue Diagnosis & Empathy (25%)\n- Policy Accuracy (25%)\n- Closing & Next Steps (15%)',
        durationMinutes: 35,
        orderIndex: 2,
        isRequired: true,
        status: 'PUBLISHED',
        departmentId: callAuditDept.id,
        createdById: aeManager.id,
      },
    });
  }

  if (!(await prisma.trainingModule.findFirst({ where: { title: 'SalesPoint Consultative Pitch & SPIN Framework' } }))) {
    await prisma.trainingModule.create({
      data: {
        title: 'SalesPoint Consultative Pitch & SPIN Framework',
        description: 'Structuring discovery questions, value framing, and closing techniques.',
        content:
          'SalesPoint reps follow the SPIN methodology:\n- Situation: Understand current workflow\n- Problem: Identify friction and cost\n- Implication: Quantify impact of inaction\n- Need-Payoff: Present SalesPoint ROI clearly before quoting price.',
        durationMinutes: 40,
        orderIndex: 2,
        isRequired: true,
        status: 'PUBLISHED',
        departmentId: salesPointDept.id,
        createdById: aeManager.id,
      },
    });
  }

  // Assign Compliance module to AE Employee
  await prisma.trainingAssignment.upsert({
    where: { moduleId_traineeId: { moduleId: complianceModule.id, traineeId: aeEmployee.id } },
    update: {},
    create: {
      moduleId: complianceModule.id,
      traineeId: aeEmployee.id,
      isMandatory: true,
    },
  });

  // 5. Call Audit Scenarios
  if ((await prisma.callAuditScenario.count()) === 0) {
    await prisma.callAuditScenario.create({
      data: {
        title: 'Inbound Billing Dispute — Missing Disclosure Check',
        description: 'Audit this recorded billing support call for greeting, verification, and compliance.',
        callType: 'Inbound Support',
        durationSeconds: 195,
        departmentId: callAuditDept.id,
        createdById: aeManager.id,
        transcript: [
          { speaker: 'Agent', timestamp: '00:02', text: 'Thank you for calling Support, my name is Maya. How can I help you today?' },
          { speaker: 'Customer', timestamp: '00:08', text: 'Hi, I was charged twice for my monthly subscription!' },
          { speaker: 'Agent', timestamp: '00:14', text: 'I completely understand how frustrating that is. Let me check your account. Can you confirm your registered email and last 4 digits of your phone?' },
          { speaker: 'Customer', timestamp: '00:25', text: 'Sure, it is alex@example.com and 4491.' },
          { speaker: 'Agent', timestamp: '00:34', text: 'Thank you. I see the duplicate pending authorization. I have initiated a reversal which reflects in 3-5 business days.' },
        ],
        checklistItems: [
          { id: 'c1', criterion: 'Agent stated name and brand greeting', category: 'Customer Greeting', weight: 20, expectedPass: true },
          { id: 'c2', criterion: 'Agent stated call recording disclosure', category: 'Process Compliance', weight: 30, expectedPass: false },
          { id: 'c3', criterion: 'Agent verified two customer identifiers', category: 'Customer Verification', weight: 25, expectedPass: true },
          { id: 'c4', criterion: 'Agent showed empathy and clear timeline', category: 'Problem Resolution', weight: 25, expectedPass: true },
        ],
      },
    });
  }

  // 6. Mock Sales Scenarios
  if ((await prisma.mockSalesScenario.count()) === 0) {
    await prisma.mockSalesScenario.create({
      data: {
        title: 'SMB Retail Owner — Price & Switching Cost Objection',
        description: 'Pitch SalesPoint POS & Analytics to a multi-store retail owner hesitant about switching.',
        customerPersona: 'Rajesh, owner of 3 electronics stores, currently using spreadsheets and an older billing tool.',
        objections: [
          'Your monthly subscription feels higher than our current basic billing tool.',
          'Migrating 4,000 SKUs and training my staff will disrupt weekend sales.',
        ],
        evaluationCriteria: [
          { id: 'e1', criterion: 'Discovery & ROI Framing', maxPoints: 35 },
          { id: 'e2', criterion: 'Price Objection Handling', maxPoints: 35 },
          { id: 'e3', criterion: 'Migration Assurance & Clear CTA', maxPoints: 30 },
        ],
        branchingNodes: [
          {
            id: 'n1',
            prompt: 'Customer: "Your monthly price is double what I pay now. Why should I switch?"',
            options: [
              { label: 'Offer an immediate 40% discount without asking questions', points: 5, nextNodeId: 'n2' },
              { label: 'Acknowledge the cost and ask how many hours/week are spent reconciling 3 stores manually', points: 25, nextNodeId: 'n2' },
              { label: 'Tell them cheap tools are unreliable', points: 0, nextNodeId: 'n2' },
            ],
          },
          {
            id: 'n2',
            prompt: 'Customer: "Even if it saves time, migrating 4,000 SKUs will disrupt weekend sales."',
            options: [
              { label: 'Explain our 24-hour off-peak guided SKU migration with zero weekend downtime', points: 25, nextNodeId: null },
              { label: 'Tell them to close the store for a day', points: 0, nextNodeId: null },
            ],
          },
        ],
        idealPitch:
          'Acknowledge current setup, quantify hours lost to manual reconciliation across 3 stores, highlight automated SKU migration in under 24 hours with zero weekend downtime, and propose a 15-minute live store walkthrough.',
        departmentId: salesPointDept.id,
        createdById: aeManager.id,
      },
    });
  }

  // 7. Assessments (PRACTICE & FINAL)
  let practiceAssessment = await prisma.assessment.findFirst({
    where: { title: 'Call Audit Practice Drill' },
  });
  if (!practiceAssessment) {
    practiceAssessment = await prisma.assessment.create({
      data: {
        title: 'Call Audit Practice Drill',
        description: 'Practice quiz on QA scoring rules and compliance disclosures.',
        type: 'PRACTICE',
        departmentId: callAuditDept.id,
        durationMinutes: 15,
        passingScore: 70,
        maxAttempts: 10,
        randomizeOrder: true,
        createdById: aeManager.id,
        questions: {
          create: [
            {
              orderIndex: 1,
              questionType: 'MCQ',
              category: 'Compliance',
              prompt: 'Which omission is classified as a Zero-Tolerance Fatal Error on an inbound audit?',
              options: [
                'Slightly long hold time under 45 seconds',
                'Skipping mandatory call recording disclosure',
                'Asking the customer to repeat their first name',
                'Using a warm closing instead of scripted closing',
              ],
              correctOptionIndex: 1,
              explanation: 'Missing the legal call recording disclosure is a mandatory compliance fatal error.',
              points: 25,
            },
            {
              orderIndex: 2,
              questionType: 'TRUE_FALSE',
              category: 'Verification',
              prompt: 'True or False: Only one customer identifier is required before disclosing billing history.',
              options: ['True', 'False'],
              correctOptionIndex: 1,
              explanation: 'Policy requires two independent customer identifiers.',
              points: 25,
            },
            {
              orderIndex: 3,
              questionType: 'MULTI_SELECT',
              category: 'QA Pillars',
              prompt: 'Select ALL pillars included in the 5-pillar Call Audit rubric:',
              options: ['Opening & Disclosure', 'Customer Verification', 'Personal Social Media Check', 'Policy Accuracy'],
              correctIndices: [0, 1, 3],
              points: 50,
            },
          ],
        },
      },
    });
  }

  if (!(await prisma.assessment.findFirst({ where: { title: 'Call Audit Final Certification Exam' } }))) {
    await prisma.assessment.create({
      data: {
        title: 'Call Audit Final Certification Exam',
        description: 'Timed final certification assessment required for Call Audit onboarding approval.',
        type: 'FINAL',
        departmentId: callAuditDept.id,
        durationMinutes: 20,
        passingScore: 75,
        maxAttempts: 3,
        createdById: aeManager.id,
        questions: {
          create: [
            {
              orderIndex: 1,
              questionType: 'MCQ',
              category: 'Verification',
              prompt: 'An agent provides an accurate refund timeline but forgets to verify the caller. What is the audit outcome?',
              options: ['Pass with minor deduction', 'Auto-Fail due to verification breach', 'Bonus points for speed', 'No impact'],
              correctOptionIndex: 1,
              points: 50,
            },
            {
              orderIndex: 2,
              questionType: 'MCQ',
              category: 'Security',
              prompt: 'Which data element must NEVER be spoken aloud or stored in call notes?',
              options: ['Ticket ID', 'Full 16-digit card number & CVV', 'First name', 'Call timestamp'],
              correctOptionIndex: 1,
              points: 50,
            },
          ],
        },
      },
    });
  }

  if (!(await prisma.assessment.findFirst({ where: { title: 'SalesPoint Practice Quiz' } }))) {
    await prisma.assessment.create({
      data: {
        title: 'SalesPoint Practice Quiz',
        description: 'Practice assessment on SPIN discovery and objection handling.',
        type: 'PRACTICE',
        departmentId: salesPointDept.id,
        durationMinutes: 15,
        passingScore: 70,
        maxAttempts: 10,
        createdById: aeManager.id,
        questions: {
          create: [
            {
              orderIndex: 1,
              questionType: 'MCQ',
              category: 'Methodology',
              prompt: 'What does the "I" in the SPIN sales framework stand for?',
              options: ['Incentive', 'Implication', 'Integration', 'Invoice'],
              correctOptionIndex: 1,
              points: 50,
            },
            {
              orderIndex: 2,
              questionType: 'MCQ',
              category: 'Objection Handling',
              prompt: 'When should pricing be introduced in a consultative SalesPoint pitch?',
              options: ['First 10 seconds', 'After establishing value and ROI', 'Never', 'Only via email'],
              correctOptionIndex: 1,
              points: 50,
            },
          ],
        },
      },
    });
  }

  // Assign Practice Assessment to AE Employee
  await prisma.assessmentAssignment.upsert({
    where: { assessmentId_traineeId: { assessmentId: practiceAssessment.id, traineeId: aeEmployee.id } },
    update: {},
    create: {
      assessmentId: practiceAssessment.id,
      traineeId: aeEmployee.id,
    },
  });

  // 8. Notification for AE Employee
  if ((await prisma.notification.count({ where: { userId: aeEmployee.id } })) === 0) {
    await prisma.notification.create({
      data: {
        userId: aeEmployee.id,
        title: 'Training & Practice Assigned',
        message: 'AE Manager assigned "Workplace Compliance & Data Security" and "Call Audit Practice Drill" to you.',
        type: 'TRAINING',
        link: '/modules',
      },
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
