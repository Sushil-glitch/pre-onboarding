const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { upload } = require('../middleware/upload');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'];

const BA_JOURNEY_PLAN = [
  { day: 1, phase: 'Business Model & Funnel Immersion', moduleKey: 'brand_immersion', task: 'Study Talenty offerings, placement SLA, and target sectors.' },
  { day: 2, phase: 'Business Model & Funnel Immersion', moduleKey: 'brand_immersion', task: 'Study Digital Footprint packages (websites, SEO, social media).' },
  { day: 3, phase: 'Business Model & Funnel Immersion', moduleKey: 'brand_immersion', task: 'Study Renewvate AI 3D offerings & internal handoff workflows.' },
  { day: 4, phase: 'Competitive Analysis Lab', moduleKey: 'competitor_lab', task: 'Benchmark 3 competitors for Digital Footprint pricing & positioning.' },
  { day: 5, phase: 'Competitive Analysis Lab', moduleKey: 'competitor_lab', task: 'Benchmark 3 competitors for Talenty placement fee & SLA.' },
  { day: 6, phase: 'Competitive Analysis Lab', moduleKey: 'competitor_lab', task: 'Benchmark 3 competitors for Renewvate AI 3D web offerings.' },
  { day: 7, phase: 'Sector Reach & Diagnostics', moduleKey: 'sector_lab', task: 'Review dummy sector reach, POS, and COS conversion charts.' },
  { day: 8, phase: 'Sector Reach & Diagnostics', moduleKey: 'sector_lab', task: 'Diagnose weak sectors and suspected causes (script, price, lead quality).' },
  { day: 9, phase: 'Sector Reach & Diagnostics', moduleKey: 'sector_lab', task: 'Submit Sector Strategy Brief proposing 3 new Bengaluru sectors.' },
  { day: 10, phase: 'End-to-End Business Audit', moduleKey: 'audit_loopholes', task: 'Review anonymized BET mock call attempts & SOP adherence.' },
  { day: 11, phase: 'End-to-End Business Audit', moduleKey: 'audit_loopholes', task: 'Log at least 3 business/workflow/pricing loopholes with root causes.' },
  { day: 12, phase: 'End-to-End Business Audit', moduleKey: 'audit_loopholes', task: 'Complete 5 total loophole entries with proposed owner teams.' },
  { day: 13, phase: 'Growth & Marketing Strategy', moduleKey: 'strategy_builder', task: 'Draft 30/60/90-day Growth & Requirement Generation Plan.' },
  { day: 14, phase: 'Growth & Marketing Strategy', moduleKey: 'strategy_builder', task: 'Draft package/pricing tweak & BET pitch improvement notes.' },
  { day: 15, phase: 'Capstone Presentation & BRD', moduleKey: 'capstone_brd', task: 'Submit complete Mini BRD for Tech & Manager probation sign-off.' },
];

const GOLD_STANDARD_BA_EXAMPLE = {
  title: 'Gold Standard Mini BRD — Faster Lead-to-Proposal Handoff (Sample)',
  executiveSummary: 'Standardizing BET-to-DA handoff notes reduces proposal turnaround from 48h to 6h and targets a 15% lift in COS-to-Proposal conversion across Real Estate and IT accounts.',
  targetSectors: 'Real Estate (Whitefield / North Bengaluru), IT Services (HSR / Koramangala), CA Firms (Central Bengaluru).',
  pricingOffer: 'Offer a ₹9,999 starter SEO mini-audit credit applied toward the first quarterly Digital Footprint retainer.',
  channelPlan: 'Pair morning cold outreach with same-day WhatsApp 1-pager and a Friday founder-led demo webinar.',
  expectedLift: '+12–18% POS → COS conversion within 60 days; 0 lost leads with blank optional fields.',
};

function scopeTraineeWhere(user, requestedTraineeId) {
  if (!STAFF_ROLES.includes(user.role)) return { traineeId: user.id };
  if (user.role === 'TRAINER_MANAGER') {
    return {
      trainee: {
        OR: [{ trainerId: user.id }, ...(user.departmentId ? [{ departmentId: user.departmentId }] : [])],
      },
      ...(requestedTraineeId ? { traineeId: String(requestedTraineeId) } : {}),
    };
  }
  return requestedTraineeId ? { traineeId: String(requestedTraineeId) } : {};
}

