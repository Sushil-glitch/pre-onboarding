const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function seedDepartmentModules({ creatorId = null } = {}) {
  // Ensure all 4 core departments exist
  const salesPointDept = await prisma.department.upsert({
    where: { code: 'SALESPOINT' },
    update: {},
    create: {
      name: 'SalesPoint (Callers)',
      code: 'SALESPOINT',
      description: 'Outbound & inbound consultative calling, BDE pitching, objection handling, and Workbook logging.',
    },
  });

  const callAuditDept = await prisma.department.upsert({
    where: { code: 'CALL_AUDIT' },
    update: {},
    create: {
      name: 'Call Audit (DA Auditors)',
      code: 'CALL_AUDIT',
      description: 'Call quality assurance, data accuracy (DA) audits, compliance checks, and coaching feedback.',
    },
  });

  const salesAcqDept = await prisma.department.upsert({
    where: { code: 'SALES_ACQUISITION' },
    update: {},
    create: {
      name: 'Sales Acquisitions',
      code: 'SALES_ACQUISITION',
      description: 'Lead qualification, consultative discovery, proposals, negotiation, closing, and client handover.',
    },
  });

  const moduleGroups = [
    {
      dept: salesPointDept,
      modules: [
        {
          orderIndex: 1,
          title: 'Caller 01 - Company Orientation & Akshara Brands',
          durationMinutes: 25,
          description: 'Overview of Akshara Enterprises and our three core brands: Talenty, Digital Footprint, and Renewvate AI.',
          content:
            'Welcome to SalesPoint (Callers) at Akshara Enterprises.\n\nBefore dialing any lead, you must understand our three brands clearly:\n1. Talenty (Recruitment Consultancy): Hiring, training, and deploying pre-screened IT, non-IT sales, telecalling, and accounts staff on a salary-percentage placement model.\n2. Digital Footprint (Digital Marketing): Websites, local SEO, Google Business visibility, and Instagram/Facebook growth for real estate, tours & travels, hotels, and cafes.\n3. Renewvate AI (Advanced 3D & AI): Interactive 3D models, floor-plan walkthroughs, and 3D-effect websites for real estate and construction firms.\n\nYour 15-day probation focuses on SOP clarity, natural pitching (never script-reading), accurate Workbook logging, and consistent follow-ups.',
        },
        {
          orderIndex: 2,
          title: 'Caller 02 - Cold Calling Fundamentals & 15-Second Hook',
          durationMinutes: 30,
          description: 'Opening energy, voice modulation, clear introduction, and earning permission to speak.',
          content:
            'The first 15 seconds decide whether a prospect stays on the call or hangs up.\n\nCore Rules:\n- Smile before speaking; warmth carries through the phone.\n- State your name, brand, and Akshara Enterprises concisely.\n- Lead with a relevant problem/outcome instead of listing features.\n- Ask one short permission-based or discovery question.\n- Never read your reference pitch word-for-word — speak naturally and adapt to the client reaction.',
        },
        {
          orderIndex: 3,
          title: 'Caller 03 - Brand Pitching SOP: Talenty (Recruitment & SLA)',
          durationMinutes: 35,
          description: 'Pricing logic, discovery checklist, replacement SLA, and qualification for Talenty calls.',
          content:
            'When pitching Talenty, always capture:\n1. Exact role(s) & experience level (IT, sales, telecallers, accounts).\n2. Headcount & salary bracket.\n3. Location, shift timings, and joining urgency.\n4. Explain the salary-percentage placement fee model and replacement SLA clearly.\n\nClose by confirming permission to share the Talenty proposal and sample candidate profiles over WhatsApp, plus a scheduled callback time.',
        },
        {
          orderIndex: 4,
          title: 'Caller 04 - Brand Pitching SOP: Digital Footprint',
          durationMinutes: 35,
          description: 'Pitching websites, local SEO, and social media growth to local SMBs.',
          content:
            'Digital Footprint serves real estate, tours & travels, hotels, and cafes.\n\nDiscovery Checklist:\n1. Do they already have a website and active Instagram/Facebook page?\n2. Where do most of their inquiries come from today (walk-ins, Google, referrals)?\n3. Target city/area and monthly lead goal.\n4. Comfort range for marketing budget.\n\nOffer a concise mini digital audit + package deck on WhatsApp instead of quoting blindly.',
        },
        {
          orderIndex: 5,
          title: 'Caller 05 - Brand Pitching SOP: Renewvate AI (3D & Interactive Web)',
          durationMinutes: 30,
          description: 'Positioning 3D project walkthroughs and interactive portfolios for builders & realtors.',
          content:
            'Renewvate AI is our extended tier for real estate and construction firms.\n\nDiscovery Checklist:\n1. Upcoming residential/commercial launch timeline.\n2. Availability of CAD drawings, floor plans, or site photos.\n3. Target buyer segment (budget/luxury/commercial).\n\nYour goal is to spark curiosity and book a 10-minute live 3D walkthrough demo link sent via WhatsApp.',
        },
        {
          orderIndex: 6,
          title: 'Caller 06 - Handling Objections, Busy & Not Interested Calls',
          durationMinutes: 35,
          description: 'Responding calmly to the 5 core call personas without sounding defensive or pushy.',
          content:
            'Practice all 5 AI client voice states inside Pitching Practice:\n1. Positive Warm Pick-Up: Keep energy up and steer gently into discovery.\n2. Active Requirement (COS): Capture complete specs, pricing comfort, and timeline.\n3. Neutral / Busy: Respect their time, deliver a 1-line hook, lock a callback or WhatsApp slot.\n4. Rude / Brush-Off: Stay composed, apologize briefly for interrupting, de-escalate, never argue.\n5. Explicit "Not Interested": Acknowledge gracefully, mention one concise differentiator, and ask permission to leave a brochure on WhatsApp for future reference.',
        },
        {
          orderIndex: 7,
          title: 'Caller 07 - Workbook Call-Logging & Handling Blank Lead Fields',
          durationMinutes: 25,
          description: 'Accurate disposition logging, notes hygiene, and preserving incomplete records.',
          content:
            'Every call must be logged accurately in the Workbook:\n- Choose the exact outcome: Positive, Requirement Captured, Not Interested, Callback, or Rude/No Answer.\n- Document specific client statements, requirements, and agreed follow-up slots.\n- Never skip or delete leads that have blank optional fields (missing phone, location, or source) — preserve the record intact and note the missing detail.\n- Attach call recording links/audio and WhatsApp follow-up screenshots whenever required.\n\nUse the Pitching Practice → Dummy Leads & Workbook Practice tab to rehearse safely inside the isolated sandbox.',
        },
        {
          orderIndex: 8,
          title: 'Caller 08 - WhatsApp Follow-Up Etiquette & Callback Discipline',
          durationMinutes: 20,
          description: 'Structured post-call messaging, timing, and turning warm callbacks into conversions.',
          content:
            'Follow-up discipline separates top callers from average callers:\n- Send the WhatsApp summary within 15 minutes of ending a positive or requirement call.\n- Keep the message short: who called, brand name, 1-line value summary, brochure/demo link, and confirmed callback time.\n- Always call back on the exact promised slot.\n- Save a screenshot proof when verifying follow-up practice in your Workbook log.',
        },
      ],
    },
    {
      dept: callAuditDept,
      modules: [
        {
          orderIndex: 1,
          title: 'Audit 01 - Call Quality Assurance & Auditing Fundamentals',
          durationMinutes: 25,
          description: 'Role of Call Auditors & DA Auditors in protecting service quality and compliance.',
          content:
            'Call Audit & Data Accuracy (DA) auditing ensures every customer interaction meets company quality, compliance, and documentation standards.\n\nKey Responsibilities:\n- Listen objectively without personal bias.\n- Evaluate against approved scoring rubrics.\n- Flag compliance breaches accurately.\n- Verify CRM / Workbook records match what actually happened on the call.',
        },
        {
          orderIndex: 2,
          title: 'Audit 02 - Identity Verification, Disclosure & Compliance',
          durationMinutes: 30,
          description: 'Mandatory greetings, recording disclosures, and data privacy checks.',
          content:
            'Zero-tolerance compliance checks include:\n- Clear greeting and brand identification.\n- Recording disclosure where mandated.\n- Verifying customer identity before discussing sensitive or account-specific information.\n- Never making misleading pricing, SLA, or guarantee promises.\n- Protecting personal phone numbers, emails, and confidential documents.',
        },
        {
          orderIndex: 3,
          title: 'Audit 03 - Scoring Rubrics, Error Identification & Severity',
          durationMinutes: 35,
          description: 'Distinguishing minor coaching gaps from critical compliance failures.',
          content:
            'Evaluate calls consistently across:\n- Opening & energy (15%)\n- Discovery & requirement accuracy (25%)\n- Brand/SOP/pricing accuracy (20%)\n- Tone & objection handling (20%)\n- Closing, next step & documentation (20%)\n\nDocument timestamps for every error or highlight so callers and managers can jump directly to the exact moment.',
        },
        {
          orderIndex: 4,
          title: 'Audit 04 - Data Accuracy (DA) Verification & Record Completeness',
          durationMinutes: 30,
          description: 'Cross-checking Workbook/CRM logs, dispositions, and blank-field preservation.',
          content:
            'DA Auditors verify that call outcomes match call recordings:\n- Disposition accuracy (e.g., do not mark "Callback" if the client explicitly refused).\n- Captured requirement completeness (role/budget/timeline/location).\n- Ensuring blank optional fields are preserved properly instead of fabricating fake values or deleting leads.\n- Verifying WhatsApp follow-up proof screenshots where required.',
        },
        {
          orderIndex: 5,
          title: 'Audit 05 - Constructive Audit Feedback & Coaching Notes',
          durationMinutes: 25,
          description: 'Writing clear, actionable, encouraging coaching feedback tied to timestamps.',
          content:
            'Good audit feedback always includes:\n1. What the caller did well (specific timestamp).\n2. Exact gap observed (neutral, factual language).\n3. How to handle it better next time (suggested phrase or SOP step).\n4. Recommended retraining module if the same gap repeats.',
        },
        {
          orderIndex: 6,
          title: 'Audit 06 - Escalations, Disputes & Calibration Standards',
          durationMinutes: 25,
          description: 'Handling score disputes and maintaining inter-auditor scoring alignment.',
          content:
            'When a caller or manager disputes an audit score:\n- Re-listen to the complete recording with the rubric open.\n- Validate both sides with exact timestamps.\n- Escalate edge cases to the Department Lead.\n- Participate in weekly calibration sessions to keep scoring variance within ±5 points across auditors.',
        },
      ],
    },
    {
      dept: salesAcqDept,
      modules: [
        {
          orderIndex: 1,
          title: 'Sales Acq 01 - Acquisition Pipeline & Lead Qualification',
          durationMinutes: 30,
          description: 'Moving leads from initial inquiry to qualified opportunities using BANT / COS.',
          content:
            'Sales Acquisitions focuses on converting qualified prospects into paying accounts across Talenty, Digital Footprint, and Renewvate AI.\n\nQualification Framework:\n- Need / Requirement clarity\n- Budget comfort & commercial fit\n- Decision-maker authority\n- Implementation timeline\n\nKeep pipeline stages clean and accurate so leadership forecasts stay trustworthy.',
        },
        {
          orderIndex: 2,
          title: 'Sales Acq 02 - Consultative Discovery & Requirement Gathering',
          durationMinutes: 35,
          description: 'Asking deep business questions to uncover pain points before pitching solutions.',
          content:
            'Never pitch a package before diagnosing the prospect\'s business bottleneck.\n\nAsk open-ended questions:\n- "What is currently slowing down your hiring / online leads / project sales?"\n- "What happens if this stays unsolved for the next 90 days?"\n- "Who else is involved in approving this partner?"\n\nSummarize back in the client\'s own words before presenting your recommendation.',
        },
        {
          orderIndex: 3,
          title: 'Sales Acq 03 - Proposals, Pricing Models & SLA Alignment',
          durationMinutes: 30,
          description: 'Structuring crisp proposals with transparent commercials, deliverables, and SLAs.',
          content:
            'Every proposal should clearly state:\n1. Client objective & captured requirement.\n2. Exact scope and deliverables (no ambiguous wording).\n3. Commercial terms, payment schedule, and placement/SLA rules.\n4. Implementation timeline and key milestones.\n\nWalk through the proposal live on a call or screen-share rather than simply emailing and hoping.',
        },
        {
          orderIndex: 4,
          title: 'Sales Acq 04 - Negotiation, Price Pushback & Closing',
          durationMinutes: 35,
          description: 'Defending value without unnecessary discounting and asking clearly for the close.',
          content:
            'When a client pushes back on pricing:\n- Pause and uncover whether the concern is cash flow, trust, or perceived ROI.\n- Adjust scope or payment milestones before lowering rates.\n- Highlight our SLA, replacement guarantee, or speed-to-delivery.\n- Close directly with clear next steps: agreement sign-off, invoice, and kickoff date.',
        },
        {
          orderIndex: 5,
          title: 'Sales Acq 05 - CRM Tracking, Follow-Up Cadence & Reporting',
          durationMinutes: 25,
          description: 'Maintaining daily deal hygiene, follow-up reminders, and conversion metrics.',
          content:
            'Pipeline discipline is non-negotiable:\n- Update every deal stage immediately after each client touchpoint.\n- Never leave an active opportunity without a dated next action.\n- Track conversion ratios: Lead → Qualified → Proposal Sent → Closed Won.\n- Report stalled deals early so managers can help unblock them.',
        },
        {
          orderIndex: 6,
          title: 'Sales Acq 06 - Client Handover & Expectations Management',
          durationMinutes: 25,
          description: 'Smooth transition from Sales Acquisition to Delivery / Operations after signing.',
          content:
            'A great close sets up a smooth delivery:\n- Share the signed scope, client contacts, SLA terms, and promised timelines with the delivery team.\n- Introduce the client to their account/delivery lead within 24 hours.\n- Flag any special promises or sensitive requirements in writing.\n- Follow up after kickoff to protect satisfaction and unlock referrals.',
        },
      ],
    },
  ];

  let createdCount = 0;
  for (const group of moduleGroups) {
    const existing = await prisma.trainingModule.findMany({
      where: { departmentId: group.dept.id },
      select: { title: true },
    });
    const existingSet = new Set(existing.map((m) => m.title));

    for (const mod of group.modules) {
      if (!existingSet.has(mod.title)) {
        await prisma.trainingModule.create({
          data: {
            ...mod,
            isRequired: true,
            status: 'PUBLISHED',
            departmentId: group.dept.id,
            createdById: creatorId,
          },
        });
        createdCount++;
      }
    }
  }

  console.log(`Seeded multi-department training modules (added ${createdCount} new modules across Callers, Call Audit / DA, and Sales Acquisitions).`);

  // Ensure BUSINESS_OPERATIONS department exists idempotently
  await prisma.department.upsert({
    where: { code: 'BUSINESS_OPERATIONS' },
    update: { name: 'Business Operations', isActive: true },
    create: {
      name: 'Business Operations',
      code: 'BUSINESS_OPERATIONS',
      description: 'Daily business operations, cross-department coordination, procurement, quotations, reporting, and SOP execution.',
      isActive: true,
    },
  });

  return { createdCount };
}

if (require.main === module) {
  seedDepartmentModules()
    .catch((e) => {
      console.error('Department modules seed error:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { seedDepartmentModules };
