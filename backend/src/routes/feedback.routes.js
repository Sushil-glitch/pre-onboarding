const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');

const router = express.Router();

const feedbackSchema = z.object({
  traineeId: z.string().min(1),
  attemptId: z.string().optional().nullable(),
  category: z.enum(['ASSESSMENT', 'CALL_AUDIT', 'MOCK_SALES', 'GENERAL']).default('GENERAL'),
  rating: z.number().int().min(1).max(5).default(4),
  comment: z.string().min(3).max(2000),
  strengths: z.string().max(1000).optional().nullable(),
  weaknesses: z.string().max(1000).optional().nullable(),
  actionRequired: z.boolean().default(false),
});

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'TRAINEE' ? { traineeId: req.user.id } : {};
    if (req.query.traineeId && req.user.role !== 'TRAINEE') where.traineeId = req.query.traineeId;

    const feedback = await prisma.trainerFeedback.findMany({
      where,
      include: {
        trainee: { select: { id: true, fullName: true, employeeCode: true } },
        trainer: { select: { id: true, fullName: true, role: true } },
        attempt: { select: { id: true, score: true, assessment: { select: { title: true, type: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: feedback });
  })
);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(feedbackSchema),
  asyncHandler(async (req, res) => {
    const feedback = await prisma.trainerFeedback.create({
      data: { ...req.body, trainerId: req.user.id },
      include: { trainee: { select: { id: true, fullName: true } }, trainer: { select: { id: true, fullName: true } } },
    });

    await createNotification({
      userId: req.body.traineeId,
      title: 'New Trainer Feedback',
      message: `${req.user.fullName} left feedback (${req.body.category}): "${req.body.comment.slice(0, 80)}"`,
      type: 'FEEDBACK',
      link: '/feedback-retraining',
    });

    res.status(201).json({ success: true, data: feedback });
  })
);

module.exports = router;