function buildStrategyAiFeedback(body) {
  const checks = [];
  let score = 55;
  if ((body.executiveSummary || '').length >= 60) {
    score += 12;
    checks.push('Clear executive summary explaining the strategic goal.');
  } else {
    checks.push('Expand your executive summary to explain the "why" and target outcome in 2–3 sentences.');
  }
  if ((body.targetSectors || '').length >= 10) {
    score += 10;
    checks.push('Target sectors are clearly specified.');
  } else {
    checks.push('Name 2–3 specific priority sectors so DA & BET can align outreach.');
  }
  if ((body.pricingOffer || '').length >= 15) {
    score += 8;
    checks.push('Commercial/pricing or offer tweak is articulated.');
  }
  if ((body.channelPlan || '').length >= 15) {
    score += 8;
    checks.push('Channel execution plan connects strategy to daily actions.');
  }
  if ((body.expectedLift || '').length >= 10) {
    score += 7;
    checks.push('Measurable expected lift / KPI target included.');
  }
  return {
    readinessScore: Math.min(100, score),
    summary: `Draft readiness evaluated at ${Math.min(100, score)}/100. Strong strategic thinking — refine measurable metrics before leadership sign-off.`,
    notes: checks,
  };
}

router.use(authenticate);

// Trainee-safe attachment upload
router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) throw new AppError('No file uploaded', 400);
  res.status(201).json({
    success: true,
    data: { filename: req.file.filename, originalName: req.file.originalname, url: `/uploads/${req.file.filename}` },
  });
});

// Overview endpoint: 15-day plan + progress + sandbox sector reach analytics
router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const targetTraineeId = STAFF_ROLES.includes(req.user.role) && req.query.traineeId ? String(req.query.traineeId) : req.user.id;
    const progress = await prisma.baProgress.findMany({ where: { traineeId: targetTraineeId }, orderBy: { dayNumber: 'asc' } });
    const progressMap = new Map(progress.map((p) => [p.dayNumber, p]));
    const journey = BA_JOURNEY_PLAN.map((j) => ({
      ...j,
      status: progressMap.get(j.day)?.status || (j.day <= 3 ? 'in_progress' : 'locked'),
      notes: progressMap.get(j.day)?.notes || '',
      completedAt: progressMap.get(j.day)?.completedAt || null,
    }));

    // Build sector reach analytics from isolated sandbox leads + workbook logs
    const sandboxLeads = await prisma.sandboxLead.findMany({ where: { isPractice: true }, include: { logs: { where: { isPractice: true } } } });
    const sectorMap = {};
    for (const lead of sandboxLeads) {
      if (!sectorMap[lead.sector]) {
        sectorMap[lead.sector] = { sector: lead.sector, leads: 0, connected: 0, pos: 0, cos: 0, followUp: 0 };
      }
      sectorMap[lead.sector].leads += 1;
      for (const l of lead.logs) {
        sectorMap[lead.sector].connected += 1;
        if (l.outcome === 'POSITIVE') sectorMap[lead.sector].pos += 1;
        if (l.outcome === 'REQUIREMENT_CAPTURED') sectorMap[lead.sector].cos += 1;
        if (l.outcome === 'CALLBACK') sectorMap[lead.sector].followUp += 1;
      }
    }
    const sectorStats = Object.values(sectorMap).map((s, idx) => ({
      ...s,
      // Provide deterministic baseline sandbox signal when logs are still sparse so interns can analyze trends
      baselineReachPct: 45 + ((idx * 9) % 42),
      baselinePosPct: 12 + ((idx * 7) % 24),
      baselineCosPct: 5 + ((idx * 5) % 14),
    }));

    res.json({ success: true, data: { journey, sectorStats } });
  })
);

