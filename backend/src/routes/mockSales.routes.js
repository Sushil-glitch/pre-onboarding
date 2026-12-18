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
  customerPersona: z.string().min(5),
  objections: z.array(z.string().min(2)).min(1),
  evaluationCriteria: z.array(
    z.object({
      id: z.string(),
      criterion: z.string(),
      maxPoints: z.number().min(1).default(25),
    })
  ),
  idealPitch: z.string().min(10),
  departmentId: z.string().min(1),
});

const submitSalesSchema = z.object({
  pitchResponse: z.string().min(10),
  objectionResponses: z.record(z.string().min(2)),
});

const reviewSalesSchema = z.object({
  trainerScore: z.number().min(0).max(100),
  trainerFeedback: z.string().min(2).max(2000),
});

router.use(authenticate);

router.get(
  '/scenarios',
  asyncHandler(async (req, res) => {
    const scenarios = await prisma.mockSalesScenario.findMany({
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const sanitized = scenarios.map((s) => {
      if (req.user.role !== 'TRAINEE') return s;
      const { idealPitch, ...rest } = s;
      return rest;
    });

    res.json({ success: true, data: sanitized });
  })
);

router.post(
  '/scenarios',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(scenarioSchema),
  asyncHandler(async (req, res) => {
    const scenario = await prisma.mockSalesScenario.create({
      data: { ...req.body, createdById: req.user.id },
    });
    res.status(201).json({ success: true, data: scenario });
  })
);

router.post(
  '/scenarios/:id/submit',
  validate(submitSalesSchema),
  asyncHandler(async (req, res) => {
    const scenario = await prisma.mockSalesScenario.findUnique({
      where: { id: req.params.id },
    });
    if (!scenario) throw new AppError('Mock sales scenario not found', 404);

    const submission = await prisma.mockSalesSubmission.create({
      data: {
        scenarioId: scenario.id,
        traineeId: req.user.id,
        pitchResponse: req.body.pitchResponse,
        objectionResponses: req.body.objectionResponses,
        status: 'SUBMITTED',
      },
      include: {
        scenario: { select: { id: true, title: true, idealPitch: true } },
      },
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

    const submissions = await prisma.mockSalesSubmission.findMany({
      where,
      include: {
        scenario: {
          select: { id: true, title: true, customerPersona: true, objections: true, idealPitch: true },
        },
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
  validate(reviewSalesSchema),
  asyncHandler(async (req, res) => {
    const submission = await prisma.mockSalesSubmission.update({
      where: { id: req.params.id },
      data: {
        trainerScore: req.body.trainerScore,
        trainerFeedback: req.body.trainerFeedback,
        status: 'REVIEWED',
        reviewedById: req.user.id,
        reviewedAt: new Date(),
      },
      include: { scenario: { select: { title: true } } },
    });

    await createNotification({
      userId: submission.traineeId,
      title: 'Mock Sales Pitch Reviewed',
      message: `Your pitch for "${submission.scenario.title}" was reviewed (Score: ${req.body.trainerScore}%).`,
      type: 'FEEDBACK',
      link: '/mock-sales',
    });

    res.json({ success: true, data: submission });
  })
);

module.exports = router;
