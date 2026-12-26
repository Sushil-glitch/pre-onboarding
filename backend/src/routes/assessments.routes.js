const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');
const { logActivity } = require('../utils/audit');
const { queueTemplateEmail } = require('../services/emailQueueService');
const env = require('../config/env');

const router = express.Router();

const questionInputSchema = z.object({
  questionType: z.enum(['MCQ', 'MULTI_SELECT', 'TRUE_FALSE', 'SCENARIO', 'DESCRIPTIVE', 'AUDIO', 'PRACTICAL']).default('MCQ'),
  category: z.string().default('General'),
  prompt: z.string().min(5),
  options: z.array(z.string()).default([]),
  correctOptionIndex: z.number().int().min(0).optional().nullable(),
  correctIndices: z.array(z.number().int().min(0)).optional().nullable(),
  explanation: z.string().optional().nullable(),
  audioUrl: z.string().optional().nullable(),
  points: z.number().int().min(1).default(25),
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
  randomizeOrder: z.boolean().default(false),
  deadline: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
  questions: z.array(questionInputSchema).min(1),
});

const autosaveSchema = z.object({
  answers: z.record(z.any()).optional(),
  flaggedQuestions: z.array(z.string()).optional(),
});

const submitAttemptSchema = z.object({
  answers: z.record(z.any()),
  flaggedQuestions: z.array(z.string()).optional(),
});

const evaluateAttemptSchema = z.object({
  score: z.number().min(0).max(100),
  evaluationNotes: z.string().min(2).max(2000),
});

const assignAssessmentSchema = z.object({
  traineeId: z.string().min(1),
  dueDate: z.string().optional().nullable(),
  retakeAllowed: z.boolean().default(false),
});

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function stripAnswerKeys(questions) {
  return questions.map(({ correctOptionIndex, correctIndices, explanation, ...safe }) => safe);
}

router.use(authenticate);

// List assessments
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
        { assignments: { some: { traineeId: req.user.id } } },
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

// Attempt history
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
        feedback: { include: { trainer: { select: { id: true, fullName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: attempts });
  })
);

// Get single attempt (answer key NEVER visible before submission)
router.get(
  '/attempts/:attemptId',
  asyncHandler(async (req, res) => {
    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: req.params.attemptId },
      include: {
        assessment: { include: { questions: { orderBy: { orderIndex: 'asc' } } } },
        trainee: { select: { id: true, fullName: true, employeeCode: true } },
      },
    });

    if (!attempt) throw new AppError('Attempt not found', 404);
    if (req.user.role === 'TRAINEE' && attempt.traineeId !== req.user.id) {
      throw new AppError('Access denied', 403);
    }

    const isCompleted = ['SUBMITTED', 'TIMED_OUT', 'EVALUATED'].includes(attempt.status);
    const snapshot = Array.isArray(attempt.questionSnapshot) ? attempt.questionSnapshot : attempt.assessment.questions;
    const questions = req.user.role === 'TRAINEE' && !isCompleted ? stripAnswerKeys(snapshot) : snapshot;

    res.json({
      success: true,
      data: {
        ...attempt,
        assessment: { ...attempt.assessment, questions },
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
        questions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!assessment) throw new AppError('Assessment not found', 404);
    res.json({
      success: true,
      data: {
        ...assessment,
        questions: isStaff ? assessment.questions : stripAnswerKeys(assessment.questions),
      },
    });
  })
);