// Update 15-day progression item
router.patch(
  '/progress/:dayNumber',
  validate(z.object({ status: z.enum(['locked', 'in_progress', 'submitted', 'reviewed']), notes: z.string().max(1000).optional() })),
  asyncHandler(async (req, res) => {
    const dayNumber = Number(req.params.dayNumber);
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 15) throw new AppError('dayNumber must be 1–15', 400);
    const meta = BA_JOURNEY_PLAN.find((j) => j.day === dayNumber);
    const row = await prisma.baProgress.upsert({
      where: { traineeId_dayNumber: { traineeId: req.user.id, dayNumber } },
      create: {
        traineeId: req.user.id,
        dayNumber,
        moduleKey: meta.moduleKey,
        status: req.body.status,
        notes: req.body.notes || '',
        completedAt: req.body.status === 'submitted' || req.body.status === 'reviewed' ? new Date() : null,
      },
      update: {
        status: req.body.status,
        ...(req.body.notes !== undefined ? { notes: req.body.notes } : {}),
        completedAt: req.body.status === 'submitted' || req.body.status === 'reviewed' ? new Date() : null,
      },
    });
    res.json({ success: true, data: row });
  })
);

// Module 2: Competitive Analysis Workbench
router.get(
  '/competitors',
  asyncHandler(async (req, res) => {
    const where = { isPractice: true, ...scopeTraineeWhere(req.user, req.query.traineeId) };
    if (req.query.brand) where.brand = String(req.query.brand);
    const items = await prisma.baCompetitorMatrix.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { trainee: { select: { id: true, fullName: true, employeeCode: true } } },
    });
    res.json({ success: true, data: items });
  })
);

router.post(
  '/competitors',
  validate(
    z.object({
      brand: z.enum(['talenty', 'digital_footprint', 'renovate_ai']),
      competitorName: z.string().min(2).max(160),
      servicesJson: z.array(z.string()).default([]),
      pricingNotes: z.string().max(1500).optional().default(''),
      estimatedMarginNotes: z.string().max(1000).optional().default(''),
      differentiationSummary: z.string().min(5).max(2000),
      attachmentUrls: z.array(z.string()).max(5).optional().default([]),
    })
  ),
  asyncHandler(async (req, res) => {
    const item = await prisma.baCompetitorMatrix.create({
      data: { ...req.body, traineeId: req.user.id, isPractice: true },
    });
    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        type: 'TRAINING',
        title: 'BA Competitor Benchmark Added',
        message: `${req.user.fullName} added "${req.body.competitorName}" (${req.body.brand}).`,
        link: '/ba-practice',
        sendEmail: true,
      });
    }
    res.status(201).json({ success: true, data: item });
  })
);

// Module 3: Sector Strategy Briefs
router.get(
  '/sector-briefs',
  asyncHandler(async (req, res) => {
    const items = await prisma.baSectorBrief.findMany({
      where: { isPractice: true, ...scopeTraineeWhere(req.user, req.query.traineeId) },
      orderBy: { createdAt: 'desc' },
      include: { trainee: { select: { id: true, fullName: true, employeeCode: true } } },
    });
    res.json({ success: true, data: items });
  })
);

router.post(
  '/sector-briefs',
  validate(
    z.object({
      topSectorsJson: z.array(z.string()).min(1),
      weakSectorsJson: z.array(z.string()).min(1),
      newSectorsProposed: z.array(z.string()).min(1),
      strategyNotes: z.string().min(10).max(3000),
    })
  ),
  asyncHandler(async (req, res) => {
    const brief = await prisma.baSectorBrief.create({
      data: { ...req.body, traineeId: req.user.id, isPractice: true },
    });
    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        type: 'TRAINING',
        title: 'BA Sector Strategy Brief Submitted',
        message: `${req.user.fullName} submitted a Sector Strategy Brief recommending ${req.body.newSectorsProposed.length} new sector(s).`,
        link: '/ba-practice',
        sendEmail: true,
      });
    }
    res.status(201).json({ success: true, data: brief });
  })
);

// Module 4: Business Audit & Loophole Finder
router.get(
  '/loopholes',
  asyncHandler(async (req, res) => {
    const items = await prisma.baAuditLoophole.findMany({
      where: { isPractice: true, ...scopeTraineeWhere(req.user, req.query.traineeId) },
      orderBy: { createdAt: 'desc' },
      include: { trainee: { select: { id: true, fullName: true, employeeCode: true } } },
    });
    res.json({ success: true, data: items });
  })
);

