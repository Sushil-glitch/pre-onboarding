const bcrypt = require('bcryptjs');
const prisma = require('../src/config/prisma');

const DA_DATASETS = [
  {
    datasetName: 'Messy Client & Lead Export (Bengaluru)',
    category: 'client',
    difficultyLevel: 'beginner',
    plantedErrorsCount: 6,
    description:
      'Simulated raw lead export across IT, Real Estate, Construction, Cafes, Hotels, Clinics, and CA Firms. Includes planted duplicates, blank phone numbers, and inconsistent sector labels.',
    csvContent: [
      'company_name,phone,location,sector,source,status,remarks',
      'VertexCloud Solutions,+91 9845011201,Bengaluru,IT Companies,LinkedIn,POS,Interested in Talenty SLA',
      'VertexCloud Solutions,+91 9845011201,Bengaluru,it company,LinkedIn,POS,Duplicate row planted',
      'Sovereign Estates,,Whitefield Bengaluru,Real Estate,IndiaMART,COS,Missing phone planted',
      'Roast & Rhythm Cafe,+91 9845577102,Koramangala,Cafes,Instagram,POS,',
      'ApexStruct Builders,9880391234,Bengaluru,construction,Google Maps,Follow-Up,Ask for 3D demo slot',
      ',+91 9740471290,Ooty,Hotels,Referral,Negative,Missing company name planted',
      'Mehta & Iyer CA,+91 9845722410,MG Road Bengaluru,CA Firms,Referral,COS,Needs 2 accounts staff',
      'ClearSmile Dental,+91 9845655109,Jayanagar,Clinics,Google Maps,POS,Wants local SEO audit',
      'WanderPeak Holidays,+91 9845310945,Bengaluru,Tours & Travels,Instagram,Negative,Budget mismatch',
      'BrewCraft Lounge,+91 9886688213,Mumbai,cafe,Google Maps,POS,',
    ].join('\n'),
  },
  {
    datasetName: 'Employee & BET Activity Log (Weekly)',
    category: 'employee',
    difficultyLevel: 'beginner',
    plantedErrorsCount: 4,
    description:
      'Daily call counts, hours logged, submission compliance, and EOD reporting flags across BET callers. Spot missing EOD remarks and duplicate daily rows.',
    csvContent: [
      'date,employee_code,rep_name,brand,calls_made,pos_count,cos_count,hours_logged,eod_submitted,remarks',
      '2026-12-21,BET-101,Rohan Kulkarni,Talenty,42,8,2,8.0,YES,Good conversion',
      '2026-12-21,BET-102,Priya Nair,Digital Footprint,35,6,1,7.5,YES,WhatsApp decks sent',
      '2026-12-21,BET-102,Priya Nair,Digital Footprint,35,6,1,7.5,YES,Duplicate log planted',
      '2026-12-22,BET-103,Arjun Rao,Renovate AI,28,3,0,8.2,NO,Missing EOD report',
      '2026-12-22,BET-104,Sneha Menon,Talenty,50,11,4,8.0,YES,',
      '2026-12-23,BET-101,Rohan Kulkarni,Talenty,46,9,3,8.5,YES,Strong follow-up day',
      '2026-12-23,BET-105,Karthik S,Digital Footprint,19,2,0,4.0,NO,Half day unapproved flag',
    ].join('\n'),
  },
  {
    datasetName: 'Company Service Pipeline (3 Brands)',
    category: 'company',
    difficultyLevel: 'intermediate',
    plantedErrorsCount: 3,
    description:
      'Pipeline snapshot across Talenty, Digital Footprint, and Renovate AI showing qualified requirements, proposals sent, and closures.',
    csvContent: [
      'month,brand,sector,leads_assigned,connected,pos,cos,proposals_sent,closed_won,avg_ticket_inr',
      '2026-12,Talenty,IT Companies,120,74,22,9,7,3,45000',
      '2026-12,Talenty,CA Firms,80,55,18,8,6,2,32000',
      '2026-12,Digital Footprint,Cafes,95,48,14,4,4,1,18000',
      '2026-12,Digital Footprint,Hotels,70,40,12,5,3,1,28000',
      '2026-12,Renovate AI,Real Estate,60,31,10,6,5,2,95000',
      '2026-12,Renovate AI,Construction,50,24,7,3,2,0,85000',
      '2026-12,Renovate AI,Construction,50,24,7,3,2,0,85000',
    ].join('\n'),
  },
  {
    datasetName: 'Post-Pitch Outcome Reconciliation Drill',
    category: 'call_audit',
    difficultyLevel: 'intermediate',
    plantedErrorsCount: 5,
    description:
      'Practice segregating POS, COS, Negative, and Follow-Up entries and catching mismatched remark-to-status flags.',
    csvContent: [
      'call_id,rep_name,brand,sector,outcome,duration_sec,remark_present,rep_notes',
      'CALL-01,Rohan Kulkarni,Talenty,IT Companies,COS,245,YES,Needs 2 QA engineers within 15 days',
      'CALL-02,Priya Nair,Digital Footprint,Cafes,POS,130,NO,Planted error: POS with zero remarks',
      'CALL-03,Arjun Rao,Renovate AI,Real Estate,Negative,60,YES,Not interested right now',
      'CALL-04,Sneha Menon,Talenty,CA Firms,Follow-Up,110,YES,Callback scheduled Friday 11 AM',
      'CALL-05,Rohan Kulkarni,Talenty,IT Companies,POS,95,YES,Client said do not call again (MISMATCH)',
      'CALL-06,Karthik S,Digital Footprint,Hotels,COS,310,YES,Wants website + local SEO quotation',
    ].join('\n'),
  },
];