// Create assessment
router.post(
  '/',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(createAssessmentSchema),
  asyncHandler(async (req, res) => {
    const { questions, deadline, ...assessmentData } = req.body;
    const assessment = await prisma.assessment.create({
      data: {
        ...assessmentData,
        deadline: deadline ? new Date(deadline) : null,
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

// Assign assessment to a trainee
router.post(
  '/:id/assign',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(assignAssessmentSchema),
  asyncHandler(async (req, res) => {
    const assessment = await prisma.assessment.findUnique({ where: { id: req.params.id } });
    if (!assessment) throw new AppError('Assessment not found', 404);

    const assignment = await prisma.assessmentAssignment.upsert({
      where: { assessmentId_traineeId: { assessmentId: assessment.id, traineeId: req.body.traineeId } },
      create: {
        assessmentId: assessment.id,
        traineeId: req.body.traineeId,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        retakeAllowed: req.body.retakeAllowed,
      },
      update: {
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        retakeAllowed: req.body.retakeAllowed,
      },
    });

    const targetTrainee = await prisma.user.findUnique({
      where: { id: req.body.traineeId },
      select: { id: true, onboardingStatus: true },
    });
    if (targetTrainee && ['NOT_STARTED', 'TRAINING_IN_PROGRESS', 'PRACTICE_IN_PROGRESS'].includes(targetTrainee.onboardingStatus)) {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: targetTrainee.id },
          data: { onboardingStatus: 'ASSESSMENT_PENDING' },
        }),
        prisma.statusHistory.create({
          data: {
            userId: targetTrainee.id,
            changedById: req.user.id,
            fromStatus: targetTrainee.onboardingStatus,
            toStatus: 'ASSESSMENT_PENDING',
            reason: `Assigned assessment "${assessment.title}"`,
          },
        }),
      ]);
    }

    await createNotification({
      userId: req.body.traineeId,
      title: `New ${assessment.type === 'FINAL' ? 'Final' : 'Practice'} Assessment Assigned`,
      message: `You have been assigned "${assessment.title}".`,
      type: 'ASSESSMENT',
      link: `/assessments/${assessment.type.toLowerCase()}`,
    });

    res.status(201).json({ success: true, data: assignment });
  })
);

// Start timed attempt (snapshots questions so future edits never alter historical results)
router.post(
  '/:id/start',
  asyncHandler(async (req, res) => {
    const assessment = await prisma.assessment.findUnique({
      where: { id: req.params.id },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });

    if (!assessment) throw new AppError('Assessment not found', 404);
    if (!assessment.isActive) throw new AppError('Assessment is currently inactive', 400);
    if (assessment.deadline && new Date() > assessment.deadline) {
      throw new AppError('Assessment deadline has passed', 400);
    }

    const existingActive = await prisma.assessmentAttempt.findFirst({
      where: { assessmentId: assessment.id, traineeId: req.user.id, status: 'IN_PROGRESS' },
    });

    if (existingActive) {
      if (new Date() <= existingActive.expiresAt) {
        const snap = Array.isArray(existingActive.questionSnapshot) ? existingActive.questionSnapshot : assessment.questions;
        return res.json({
          success: true,
          data: {
            attempt: existingActive,
            assessment: { ...assessment, questions: stripAnswerKeys(snap) },
          },
        });
      }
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

    const orderedQuestions = assessment.randomizeOrder ? shuffleArray(assessment.questions) : assessment.questions;
    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + assessment.durationMinutes * 60 * 1000);

    const attempt = await prisma.assessmentAttempt.create({
      data: {
        assessmentId: assessment.id,
        traineeId: req.user.id,
        status: 'IN_PROGRESS',
        startedAt,
        expiresAt,
        questionSnapshot: orderedQuestions,
      },
    });

    res.status(201).json({
      success: true,
      data: {
        attempt,
        assessment: { ...assessment, questions: stripAnswerKeys(orderedQuestions) },
      },
    });
  })
);

// Autosave answers & flagged questions
router.patch(
  '/attempts/:attemptId/autosave',
  validate(autosaveSchema),
  asyncHandler(async (req, res) => {
    const attempt = await prisma.assessmentAttempt.findUnique({ where: { id: req.params.attemptId } });
    if (!attempt) throw new AppError('Attempt not found', 404);
    if (attempt.traineeId !== req.user.id) throw new AppError('Access denied', 403);
    if (attempt.status !== 'IN_PROGRESS') throw new AppError('Attempt already submitted', 400);

    const updated = await prisma.assessmentAttempt.update({
      where: { id: attempt.id },
      data: {
        ...(req.body.answers !== undefined ? { answers: req.body.answers } : {}),
        ...(req.body.flaggedQuestions !== undefined ? { flaggedQuestions: req.body.flaggedQuestions } : {}),
      },
      select: { id: true, answers: true, flaggedQuestions: true },
    });

    res.json({ success: true, data: updated });
  })
);

// Transactional submit & auto-score
router.post(
  '/attempts/:attemptId/submit',
  validate(submitAttemptSchema),
  asyncHandler(async (req, res) => {
    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: req.params.attemptId },
      include: { assessment: { include: { questions: { orderBy: { orderIndex: 'asc' } } } } },
    });

    if (!attempt) throw new AppError('Attempt not found', 404);
    if (attempt.traineeId !== req.user.id && req.user.role === 'TRAINEE') throw new AppError('Access denied', 403);
    if (attempt.status !== 'IN_PROGRESS') throw new AppError('Attempt has already been submitted', 400);

    const now = new Date();
    const graceMs = 15 * 1000;
    const isTimedOut = now.getTime() > attempt.expiresAt.getTime() + graceMs;

    const questions = Array.isArray(attempt.questionSnapshot) ? attempt.questionSnapshot : attempt.assessment.questions;
    const answers = req.body.answers || {};
    let totalPoints = 0;
    let earnedPoints = 0;
    let manualEvaluationPending = false;
    const categoryStats = {};

    for (const q of questions) {
      totalPoints += q.points;
      const cat = q.category || 'General';
      if (!categoryStats[cat]) categoryStats[cat] = { earned: 0, total: 0 };
      categoryStats[cat].total += q.points;

      if (['DESCRIPTIVE', 'PRACTICAL'].includes(q.questionType)) {
        manualEvaluationPending = true;
      } else if (q.questionType === 'MULTI_SELECT' && Array.isArray(q.correctIndices)) {
        const userArr = Array.isArray(answers[q.id]) ? [...answers[q.id]].sort() : [];
        const expectedArr = [...q.correctIndices].sort();
        if (JSON.stringify(userArr) === JSON.stringify(expectedArr)) {
          earnedPoints += q.points;
          categoryStats[cat].earned += q.points;
        }
      } else if (answers[q.id] === q.correctOptionIndex) {
        earnedPoints += q.points;
        categoryStats[cat].earned += q.points;
      }
    }

    const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 1000) / 10 : 0;
    const passed = !manualEvaluationPending && score >= attempt.assessment.passingScore;
    const timeSpentSeconds = Math.max(1, Math.round((now.getTime() - attempt.startedAt.getTime()) / 1000));
    const categoryBreakdown = Object.entries(categoryStats).map(([category, v]) => ({
      category,
      score: v.total > 0 ? Math.round((v.earned / v.total) * 100) : 0,
    }));

    const updated = await prisma.$transaction(async (tx) => {
      const resAttempt = await tx.assessmentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: isTimedOut ? 'TIMED_OUT' : 'SUBMITTED',
          submittedAt: now,
          answers,
          ...(req.body.flaggedQuestions ? { flaggedQuestions: req.body.flaggedQuestions } : {}),
          score,
          earnedPoints,
          totalPoints,
          accuracy: score,
          passed,
          categoryBreakdown,
          timeSpentSeconds,
          manualEvaluationPending,
        },
        include: { assessment: { include: { questions: { orderBy: { orderIndex: 'asc' } } } } },
      });

      if (attempt.assessment.type === 'FINAL' && req.user.role === 'TRAINEE') {
        const nextStatus = manualEvaluationPending ? 'UNDER_REVIEW' : passed ? 'UNDER_REVIEW' : 'RETRAINING_REQUIRED';
        await tx.user.update({
          where: { id: attempt.traineeId },
          data: { onboardingStatus: nextStatus },
        });
        await tx.statusHistory.create({
          data: {
            userId: attempt.traineeId,
            changedById: req.user.id,
            fromStatus: req.user.onboardingStatus,
            toStatus: nextStatus,
            reason: `Submitted final assessment "${attempt.assessment.title}" (${score}%)`,
          },
        });
      }

      return resAttempt;
    });

    await logActivity({
      userId: req.user.id,
      action: 'ASSESSMENT_SUBMITTED',
      entityType: 'AssessmentAttempt',
      entityId: updated.id,
      metadata: { score, passed, type: attempt.assessment.type },
    });

    await createNotification({
      userId: attempt.traineeId,
      title: `${attempt.assessment.type === 'FINAL' ? 'Final' : 'Practice'} Assessment ${manualEvaluationPending ? 'Submitted' : passed ? 'Passed' : 'Completed'}`,
      message: manualEvaluationPending
        ? `Your submission for "${attempt.assessment.title}" is pending trainer evaluation.`
        : `You scored ${score}% on "${attempt.assessment.title}".`,
      type: 'ASSESSMENT',
      link: `/assessments/${attempt.assessment.type.toLowerCase()}`,
    });

    if (req.user.trainerId && (attempt.assessment.type === 'FINAL' || manualEvaluationPending)) {
      await createNotification({
        userId: req.user.trainerId,
        title: manualEvaluationPending ? 'Assessment Pending Evaluation' : 'Final Assessment Submitted',
        message: `${req.user.fullName} submitted "${attempt.assessment.title}"${manualEvaluationPending ? ' (requires manual evaluation)' : ` (${score}%)`}.`,
        type: 'ASSESSMENT',
        link: '/attempts',
      });
    }

    // Automated result email (never sends both FAILED and ATTEMPTS_EXHAUSTED for same attempt)
    if (!manualEvaluationPending && req.user.email) {
      const attemptCount = await prisma.assessmentAttempt.count({
        where: { assessmentId: attempt.assessmentId, traineeId: attempt.traineeId },
      });
      const remainingAttempts = Math.max(0, attempt.assessment.maxAttempts - attemptCount);
      const weakTopics = categoryBreakdown.filter((c) => c.score < attempt.assessment.passingScore).map((c) => `${c.category} (${c.score}%)`);

      if (passed) {
        await queueTemplateEmail({
          eventId: `assessment-pass:${updated.id}`,
          templateKey: 'ASSESSMENT_PASSED',
          recipient: req.user.email,
          recipientName: req.user.fullName,
          department: req.user.department?.name || null,
          variables: {
            employeeName: req.user.fullName,
            department: req.user.department?.name || null,
            assessmentName: attempt.assessment.title,
            assessmentScore: score,
            passingScore: attempt.assessment.passingScore,
            attemptNumber: attemptCount,
            dashboardLink: `${env.app.frontendUrl}/dashboard`,
          },
        }).catch(() => {});
      } else if (remainingAttempts > 0) {
        await queueTemplateEmail({
          eventId: `assessment-fail:${updated.id}`,
          templateKey: 'ASSESSMENT_FAILED',
          recipient: req.user.email,
          recipientName: req.user.fullName,
          department: req.user.department?.name || null,
          variables: {
            employeeName: req.user.fullName,
            department: req.user.department?.name || null,
            assessmentName: attempt.assessment.title,
            assessmentScore: score,
            passingScore: attempt.assessment.passingScore,
            attemptNumber: attemptCount,
            remainingAttempts,
            improvementAreas: weakTopics,
            trainingLink: `${env.app.frontendUrl}/modules`,
          },
        }).catch(() => {});
      } else {
        await queueTemplateEmail({
          eventId: `assessment-exhausted:${updated.id}`,
          templateKey: 'ATTEMPTS_EXHAUSTED',
          recipient: req.user.email,
          recipientName: req.user.fullName,
          department: req.user.department?.name || null,
          variables: {
            employeeName: req.user.fullName,
            department: req.user.department?.name || null,
            assessmentName: attempt.assessment.title,
            assessmentScore: score,
            passingScore: attempt.assessment.passingScore,
            attemptNumber: attemptCount,
            dashboardLink: `${env.app.frontendUrl}/attempts`,
          },
        }).catch(() => {});

        const reviewers = await prisma.user.findMany({
          where: {
            accountStatus: 'ACTIVE',
            OR: [
              { role: 'HR' },
              ...(req.user.trainerId ? [{ id: req.user.trainerId }] : []),
            ],
          },
          select: { email: true },
        });
        await Promise.all(
          reviewers.map((r) =>
            queueTemplateEmail({
              eventId: `hr-review:${updated.id}:${r.email}`,
              templateKey: 'HR_REVIEW_REQUIRED',
              recipient: r.email,
              department: req.user.department?.name || null,
              variables: {
                employeeName: req.user.fullName,
                department: req.user.department?.name || null,
                specialization: req.user.specialization ? req.user.specialization.replace(/_/g, ' ') : null,
                assessmentName: attempt.assessment.title,
                assessmentScore: score,
                passingScore: attempt.assessment.passingScore,
                attemptNumber: attemptCount,
                dashboardLink: `${env.app.frontendUrl}/employees`,
              },
            }).catch(() => {})
          )
        );
      }
    }

    res.json({
      success: true,
      data: {
        ...updated,
        assessment: { ...updated.assessment, questions },
      },
    });
  })
);

