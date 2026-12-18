const express = require('express');
const prisma = require('../config/prisma');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();
router.use(authenticate);

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    if (req.user.role === 'TRAINEE') {
      const [modules, progress, attempts, callAudits, mockSales, retraining] = await Promise.all([
        prisma.trainingModule.count({
          where: {
            OR: [
              { departmentId: null },
              ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
            ],
          },
        }),
        prisma.moduleProgress.count({ where: { userId: req.user.id, completed: true } }),
        prisma.assessmentAttempt.findMany({
          where: { traineeId: req.user.id, status: { in: ['SUBMITTED', 'TIMED_OUT'] } },
          include: { assessment: { select: { title: true, type: true } } },
          orderBy: { submittedAt: 'asc' },
        }),
        prisma.callAuditSubmission.count({ where: { traineeId: req.user.id } }),
        prisma.mockSalesSubmission.count({ where: { traineeId: req.user.id } }),
        prisma.retrainingAssignment.count({
          where: { traineeId: req.user.id, status: { in: ['ASSIGNED', 'IN_PROGRESS'] } },
        }),
      ]);

      const practiceAttempts = attempts.filter((a) => a.assessment.type === 'PRACTICE');
      const finalAttempts = attempts.filter((a) => a.assessment.type === 'FINAL');
      const avgPracticeScore =
        practiceAttempts.length > 0
          ? Math.round((practiceAttempts.reduce((s, a) => s + (a.score || 0), 0) / practiceAttempts.length) * 10) / 10
          : 0;
      const bestFinalScore =
        finalAttempts.length > 0 ? Math.max(...finalAttempts.map((a) => a.score || 0)) : null;

      return res.json({
        success: true,
        data: {
          role: 'TRAINEE',
          summary: {
            completedModules: progress,
            totalModules: modules,
            practiceAttempts: practiceAttempts.length,
            finalAttempts: finalAttempts.length,
            avgPracticeScore,
            bestFinalScore,
            callAuditsSubmitted: callAudits,
            mockSalesSubmitted: mockSales,
            pendingRetraining: retraining,
            onboardingStatus: req.user.onboardingStatus,
          },
          scoreTrend: attempts.map((a) => ({
            name: a.assessment.title.slice(0, 18),
            type: a.assessment.type,
            score: a.score || 0,
            date: a.submittedAt,
          })),
        },
      });
    }

    const [trainees, departments, attempts, totalModules, totalAssessments, retrainingCount] = await Promise.all([
      prisma.user.findMany({
        where: { role: 'TRAINEE' },
        select: { id: true, departmentId: true, onboardingStatus: true, status: true },
      }),
      prisma.department.findMany({ select: { id: true, name: true, code: true } }),
      prisma.assessmentAttempt.findMany({
        where: { status: { in: ['SUBMITTED', 'TIMED_OUT'] } },
        include: {
          assessment: { select: { title: true, type: true } },
          trainee: { select: { id: true, fullName: true, departmentId: true } },
        },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.trainingModule.count(),
      prisma.assessment.count(),
      prisma.retrainingAssignment.count({ where: { status: { in: ['ASSIGNED', 'IN_PROGRESS'] } } }),
    ]);

    const finalAttempts = attempts.filter((a) => a.assessment.type === 'FINAL');
    const practiceAttempts = attempts.filter((a) => a.assessment.type === 'PRACTICE');
    const avgFinalScore =
      finalAttempts.length > 0
        ? Math.round((finalAttempts.reduce((s, a) => s + (a.score || 0), 0) / finalAttempts.length) * 10) / 10
        : 0;
    const avgPracticeScore =
      practiceAttempts.length > 0
        ? Math.round((practiceAttempts.reduce((s, a) => s + (a.score || 0), 0) / practiceAttempts.length) * 10) / 10
        : 0;
    const passedFinals = finalAttempts.filter((a) => a.passed).length;
    const passRate = finalAttempts.length > 0 ? Math.round((passedFinals / finalAttempts.length) * 1000) / 10 : 0;

    const onboardingPipeline = {
      PENDING: trainees.filter((t) => t.onboardingStatus === 'PENDING').length,
      APPROVED: trainees.filter((t) => t.onboardingStatus === 'APPROVED').length,
      HOLD: trainees.filter((t) => t.onboardingStatus === 'HOLD').length,
      REJECTED: trainees.filter((t) => t.onboardingStatus === 'REJECTED').length,
    };

    const departmentBreakdown = departments.map((d) => {
      const deptTrainees = trainees.filter((t) => t.departmentId === d.id);
      const deptFinals = finalAttempts.filter((a) => a.trainee.departmentId === d.id);
      const deptAvg =
        deptFinals.length > 0
          ? Math.round((deptFinals.reduce((s, a) => s + (a.score || 0), 0) / deptFinals.length) * 10) / 10
          : 0;
      const deptPass =
        deptFinals.length > 0
          ? Math.round((deptFinals.filter((a) => a.passed).length / deptFinals.length) * 1000) / 10
          : 0;

      return {
        departmentId: d.id,
        department: d.name,
        trainees: deptTrainees.length,
        approved: deptTrainees.filter((t) => t.onboardingStatus === 'APPROVED').length,
        avgScore: deptAvg,
        passRate: deptPass,
      };
    });

    res.json({
      success: true,
      data: {
        role: req.user.role,
        summary: {
          totalTrainees: trainees.length,
          approvedCount: onboardingPipeline.APPROVED,
          pendingCount: onboardingPipeline.PENDING,
          retrainingCount,
          avgFinalScore,
          avgPracticeScore,
          passRate,
          totalModules,
          totalAssessments,
        },
        onboardingPipeline,
        departmentBreakdown,
        recentAttempts: attempts.slice(0, 8),
      },
    });
  })
);

module.exports = router;
