const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();
router.use(authenticate);

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    if (req.user.role === 'TRAINEE') {
      const [modules, progress, attempts, callAudits, mockSales, retraining, recentFeedback] = await Promise.all([
        prisma.trainingModule.count({
          where: {
            status: 'PUBLISHED',
            OR: [{ departmentId: null }, ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : [])],
          },
        }),
        prisma.moduleProgress.count({ where: { userId: req.user.id, completed: true } }),
        prisma.assessmentAttempt.findMany({
          where: { traineeId: req.user.id, status: { in: ['SUBMITTED', 'TIMED_OUT', 'EVALUATED'] } },
          include: { assessment: { select: { title: true, type: true } } },
          orderBy: { submittedAt: 'asc' },
        }),
        prisma.callAuditSubmission.count({ where: { traineeId: req.user.id } }),
        prisma.mockSalesSubmission.count({ where: { traineeId: req.user.id } }),
        prisma.retrainingAssignment.count({ where: { traineeId: req.user.id, status: { in: ['ASSIGNED', 'IN_PROGRESS'] } } }),
        prisma.trainerFeedback.findMany({
          where: { traineeId: req.user.id },
          include: { trainer: { select: { fullName: true } } },
          orderBy: { createdAt: 'desc' },
          take: 3,
        }),
      ]);

      const practiceAttempts = attempts.filter((a) => a.assessment.type === 'PRACTICE');
      const finalAttempts = attempts.filter((a) => a.assessment.type === 'FINAL');
      const avgPracticeScore =
        practiceAttempts.length > 0
          ? Math.round((practiceAttempts.reduce((s, a) => s + (a.score || 0), 0) / practiceAttempts.length) * 10) / 10
          : 0;
      const bestFinalScore = finalAttempts.length > 0 ? Math.max(...finalAttempts.map((a) => a.score || 0)) : null;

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
          recentFeedback,
        },
      });
    }

    const [trainees, departments, attempts, totalModules, totalAssessments, retrainingCount, pendingEvaluations, recentActivity] =
      await Promise.all([
        prisma.user.findMany({
          where: { role: 'TRAINEE' },
          select: { id: true, fullName: true, departmentId: true, onboardingStatus: true, trainingDeadline: true },
        }),
        prisma.department.findMany({ select: { id: true, name: true, code: true } }),
        prisma.assessmentAttempt.findMany({
          where: { status: { in: ['SUBMITTED', 'TIMED_OUT', 'EVALUATED'] } },
          include: {
            assessment: { select: { title: true, type: true } },
            trainee: { select: { id: true, fullName: true, departmentId: true } },
          },
          orderBy: { submittedAt: 'desc' },
        }),
        prisma.trainingModule.count({ where: { status: 'PUBLISHED' } }),
        prisma.assessment.count(),
        prisma.retrainingAssignment.count({ where: { status: { in: ['ASSIGNED', 'IN_PROGRESS'] } } }),
        prisma.assessmentAttempt.count({ where: { manualEvaluationPending: true } }),
        prisma.activityLog.findMany({
          include: { user: { select: { fullName: true, role: true } } },
          orderBy: { createdAt: 'desc' },
          take: 6,
        }),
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
    const passRate =
      finalAttempts.length > 0
        ? Math.round((finalAttempts.filter((a) => a.passed).length / finalAttempts.length) * 1000) / 10
        : 0;

    const approvedCount = trainees.filter((t) => t.onboardingStatus === 'ONBOARDING_APPROVED').length;
    const pendingApprovals = trainees.filter((t) =>
      ['UNDER_REVIEW', 'READY_FOR_ONBOARDING'].includes(t.onboardingStatus)
    ).length;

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
        approved: deptTrainees.filter((t) => t.onboardingStatus === 'ONBOARDING_APPROVED').length,
        avgScore: deptAvg,
        passRate: deptPass,
      };
    });

    let recruitment = null;
    if (req.user.role === 'HR' || req.user.role === 'SUPER_ADMIN') {
      try {
        const allCandidates = await prisma.recruitmentCandidate.findMany({
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            candidateName: true,
            contactNo: true,
            roleApplied: true,
            category: true,
            interviewMode: true,
            interviewDate: true,
            interviewTime: true,
            round: true,
            interviewStatus: true,
            selectionStatus: true,
            handoverStatus: true,
            checklistJson: true,
            createdAt: true,
          },
        });
        const countByStatus = (statuses) =>
          allCandidates.filter((c) => statuses.includes(c.interviewStatus)).length;

        recruitment = {
          summary: {
            total: allCandidates.length,
            scheduled: countByStatus([
              'Scheduled',
              'Confirmed',
              'In Progress – Round 1',
              'Sitting / Admin Round',
              'In Progress – Round 2',
            ]),
            pending: allCandidates.filter((c) => c.selectionStatus === 'Pending').length,
            selected: allCandidates.filter((c) => c.selectionStatus === 'Selected').length,
            rejected: allCandidates.filter((c) => c.selectionStatus === 'Rejected').length,
            hold: allCandidates.filter((c) => c.selectionStatus === 'Hold').length,
            handedOver: allCandidates.filter((c) =>
              ['Sent to Pavan (Offer)', 'Handed to Onboarding', 'Completed'].includes(c.handoverStatus)
            ).length,
          },
          pipelineBreakdown: [
            { stage: 'Sourced', count: countByStatus(['Sourced', 'Contacted']) },
            { stage: 'Scheduled', count: countByStatus(['Scheduled', 'Confirmed', 'Rescheduled', 'Delayed']) },
            { stage: 'Interviews', count: countByStatus(['In Progress – Round 1', 'Sitting / Admin Round', 'In Progress – Round 2']) },
            { stage: 'Feedback', count: countByStatus(['Interview Completed – Feedback Pending']) },
            { stage: 'Completed', count: countByStatus(['Completed']) },
          ],
          recentCandidates: allCandidates.slice(0, 6),
        };
      } catch {
        recruitment = {
          summary: { total: 0, scheduled: 0, pending: 0, selected: 0, rejected: 0, hold: 0, handedOver: 0 },
          pipelineBreakdown: [
            { stage: 'Sourced', count: 0 },
            { stage: 'Scheduled', count: 0 },
            { stage: 'Interviews', count: 0 },
            { stage: 'Feedback', count: 0 },
            { stage: 'Completed', count: 0 },
          ],
          recentCandidates: [],
        };
      }
    }

    res.json({
      success: true,
      data: {
        role: req.user.role,
        summary: {
          totalTrainees: trainees.length,
          approvedCount,
          pendingApprovals,
          pendingEvaluations,
          retrainingCount,
          avgFinalScore,
          avgPracticeScore,
          passRate,
          totalModules,
          totalAssessments,
        },
        departmentBreakdown,
        recentAttempts: attempts.slice(0, 8),
        recentActivity,
        recruitment,
      },
    });
  })
);

router.get(
  '/performance/csv',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  asyncHandler(async (req, res) => {
    const attempts = await prisma.assessmentAttempt.findMany({
      where: { status: { in: ['SUBMITTED', 'TIMED_OUT', 'EVALUATED'] } },
      include: {
        trainee: { select: { employeeCode: true, fullName: true, department: { select: { name: true } } } },
        assessment: { select: { title: true, type: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });

    const header = 'EmployeeCode,TraineeName,Department,Assessment,Type,Score,Passed,SubmittedAt\n';
    const rows = attempts
      .map((a) =>
        [
          a.trainee.employeeCode,
          `"${a.trainee.fullName}"`,
          `"${a.trainee.department?.name || 'Unassigned'}"`,
          `"${a.assessment.title}"`,
          a.assessment.type,
          a.score ?? 0,
          a.passed ? 'PASS' : 'FAIL',
          a.submittedAt ? a.submittedAt.toISOString() : '',
        ].join(',')
      )
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="performance-report.csv"');
    res.send(header + rows);
  })
);

module.exports = router;
