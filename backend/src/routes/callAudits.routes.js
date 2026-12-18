const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');

const router = express.Router();

const scenarioSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().min(5),
  callType: z.string().min(2).max(80),
  audioUrl: z.string().optional().nullable(),
  durationSeconds: z.number().int().min(10).max(3600).default(180),
  transcript: z.array(
    z.object({
      speaker: z.string(),
      timestamp: z.string(),
      text: z.string(),
    })
  ),
  checklistItems: z.array(
    z.object({
      id: z.string(),
      criterion: z.string(),
      weight: z.number().min(1).default(10),
      expectedPass: z.boolean(),
    })
  ),
  departmentId: z.string().min(1),
});

const submitAuditSchema = z.object({
  checklistResponses: z.record(z.boolean()),
  notes: z.string().max(2000).optional().nullable(),
});

const reviewAuditSchema = z.object({
  trainerScore: z.number().min(0).max(100),
  trainerFeedback: z.string().min(2).max(2000),
});

router.use(authenticate);

router.get(
  '/scenarios',
  asyncHandler(async (req, res) => {
    const scenarios = await prisma.callAuditScenario.findMany({
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Hide expectedPass from trainees on scenario list so they don't copy answers before submitting
    const sanitized = scenarios.map((s) => {
      if (req.user.role !== 'TRAINEE') return s;
      return {
        ...s,
        checklistItems: (s.checklistItems || []).map(({ expectedPass, ...rest }) => rest),
      };
    });

    res.json({ success: true, data: sanitized });
  })
);

router.post(
  '/scenarios',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(scenarioSchema),
  asyncHandler(async (req, res) => {
    const scenario = await prisma.callAuditScenario.create({
      data: { ...req.body, createdById: req.user.id },
    });
    res.status(201).json({ success: true, data: scenario });
  })
);

router.post(
  '/scenarios/:id/submit',
  validate(submitAuditSchema),
  asyncHandler(async (req, res) => {
    const scenario = await prisma.callAuditScenario.findUnique({
      where: { id: req.params.id },
    });
    if (!scenario) throw new AppError('Call audit scenario not found', 404);

    const items = scenario.checklistItems || [];
    let totalWeight = 0;
    let earnedWeight = 0;
    for (const item of items) {
      const weight = Number(item.weight) || 10;
      totalWeight += weight;
      const userAnswer = req.body.checklistResponses[item.id];
      if (typeof userAnswer === 'boolean' && userAnswer === item.expectedPass) {
        earnedWeight += weight;
      }
    }
    const autoScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 1000) / 10 : 0;

    const submission = await prisma.callAuditSubmission.create({
      data: {
        scenarioId: scenario.id,
        traineeId: req.user.id,
        checklistResponses: req.body.checklistResponses,
        notes: req.body.notes || null,
        autoScore,
      },
      include: { scenario: { select: { id: true, title: true, checklistItems: true } } },
    });

    res.status(201).json({ success: true, data: submission });
  })
);

router.get(
  '/submissions',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'TRAINEE' ? { traineeId: req.user.id } : {};
    if (req.query.traineeId && req.user.role !== 'TRAINEE') {
      where.traineeId = req.query.traineeId;
    }

    const submissions = await prisma.callAuditSubmission.findMany({
      where,
      include: {
        scenario: { select: { id: true, title: true, callType: true, checklistItems: true } },
        trainee: { select: { id: true, fullName: true, employeeCode: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: submissions });
  })
);

router.patch(
  '/submissions/:id/review',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(reviewAuditSchema),
  asyncHandler(async (req, res) => {
    const submission = await prisma.callAuditSubmission.update({
      where: { id: req.params.id },
      data: {
        trainerScore: req.body.trainerScore,
        trainerFeedback: req.body.trainerFeedback,
        reviewedById: req.user.id,
        reviewedAt: new Date(),
      },
      include: { scenario: { select: { title: true } } },
    });

    await createNotification({
      userId: submission.traineeId,
      title: 'Call Audit Reviewed',
      message: `Your audit for "${submission.scenario.title}" was reviewed (Score: ${req.body.trainerScore}%).`,
      type: 'FEEDBACK',
      link: '/call-audits',
    });

    res.json({ success: true, data: submission });
  })
);

module.exports = router;
