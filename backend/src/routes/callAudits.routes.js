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
      category: z.string().default('Process Compliance'),
      weight: z.number().min(1).default(10),
      expectedPass: z.boolean(),
    })
  ),
  departmentId: z.string().min(1),
});

const submitAuditSchema = z.object({
  checklistResponses: z.record(z.boolean()),
  complianceViolations: z.array(z.string()).optional().default([]),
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
    const scenario = await prisma.callAuditScenario.findUnique({ where: { id: req.params.id } });
    if (!scenario) throw new AppError('Call audit scenario not found', 404);

    const items = scenario.checklistItems || [];
    let totalWeight = 0;
    let earnedWeight = 0;
    const missedCriteria = [];
    const categoryStats = {};

    for (const item of items) {
      const weight = Number(item.weight) || 10;
      const cat = item.category || 'Process Compliance';
      if (!categoryStats[cat]) categoryStats[cat] = { earned: 0, total: 0 };
      categoryStats[cat].total += weight;
      totalWeight += weight;

      const userAnswer = req.body.checklistResponses[item.id];
      const isCorrect = typeof userAnswer === 'boolean' && userAnswer === item.expectedPass;
      if (isCorrect) {
        earnedWeight += weight;
        categoryStats[cat].earned += weight;
      } else {
        missedCriteria.push({
          id: item.id,
          criterion: item.criterion,
          expected: item.expectedPass ? 'Pass' : 'Fail',
          submitted: userAnswer === undefined ? 'Unanswered' : userAnswer ? 'Pass' : 'Fail',
        });
      }
    }

    const autoScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 1000) / 10 : 0;
    const scoreBreakdown = Object.entries(categoryStats).map(([category, v]) => ({
      category,
      score: v.total > 0 ? Math.round((v.earned / v.total) * 100) : 0,
    }));

    const improvementSuggestions =
      missedCriteria.length > 0
        ? missedCriteria.map((m) => `Review "${m.criterion}" — expert audit marked this as ${m.expected}.`)
        : ['Excellent work! All audit criteria matched the expert evaluation.'];

    const submission = await prisma.callAuditSubmission.create({
      data: {
        scenarioId: scenario.id,
        traineeId: req.user.id,
        checklistResponses: req.body.checklistResponses,
        complianceViolations: req.body.complianceViolations,
        notes: req.body.notes || null,
        autoScore,
        scoreBreakdown,
        missedCriteria,
        improvementSuggestions,
      },
      include: { scenario: { select: { id: true, title: true, checklistItems: true } } },
    });

    if (req.user.role === 'TRAINEE' && ['NOT_STARTED', 'TRAINING_IN_PROGRESS'].includes(req.user.onboardingStatus)) {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: req.user.id },
          data: { onboardingStatus: 'PRACTICE_IN_PROGRESS' },
        }),
        prisma.statusHistory.create({
          data: {
            userId: req.user.id,
            changedById: req.user.id,
            fromStatus: req.user.onboardingStatus,
            toStatus: 'PRACTICE_IN_PROGRESS',
            reason: `Submitted call audit "${scenario.title}"`,
          },
        }),
      ]);
    }

    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        title: 'Call Audit Submitted',
        message: `${req.user.fullName} submitted "${scenario.title}" (Auto-score: ${autoScore}%).`,
        type: 'TRAINING',
        link: '/pitching-practice',
      });
    }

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
      link: '/pitching-practice',
    });

    res.json({ success: true, data: submission });
  })
);

module.exports = router;