// Manual trainer evaluation for descriptive / practical attempts
router.patch(
  '/attempts/:attemptId/evaluate',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(evaluateAttemptSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.assessmentAttempt.findUnique({
      where: { id: req.params.attemptId },
      include: { assessment: true, trainee: { select: { id: true, onboardingStatus: true } } },
    });
    if (!existing) throw new AppError('Attempt not found', 404);

    const passed = req.body.score >= existing.assessment.passingScore;
    const updated = await prisma.$transaction(async (tx) => {
      const attempt = await tx.assessmentAttempt.update({
        where: { id: existing.id },
        data: {
          score: req.body.score,
          accuracy: req.body.score,
          passed,
          status: 'EVALUATED',
          manualEvaluationPending: false,
          evaluatedById: req.user.id,
          evaluationNotes: req.body.evaluationNotes,
        },
      });

      if (existing.assessment.type === 'FINAL') {
        const nextStatus = passed ? 'UNDER_REVIEW' : 'RETRAINING_REQUIRED';
        await tx.user.update({
          where: { id: existing.traineeId },
          data: { onboardingStatus: nextStatus },
        });
        await tx.statusHistory.create({
          data: {
            userId: existing.traineeId,
            changedById: req.user.id,
            fromStatus: existing.trainee.onboardingStatus,
            toStatus: nextStatus,
            reason: `Trainer evaluated final assessment "${existing.assessment.title}" (${req.body.score}%)`,
          },
        });
      }

      return attempt;
    });

    await createNotification({
      userId: existing.traineeId,
      title: 'Assessment Evaluated',
      message: `Trainer evaluated "${existing.assessment.title}": ${req.body.score}% (${passed ? 'Passed' : 'Needs Retraining'}).`,
      type: 'FEEDBACK',
      link: '/attempts',
    });

    res.json({ success: true, data: updated });
  })
);

module.exports = router;
