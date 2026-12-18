const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');

const router = express.Router();

const questionInputSchema = z.object({
  prompt: z.string().min(5),
  options: z.array(z.string().min(1)).min(2).max(6),
  correctOptionIndex: z.number().int().min(0),
  explanation: z.string().optional().nullable(),
  points: z.number().int().min(1).default(1),
  orderIndex: z.number().int().min(1).optional(),
});

const createAssessmentSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().min(5),
  type: z.enum(['PRACTICE', 'FINAL']),
  departmentId: z.string().optional().nullable(),
  durationMinutes: z.number().int().min(1).max(180).default(20),
  passingScore: z.number().min(1).max(100).default(70),
  maxAttempts: z.number().int().min(1).max(50).default(3),
  isActive: z.boolean().default(true),
  questions: z.array(questionInputSchema).min(1),
});

const submitAttemptSchema = z.object({
  answers: z.record(z.number().int().min(0)),
});

router.use(authenticate);

// List assessments (Practice & Final separated via ?type=PRACTICE|FINAL)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { type, departmentId } = req.query;
    const where = {};
    if (type && ['PRACTICE', 'FINAL'].includes(type)) where.type = type;

    if (req.user.role === 'TRAINEE') {
      where.isActive = true;
      where.OR = [
        { departmentId: null },
        ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
      ];
    } else if (departmentId) {
      where.departmentId = departmentId;
    }

    const assessments = await prisma.assessment.findMany({
      where,
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { questions: true, attempts: true } },
        attempts: {
          where: { traineeId: req.user.id },
          select: { id: true, status: true, score: true, passed: true, submittedAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: [{ type: 'asc' }, { createdAt: 'desc' }],
    });

    res.json({ success: true, data: assessments });
  })
);

// Attempt history (must come before /:id)
router.get(
  '/attempts/history',
  asyncHandler(async (req, res) => {
    const { traineeId, type, assessmentId } = req.query;
    const where = {};

    if (req.user.role === 'TRAINEE') {
      where.traineeId = req.user.id;
    } else if (traineeId) {
      where.traineeId = traineeId;
    }

    if (assessmentId) where.assessmentId = assessmentId;
    if (type && ['PRACTICE', 'FINAL'].includes(type)) {
      where.assessment = { type };
    }

    const attempts = await prisma.assessmentAttempt.findMany({
      where,
      include: {
        assessment: { select: { id: true, title: true, type: true, passingScore: true, durationMinutes: true } },
        trainee: { select: { id: true, fullName: true, employeeCode: true, department: { select: { name: true } } } },
        feedback: {
          include: { trainer: { select: { id: true, fullName: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: attempts });
  })
);

// Get single attempt details (answer key ONLY visible after submission!)
router.get(
  '/attempts/:attemptId',
  asyncHandler(async (req, res) => {
    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: req.params.attemptId },
      include: {
        assessment: {
          include: {
            questions: {
              orderBy: { orderIndex: 'asc' },
            },
          },
        },
        trainee: { select: { id: true, fullName: true, employeeCode: true } },
      },
    });

    if (!attempt) throw new AppError('Attempt not found', 404);
    if (req.user.role === 'TRAINEE' && attempt.traineeId !== req.user.id) {
      throw new AppError('Access denied', 403);
    }

    const isCompleted = attempt.status === 'SUBMITTED' || attempt.status === 'TIMED_OUT';

    // CRITICAL: Never expose correctOptionIndex or explanation before submission for trainees
    const questions = attempt.assessment.questions.map((q) => {
      if (req.user.role === 'TRAINEE' && !isCompleted) {
        const { correctOptionIndex, explanation, ...safeQuestion } = q;
        return safeQuestion;
      }
      return q;
    });

    res.json({
      success: true,
      data: {
        ...attempt,
        assessment: {
          ...attempt.assessment,
          questions,
        },
      },
    });
  })
);

// Get assessment details (NEVER expose answer keys to trainees)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const isStaff = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(req.user.role);
    const assessment = await prisma.assessment.findUnique({
      where: { id: req.params.id },
      include: {
        department: { select: { id: true, name: true, code: true } },
        questions: {
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            prompt: true,
            options: true,
            points: true,
            orderIndex: true,
            ...(isStaff ? { correctOptionIndex: true, explanation: true } : {}),
          },
        },
      },
    });

    if (!assessment) throw new AppError('Assessment not found', 404);
    res.json({ success: true, data: assessment });
  })
);