async function seedBaDaData({ creatorId = null, resetPasswords = false } = {}) {
  // 1. Departments
  const baDept = await prisma.department.upsert({
    where: { code: 'BUSINESS_ANALYST' },
    update: {},
    create: {
      name: 'Business Analyst (BA)',
      code: 'BUSINESS_ANALYST',
      description: 'Competitive analysis, sector strategy, funnel diagnostics, loophole audits, and BRDs.',
    },
  });

  const daDept = await prisma.department.upsert({
    where: { code: 'DATA_ANALYST' },
    update: {},
    create: {
      name: 'Data Analyst (DA / DAS)',
      code: 'DATA_ANALYST',
      description: 'Data cleaning, POS/COS analysis, BET call auditing, lead validation, and executive reporting.',
    },
  });

  // 2. BA Modules
  const baExisting = new Set(
    (await prisma.trainingModule.findMany({ where: { departmentId: baDept.id }, select: { title: true } })).map((m) => m.title)
  );
  const baModules = [
    { orderIndex: 1, title: 'BA 01 - Business Model & 3-Brand Immersion', durationMinutes: 30, description: 'Master Talenty, Digital Footprint, and Renovate AI offerings, SLAs, and margins.', content: 'Study each brand\'s target sector, pricing model, delivery SLA, and common client objections before drafting competitive or growth recommendations.' },
    { orderIndex: 2, title: 'BA 02 - Competitive Analysis & Margin Benchmarking', durationMinutes: 35, description: 'Benchmark 3–5 local competitors across pricing, positioning, and differentiation gaps.', content: 'Use the BA Practice Portal → Competitor Analysis Lab to map service rows, pricing notes, estimated margins, and clear "Where Akshara Can Win" takeaways.' },
    { orderIndex: 3, title: 'BA 03 - Funnel & Sector Reach Diagnostics', durationMinutes: 35, description: 'Trace Lead → Connected → POS → COS → Proposal → Closed drop-offs by sector.', content: 'Compare high-converting vs. underperforming sectors in the Sector Reach Analytics Lab and propose 3 new high-potential sectors for DA scraping.' },
    { orderIndex: 4, title: 'BA 04 - End-to-End Business Audit & Loophole Logs', durationMinutes: 30, description: 'Spot handoff gaps, pricing confusion, and missed follow-ups across DA, BET, and Ops.', content: 'Log concrete loopholes with area, observed gap, revenue/reach impact level, root cause, proposed fix, and owner team.' },
    { orderIndex: 5, title: 'BA 05 - Growth Strategy & Marketing Plan Builder', durationMinutes: 40, description: 'Convert findings into a crisp 30/60/90-day requirement generation plan.', content: 'Structure your deliverable with Executive Summary, Target Sectors, Pricing/Offer Tweaks, Channel Plan, and Expected Requirement Lift.' },
    { orderIndex: 6, title: 'BA 06 - Writing Decision-Ready Mini BRDs', durationMinutes: 35, description: 'Translate business loopholes into clear requirements for the Tech team.', content: 'Define problem statement, user roles, functional requirements, non-functional guardrails, and success metrics.' },
  ];
  for (const mod of baModules) {
    if (!baExisting.has(mod.title)) {
      await prisma.trainingModule.create({
        data: { ...mod, isRequired: true, status: 'PUBLISHED', departmentId: baDept.id, createdById: creatorId },
      });
    }
  }

  // 3. DA Modules
  const daExisting = new Set(
    (await prisma.trainingModule.findMany({ where: { departmentId: daDept.id }, select: { title: true } })).map((m) => m.title)
  );
  const daModules = [
    { orderIndex: 1, title: 'DA 01 - Company, Employee & Client Data Domains', durationMinutes: 25, description: 'Understand core Workbook schemas and strict sandbox vs. production isolation.', content: 'Review all 3 data domains: Company service pipelines, Employee/BET activity logs, and Client lead exports. Never edit live production records directly during practice.' },
    { orderIndex: 2, title: 'DA 02 - Data Cleaning, Deduplication & Blank Handling', durationMinutes: 35, description: 'Fix formatting errors, normalize sector labels, and preserve valid incomplete records.', content: 'Download messy CSV datasets inside the DA Practice Portal, spot planted duplicates/errors, document anomalies, and upload cleaned files.' },
    { orderIndex: 3, title: 'DA 03 - POS / COS / Negative / Follow-Up Analysis', durationMinutes: 35, description: 'Segregate post-pitch outcomes accurately and reconcile remarks vs. statuses.', content: 'Verify that every POS or COS row has supporting call remarks and calculate brand-wise conversion metrics.' },
    { orderIndex: 4, title: 'DA 04 - BET Call Auditing & QA Rubric Scoring', durationMinutes: 30, description: 'Score pitch clarity, greeting, SOP accuracy, and objection handling objectively.', content: 'Use the DA Practice Portal → BET Call Auditing Lab to log 1–5 rubric scores, remark accuracy flags, and polite coaching notes.' },
    { orderIndex: 5, title: 'DA 05 - Executive Operational & Review Reports', durationMinutes: 35, description: 'Turn raw metrics into clear "why did it change?" leadership recommendations.', content: 'Submit structured review reports inside the Report Builder to unlock the Gold Standard reference template.' },
    { orderIndex: 6, title: 'DA 06 - Lead Scraping Validation (Colab/VS Code Companion)', durationMinutes: 30, description: 'Validate scraped CSV exports before handing leads to the BET calling team.', content: 'Run every scraped CSV through the Lead Scraping Validator endpoint to check required columns, duplicate phones, and Bengaluru/sector tags.' },
  ];
  for (const mod of daModules) {
    if (!daExisting.has(mod.title)) {
      await prisma.trainingModule.create({
        data: { ...mod, isRequired: true, status: 'PUBLISHED', departmentId: daDept.id, createdById: creatorId },
      });
    }
  }

  // 4. DA Sandbox Datasets
  for (const ds of DA_DATASETS) {
    await prisma.daSandboxDataset.upsert({
      where: { datasetName: ds.datasetName },
      update: {},
      create: { ...ds, isPractice: true },
    });
  }

  // 5. Demo Test Accounts for BA and DA
  const pwHash = await bcrypt.hash('employee@123', 10);
  await prisma.user.upsert({
    where: { email: 'employee.ba.ae@gmail.com' },
    update: resetPasswords ? { passwordHash: pwHash, accountStatus: 'ACTIVE', role: 'TRAINEE', departmentId: baDept.id } : {},
    create: {
      employeeCode: 'AE-007',
      fullName: 'AE Business Analyst',
      email: 'employee.ba.ae@gmail.com',
      passwordHash: pwHash,
      role: 'TRAINEE',
      accountStatus: 'ACTIVE',
      departmentId: baDept.id,
      onboardingStatus: 'NOT_STARTED',
    },
  });

  await prisma.user.upsert({
    where: { email: 'employee.da.ae@gmail.com' },
    update: resetPasswords ? { passwordHash: pwHash, accountStatus: 'ACTIVE', role: 'TRAINEE', departmentId: daDept.id } : {},
    create: {
      employeeCode: 'AE-008',
      fullName: 'AE Data Analyst',
      email: 'employee.da.ae@gmail.com',
      passwordHash: pwHash,
      role: 'TRAINEE',
      accountStatus: 'ACTIVE',
      departmentId: daDept.id,
      onboardingStatus: 'NOT_STARTED',
    },
  });

  console.log(`Seeded BA & DA portals: ${baModules.length} BA modules, ${daModules.length} DA modules, ${DA_DATASETS.length} messy sandbox datasets, and BA/DA demo accounts.`);
}

if (require.main === module) {
  seedBaDaData({ resetPasswords: true })
    .catch((e) => {
      console.error('BA/DA seed error:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { seedBaDaData };
