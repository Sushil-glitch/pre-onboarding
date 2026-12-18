const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Call Audit & SalesPoint Pre-Onboarding database...');
  const passwordHash = await bcrypt.hash('Password@123', 10);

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

  // 2. Users (4 Roles)
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@company.com' },
    update: {},
    create: {
      employeeCode: 'EMP-001',
      fullName: 'Aarav Mehta',
      email: 'superadmin@company.com',
      passwordHash,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      onboardingStatus: 'APPROVED',
    },
  });

  const hrUser = await prisma.user.upsert({
    where: { email: 'hr@company.com' },
    update: {},
    create: {
      employeeCode: 'EMP-002',
      fullName: 'Priya Nair',
      email: 'hr@company.com',
      passwordHash,
      role: 'HR',
      status: 'ACTIVE',
      onboardingStatus: 'APPROVED',
    },
  });

  const auditTrainer = await prisma.user.upsert({
    where: { email: 'trainer.audit@company.com' },
    update: {},
    create: {
      employeeCode: 'EMP-003',
      fullName: 'Rohan Kulkarni',
      email: 'trainer.audit@company.com',
      passwordHash,
      role: 'TRAINER_MANAGER',
      status: 'ACTIVE',
      departmentId: callAuditDept.id,
      onboardingStatus: 'APPROVED',
    },
  });

  const salesTrainer = await prisma.user.upsert({
    where: { email: 'trainer.sales@company.com' },
    update: {},
    create: {
      employeeCode: 'EMP-004',
      fullName: 'Sneha Verma',
      email: 'trainer.sales@company.com',
      passwordHash,
      role: 'TRAINER_MANAGER',
      status: 'ACTIVE',
      departmentId: salesPointDept.id,
      onboardingStatus: 'APPROVED',
    },
  });

  const auditTrainee = await prisma.user.upsert({
    where: { email: 'trainee.audit@company.com' },
    update: {},
    create: {
      employeeCode: 'EMP-005',
      fullName: 'Karan Sharma',
      email: 'trainee.audit@company.com',
      passwordHash,
      role: 'TRAINEE',
      status: 'ONBOARDING',
      departmentId: callAuditDept.id,
      trainerId: auditTrainer.id,
      onboardingStatus: 'PENDING',
    },
  });

  const salesTrainee = await prisma.user.upsert({
    where: { email: 'trainee.sales@company.com' },
    update: {},
    create: {
      employeeCode: 'EMP-006',
      fullName: 'Ananya Iyer',
      email: 'trainee.sales@company.com',
      passwordHash,
      role: 'TRAINEE',
      status: 'ONBOARDING',
      departmentId: salesPointDept.id,
      trainerId: salesTrainer.id,
      onboardingStatus: 'PENDING',
    },
  });

  // Requested quick-access accounts
  const aeSuperAdmin = await prisma.user.upsert({
    where: { email: 'superadmin.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-001',
      fullName: 'AE Super Admin',
      email: 'superadmin.ae@gmail.com',
      passwordHash: await bcrypt.hash('superadmin@123', 10),
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      onboardingStatus: 'APPROVED',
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
      status: 'ACTIVE',
      departmentId: callAuditDept.id,
      onboardingStatus: 'APPROVED',
    },
  });

  await prisma.user.upsert({
    where: { email: 'employee.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-003',
      fullName: 'AE Employee',
      email: 'employee.ae@gmail.com',
      passwordHash: await bcrypt.hash('employee@123', 10),
      role: 'TRAINEE',
      status: 'ONBOARDING',
      departmentId: callAuditDept.id,
      trainerId: aeManager.id,
      onboardingStatus: 'PENDING',
    },
  });

  // 3. Training Modules
  const existingModules = await prisma.trainingModule.count();
  if (existingModules === 0) {
    await prisma.trainingModule.createMany({
      data: [
        {
          title: 'Workplace Compliance & Data Security',
          description: 'Mandatory PCI-DSS, PII handling, and customer privacy standards.',
          content:
            '1. Never record or store full card numbers or CVV.\n2. Always verify two customer identifiers before sharing account details.\n3. Report suspected data incidents within 15 minutes to Compliance.',
          durationMinutes: 25,
          orderIndex: 1,
          isRequired: true,
          departmentId: null,
          createdById: hrUser.id,
        },
        {
          title: 'Call Audit Rubric & QA Scoring Framework',
          description: 'Learn how to score greeting, disclosure, active listening, and fatal compliance errors.',
          content:
            'Every call is evaluated across 5 pillars:\n- Opening & Recording Disclosure (15%)\n- Customer Verification (20%)\n- Issue Diagnosis & Empathy (25%)\n- Policy Accuracy (25%)\n- Closing & Next Steps (15%)\nMissing a mandatory recording disclosure is a Zero-Tolerance Fatal Error.',
          durationMinutes: 35,
          orderIndex: 2,
          isRequired: true,
          departmentId: callAuditDept.id,
          createdById: auditTrainer.id,
        },
        {
          title: 'SalesPoint Consultative Pitch & SPIN Framework',
          description: 'Structuring discovery questions, value framing, and closing techniques.',
          content:
            'SalesPoint reps follow the SPIN methodology:\n- Situation: Understand current workflow\n- Problem: Identify friction and cost\n- Implication: Quantify impact of inaction\n- Need-Payoff: Present SalesPoint ROI clearly before quoting price.',
          durationMinutes: 40,
          orderIndex: 2,
          isRequired: true,
          departmentId: salesPointDept.id,
          createdById: salesTrainer.id,
        },
        {
          title: 'De-escalation & Objection Handling',
          description: 'Proven frameworks for handling pricing pushback and frustrated callers.',
          content:
            'Use LAER: Listen, Acknowledge, Explore, Respond. Never interrupt an upset customer; validate their concern before pivoting to resolution.',
          durationMinutes: 30,
          orderIndex: 3,
          isRequired: true,
          departmentId: null,
          createdById: superAdmin.id,
        },
      ],
    });
  }

  // 4. Call Audit Scenarios
  const existingCallAudits = await prisma.callAuditScenario.count();
  if (existingCallAudits === 0) {
    await prisma.callAuditScenario.create({
      data: {
        title: 'Inbound Billing Dispute — Missing Disclosure Check',
        description: 'Audit this recorded billing support call for greeting, verification, and compliance.',
        callType: 'Inbound Support',
        durationSeconds: 195,
        departmentId: callAuditDept.id,
        createdById: auditTrainer.id,
        transcript: [
          { speaker: 'Agent', timestamp: '00:02', text: 'Thank you for calling Support, my name is Maya. How can I help you today?' },
          { speaker: 'Customer', timestamp: '00:08', text: 'Hi, I was charged twice for my monthly subscription!' },
          { speaker: 'Agent', timestamp: '00:14', text: 'I completely understand how frustrating that is. Let me check your account. Can you confirm your registered email and last 4 digits of your phone?' },
          { speaker: 'Customer', timestamp: '00:25', text: 'Sure, it is alex@example.com and 4491.' },
          { speaker: 'Agent', timestamp: '00:34', text: 'Thank you. I see the duplicate pending authorization. I have initiated a reversal which reflects in 3-5 business days.' },
          { speaker: 'Customer', timestamp: '00:48', text: 'Okay, thank you for fixing it quickly.' },
        ],
        checklistItems: [
          { id: 'c1', criterion: 'Agent stated name and brand greeting', weight: 20, expectedPass: true },
          { id: 'c2', criterion: 'Agent stated call recording disclosure', weight: 30, expectedPass: false },
          { id: 'c3', criterion: 'Agent verified two customer identifiers', weight: 25, expectedPass: true },
          { id: 'c4', criterion: 'Agent showed empathy and clear timeline', weight: 25, expectedPass: true },
        ],
      },
    });
  }

  // 5. Mock Sales Scenarios
  const existingMockSales = await prisma.mockSalesScenario.count();
  if (existingMockSales === 0) {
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
        idealPitch:
          'Acknowledge current setup, quantify hours lost to manual reconciliation across 3 stores, highlight automated SKU migration in under 24 hours with zero weekend downtime, and propose a 15-minute live store walkthrough.',
        departmentId: salesPointDept.id,
        createdById: salesTrainer.id,
      },
    });
  }

  // 6. Assessments (Separate PRACTICE vs FINAL)
  const existingAssessments = await prisma.assessment.count();
  if (existingAssessments === 0) {
    await prisma.assessment.create({
      data: {
        title: 'Call Audit Practice Drill',
        description: 'Practice quiz on QA scoring rules and compliance disclosures.',
        type: 'PRACTICE',
        departmentId: callAuditDept.id,
        durationMinutes: 15,
        passingScore: 70,
        maxAttempts: 10,
        createdById: auditTrainer.id,
        questions: {
          create: [
            {
              orderIndex: 1,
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
              prompt: 'How many customer identifiers must be verified before disclosing account billing details?',
              options: ['None', 'At least one', 'At least two', 'Four'],
              correctOptionIndex: 2,
              explanation: 'Policy requires two independent customer identifiers.',
              points: 25,
            },
            {
              orderIndex: 3,
              prompt: 'When an agent interrupts an upset caller, which QA pillar is penalized?',
              options: ['Active Listening & Empathy', 'System Navigation', 'Call Disposition', 'Hold Etiquette'],
              correctOptionIndex: 0,
              points: 25,
            },
            {
              orderIndex: 4,
              prompt: 'How quickly must a suspected PII exposure be escalated to Compliance?',
              options: ['End of shift', 'Within 15 minutes', 'Within 48 hours', 'Weekly review'],
              correctOptionIndex: 1,
              points: 25,
            },
          ],
        },
      },
    });

    await prisma.assessment.create({
      data: {
        title: 'Call Audit Final Certification Exam',
        description: 'Timed final certification assessment required for Call Audit onboarding approval.',
        type: 'FINAL',
        departmentId: callAuditDept.id,
        durationMinutes: 20,
        passingScore: 75,
        maxAttempts: 3,
        createdById: auditTrainer.id,
        questions: {
          create: [
            {
              orderIndex: 1,
              prompt: 'An agent provides an accurate refund timeline but forgets to verify the caller. What is the audit outcome?',
              options: ['Pass with minor deduction', 'Auto-Fail due to verification breach', 'Bonus points for speed', 'No impact'],
              correctOptionIndex: 1,
              points: 25,
            },
            {
              orderIndex: 2,
              prompt: 'Which data element must NEVER be spoken aloud or stored in call notes?',
              options: ['Ticket ID', 'Full 16-digit card number & CVV', 'First name', 'Call timestamp'],
              correctOptionIndex: 1,
              points: 25,
            },
            {
              orderIndex: 3,
              prompt: 'What is the weight of Policy Accuracy in the 5-pillar Call Audit rubric?',
              options: ['10%', '15%', '25%', '50%'],
              correctOptionIndex: 2,
              points: 25,
            },
            {
              orderIndex: 4,
              prompt: 'If a trainee fails the Final Certification Exam, what is the next workflow step?',
              options: ['Immediate production floor access', 'Trainer assigns Retraining', 'Delete account', 'Skip QA review'],
              correctOptionIndex: 1,
              points: 25,
            },
          ],
        },
      },
    });

    await prisma.assessment.create({
      data: {
        title: 'SalesPoint Practice Quiz',
        description: 'Practice assessment on SPIN discovery and objection handling.',
        type: 'PRACTICE',
        departmentId: salesPointDept.id,
        durationMinutes: 15,
        passingScore: 70,
        maxAttempts: 10,
        createdById: salesTrainer.id,
        questions: {
          create: [
            {
              orderIndex: 1,
              prompt: 'What does the "I" in the SPIN sales framework stand for?',
              options: ['Incentive', 'Implication', 'Integration', 'Invoice'],
              correctOptionIndex: 1,
              explanation: 'Implication questions help prospects quantify the cost of their current problem.',
              points: 25,
            },
            {
              orderIndex: 2,
              prompt: 'In the LAER objection framework, what is the first step?',
              options: ['Listen', 'Launch discount', 'Argue value', 'Escalate'],
              correctOptionIndex: 0,
              points: 25,
            },
            {
              orderIndex: 3,
              prompt: 'When should pricing be introduced in a consultative SalesPoint pitch?',
              options: ['First 10 seconds', 'After establishing value and ROI', 'Never', 'Only via email'],
              correctOptionIndex: 1,
              points: 25,
            },
            {
              orderIndex: 4,
              prompt: 'What is the best response to "Switching systems will disrupt our weekend sales"?',
              options: [
                'Tell them weekend sales do not matter',
                'Explain guided off-peak SKU migration with zero downtime',
                'End the call immediately',
                'Offer a free laptop',
              ],
              correctOptionIndex: 1,
              points: 25,
            },
          ],
        },
      },
    });

    await prisma.assessment.create({
      data: {
        title: 'SalesPoint Final Certification Exam',
        description: 'Timed final certification exam for SalesPoint pre-onboarding approval.',
        type: 'FINAL',
        departmentId: salesPointDept.id,
        durationMinutes: 20,
        passingScore: 75,
        maxAttempts: 3,
        createdById: salesTrainer.id,
        questions: {
          create: [
            {
              orderIndex: 1,
              prompt: 'Which question type uncovers the financial impact of manual inventory tracking?',
              options: ['Situation', 'Implication', 'Greeting', 'Closing'],
              correctOptionIndex: 1,
              points: 25,
            },
            {
              orderIndex: 2,
              prompt: 'After acknowledging a price objection, what should a SalesPoint rep do next?',
              options: ['Explore the root concern and tie back to ROI', 'Cut price by 50% immediately', 'Hang up', 'Blame finance'],
              correctOptionIndex: 0,
              points: 25,
            },
            {
              orderIndex: 3,
              prompt: 'What should every SalesPoint discovery call end with?',
              options: ['No follow-up', 'A concrete next step / scheduled demo CTA', 'An unverified quote', 'A compliance warning'],
              correctOptionIndex: 1,
              points: 25,
            },
            {
              orderIndex: 4,
              prompt: 'Who grants final onboarding approval after passing certification?',
              options: ['Trainee self-approves', 'HR / Super Admin', 'External customer', 'Automated bot only'],
              correctOptionIndex: 1,
              points: 25,
            },
          ],
        },
      },
    });
  }

  // 7. Notifications
  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: auditTrainee.id,
          title: 'Welcome to Call Audit Pre-Onboarding',
          message: 'Complete your training modules, practice call audits, and pass the Final Certification Exam.',
          type: 'INFO',
          link: '/modules',
        },
        {
          userId: salesTrainee.id,
          title: 'Welcome to SalesPoint Pre-Onboarding',
          message: 'Complete your SalesPoint modules, mock sales scenario, and Final Certification Exam.',
          type: 'INFO',
          link: '/modules',
        },
      ],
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