// Create assessment + questions
router.post(
  '/',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(createAssessmentSchema),
  asyncHandler(async (req, res) => {
    const { questions, ...assessmentData } = req.body;

    // Validate correctOptionIndex bounds
    for (const q of questions) {
      if (q.correctOptionIndex >= q.options.length) {
        throw new AppError('correctOptionIndex must be within options length', 400);
      }
    }

    const assessment = await prisma.assessment.create({
      data: {
        ...assessmentData,
        createdById: req.user.id,
        questions: {
          create: questions.map((q, idx) => ({
            ...q,
            orderIndex: q.orderIndex ?? idx + 1,
          })),
        },
      },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });

    res.status(201).json({ success: true, data: assessment });
  })
);

router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'HR'),
  asyncHandler(async (req, res) => {
    await prisma.assessment.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Assessment deleted' });
  })
);

// Start a timed assessment attempt (returns questions WITHOUT answer keys)
router.post(
  '/:id/start',
  asyncHandler(async (req, res) => {
    const assessment = await prisma.assessment.findUnique({
      where: { id: req.params.id },
      include: {
        questions: {
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            prompt: true,
            options: true,
            points: true,
            orderIndex: true,
          },
        },
      },
    });

    if (!assessment) throw new AppError('Assessment not found', 404);
    if (!assessment.isActive) throw new AppError('Assessment is currently inactive', 400);

    // Check for existing active IN_PROGRESS attempt
    const existingActive = await prisma.assessmentAttempt.findFirst({
      where: {
        assessmentId: assessment.id,
        traineeId: req.user.id,
        status: 'IN_PROGRESS',
      },
    });

    if (existingActive) {
      if (new Date() <= existingActive.expiresAt) {
        return res.json({
          success: true,
          data: { attempt: existingActive, assessment },
        });
      }
      // Mark expired attempt as TIMED_OUT
      await prisma.assessmentAttempt.update({
        where: { id: existingActive.id },
        data: { status: 'TIMED_OUT', submittedAt: existingActive.expiresAt, score: 0, passed: false },
      });
    }

    const attemptCount = await prisma.assessmentAttempt.count({
      where: { assessmentId: assessment.id, traineeId: req.user.id },
    });

    if (attemptCount >= assessment.maxAttempts) {
      throw new AppError(`Maximum attempts (${assessment.maxAttempts}) reached for this assessment`, 400);
    }

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + assessment.durationMinutes * 60 * 1000);

    const attempt = await prisma.assessmentAttempt.create({
      data: {
        assessmentId: assessment.id,
        traineeId: req.user.id,
        status: 'IN_PROGRESS',
        startedAt,
        expiresAt,
      },
    });

    res.status(201).json({
      success: true,
      data: { attempt, assessment },
    });
  })
);

// Submit attempt & auto-score
router.post(
  '/attempts/:attemptId/submit',
  validate(submitAttemptSchema),
  asyncHandler(async (req, res) => {
    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: req.params.attemptId },
      include: {
        assessment: {
          include: { questions: { orderBy: { orderIndex: 'asc' } } },
        },
      },
    });

    if (!attempt) throw new AppError('Attempt not found', 404);
    if (attempt.traineeId !== req.user.id && req.user.role === 'TRAINEE') {
      throw new AppError('Access denied', 403);
    }
    if (attempt.status !== 'IN_PROGRESS') {
      throw new AppError('Attempt has already been submitted', 400);
    }

    const now = new Date();
    const graceMs = 15 * 1000;
    const isTimedOut = now.getTime() > attempt.expiresAt.getTime() + graceMs;

    let totalPoints = 0;
    let earnedPoints = 0;
    const answers = req.body.answers || {};

    for (const q of attempt.assessment.questions) {
      totalPoints += q.points;
      if (answers[q.id] === q.correctOptionIndex) {
        earnedPoints += q.points;
      }
    }

    const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 1000) / 10 : 0;
    const passed = score >= attempt.assessment.passingScore;
    const timeSpentSeconds = Math.max(1, Math.round((now.getTime() - attempt.startedAt.getTime()) / 1000));

    const updated = await prisma.assessmentAttempt.update({
      where: { id: attempt.id },
      data: {
        status: isTimedOut ? 'TIMED_OUT' : 'SUBMITTED',
        submittedAt: now,
        answers,
        score,
        earnedPoints,
        totalPoints,
        passed,
        timeSpentSeconds,
      },
      include: {
        assessment: {
          include: { questions: { orderBy: { orderIndex: 'asc' } } },
        },
      },
    });

    await createNotification({
      userId: attempt.traineeId,
      title: `${attempt.assessment.type === 'FINAL' ? 'Final' : 'Practice'} Assessment ${passed ? 'Passed' : 'Completed'}`,
      message: `You scored ${score}% on "${attempt.assessment.title}" (${passed ? 'Passed' : 'Below passing threshold'}).`,
      type: 'ASSESSMENT',
      link: `/assessments/${attempt.assessmentId}`,
    });

    res.json({ success: true, data: updated });
  })
);

module.exports = router;