router.post(
  '/loopholes',
  validate(
    z.object({
      sourceType: z.enum(['call_audit', 'workflow', 'pricing']),
      area: z.string().min(2).max(160),
      gapDescription: z.string().min(5).max(2000),
      impactLevel: z.enum(['low', 'medium', 'high']).default('medium'),
      rootCause: z.string().max(1500).optional().default(''),
      proposedFix: z.string().min(5).max(2000),
      targetTeam: z.string().min(2).max(80),
    })
  ),
  asyncHandler(async (req, res) => {
    const loophole = await prisma.baAuditLoophole.create({
      data: { ...req.body, traineeId: req.user.id, isPractice: true },
    });
    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        type: 'TRAINING',
        title: 'BA Loophole Logged',
        message: `${req.user.fullName} logged a ${req.body.impactLevel.toUpperCase()} loophole in "${req.body.area}" (Owner: ${req.body.targetTeam}).`,
        link: '/ba-practice',
        sendEmail: true,
      });
    }
    res.status(201).json({ success: true, data: loophole });
  })
);

// Module 5: Growth Strategy, Marketing Plan & BRD Builder (with locked Gold Standard Example)
router.get(
  '/strategies',
  asyncHandler(async (req, res) => {
    const items = await prisma.baStrategySubmission.findMany({
      where: { isPractice: true, ...scopeTraineeWhere(req.user, req.query.traineeId) },
      orderBy: { submittedAt: 'desc' },
      include: {
        trainee: { select: { id: true, fullName: true, employeeCode: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });
    const goldStandardUnlocked = STAFF_ROLES.includes(req.user.role) || items.length > 0;
    res.json({
      success: true,
      data: {
        submissions: items,
        goldStandardUnlocked,
        goldStandardExample: goldStandardUnlocked ? GOLD_STANDARD_BA_EXAMPLE : null,
      },
    });
  })
);

router.post(
  '/strategies',
  validate(
    z.object({
      deliverableType: z.enum(['growth_plan', 'marketing_plan', 'brd']),
      title: z.string().min(3).max(200),
      executiveSummary: z.string().min(15).max(3000),
      targetSectors: z.string().max(1500).optional().default(''),
      pricingOffer: z.string().max(1500).optional().default(''),
      channelPlan: z.string().max(1500).optional().default(''),
      expectedLift: z.string().max(1000).optional().default(''),
      fileUrl: z.string().max(1000).nullable().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const aiFeedbackJson = buildStrategyAiFeedback(req.body);
    const sub = await prisma.baStrategySubmission.create({
      data: { ...req.body, traineeId: req.user.id, aiFeedbackJson, status: 'submitted', isPractice: true },
    });
    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        type: 'TRAINING',
        title: 'BA Strategy Deliverable Submitted',
        message: `${req.user.fullName} submitted "${req.body.title}" (${req.body.deliverableType.replace('_', ' ')}).`,
        link: '/ba-practice',
        sendEmail: true,
      });
    }
    res.status(201).json({ success: true, data: sub, goldStandardExample: GOLD_STANDARD_BA_EXAMPLE });
  })
);

router.patch(
  '/strategies/:id/review',
  authorize(...STAFF_ROLES),
  validate(z.object({ trainerScore: z.number().min(0).max(100), trainerFeedback: z.string().min(3).max(2000) })),
  asyncHandler(async (req, res) => {
    const existing = await prisma.baStrategySubmission.findUnique({
      where: { id: req.params.id },
      include: { trainee: { select: { id: true, trainerId: true, departmentId: true } } },
    });
    if (!existing) throw new AppError('Strategy submission not found', 404);
    if (
      req.user.role === 'TRAINER_MANAGER' &&
      existing.trainee?.trainerId !== req.user.id &&
      (!req.user.departmentId || existing.trainee?.departmentId !== req.user.departmentId)
    ) {
      throw new AppError('Insufficient permissions to review this trainee submission', 403);
    }
    const updated = await prisma.baStrategySubmission.update({
      where: { id: existing.id },
      data: {
        trainerScore: req.body.trainerScore,
        trainerFeedback: req.body.trainerFeedback,
        status: 'reviewed',
        reviewedById: req.user.id,
        reviewedAt: new Date(),
      },
    });
    await createNotification({
      userId: existing.traineeId,
      type: 'FEEDBACK',
      title: 'BA Strategy Submission Reviewed',
      message: `${req.user.fullName} reviewed "${existing.title}" (Score: ${req.body.trainerScore}/100).`,
      link: '/ba-practice',
      sendEmail: true,
    });
    res.json({ success: true, data: updated });
  })
);

module.exports = router;
