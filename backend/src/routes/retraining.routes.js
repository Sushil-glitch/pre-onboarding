const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');
const { queueTemplateEmail } = require('../services/emailQueueService');
const env = require('../config/env');

const router = express.Router();

const createRetrainingSchema = z.object({
  traineeId: z.string().min(1),
  moduleId: z.string().optional().nullable(),
  reason: z.string().min(5).max(1000),
  targetScore: z.number().min(50).max(100).optional().nullable(),
  dueDate: z.string().optional().nullable(),
});

const updateStatusSchema = z.object({
  status: z.enum(['ASSIGNED', 'IN_PROGRESS', 'COMPLETED']),
});

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'TRAINEE' ? { traineeId: req.user.id } : {};
    if (req.query.traineeId && req.user.role !== 'TRAINEE') where.traineeId = req.query.traineeId;

    const items = await prisma.retrainingAssignment.findMany({
      where,
      include: {
        trainee: { select: { id: true, fullName: true, employeeCode: true, department: { select: { name: true } } } },
        assignedBy: { select: { id: true, fullName: true } },
        module: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: items });
  })
);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(createRetrainingSchema),
  asyncHandler(async (req, res) => {
    const trainee = await prisma.user.findUnique({ where: { id: req.body.traineeId }, select: { onboardingStatus: true } });
    if (!trainee) throw new AppError('Trainee not found', 404);

    const item = await prisma.$transaction(async (tx) => {
      const created = await tx.retrainingAssignment.create({
        data: {
          traineeId: req.body.traineeId,
          assignedById: req.user.id,
          moduleId: req.body.moduleId || null,
          reason: req.body.reason,
          targetScore: req.body.targetScore ?? null,
          dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        },
        include: { trainee: { select: { id: true, fullName: true } }, module: { select: { id: true, title: true } } },
      });

      await tx.user.update({
        where: { id: req.body.traineeId },
        data: { onboardingStatus: 'RETRAINING_REQUIRED' },
      });

      await tx.statusHistory.create({
        data: {
          userId: req.body.traineeId,
          changedById: req.user.id,
          fromStatus: trainee.onboardingStatus,
          toStatus: 'RETRAINING_REQUIRED',
          reason: `Retraining assigned: ${req.body.reason}`,
        },
      });

      return created;
    });

    await createNotification({
      userId: req.body.traineeId,
      title: 'Retraining Assigned',
      message: `Retraining has been assigned: ${req.body.reason}`,
      type: 'RETRAINING',
      link: '/feedback-retraining',
    });

    const emp = await prisma.user.findUnique({ where: { id: req.body.traineeId }, include: { department: true } });
    if (emp?.email) {
      await queueTemplateEmail({
        eventId: `retraining:${item.id}`,
        templateKey: 'ADDITIONAL_TRAINING',
        recipient: emp.email,
        recipientName: emp.fullName,
        department: emp.department?.name || null,
        variables: {
          employeeName: emp.fullName,
          department: emp.department?.name || null,
          trainingName: item.module?.title || 'Assigned Refresher Training',
          improvementAreas: req.body.reason,
          reviewerName: req.user.fullName,
          onboardingDeadline: req.body.dueDate || null,
          trainingLink: `${env.app.frontendUrl}/modules`,
        },
      }).catch(() => {});
    }

    res.status(201).json({ success: true, data: item });
  })
);

router.patch(
  '/:id/status',
  validate(updateStatusSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.retrainingAssignment.findUnique({
      where: { id: req.params.id },
      include: { trainee: { select: { fullName: true, onboardingStatus: true } } },
    });
    if (!existing) throw new AppError('Retraining assignment not found', 404);
    if (req.user.role === 'TRAINEE' && existing.traineeId !== req.user.id) throw new AppError('Access denied', 403);

    const updated = await prisma.$transaction(async (tx) => {
      const resItem = await tx.retrainingAssignment.update({
        where: { id: req.params.id },
        data: { status: req.body.status, completedAt: req.body.status === 'COMPLETED' ? new Date() : null },
      });

      if (req.body.status === 'COMPLETED') {
        await tx.user.update({
          where: { id: existing.traineeId },
          data: { onboardingStatus: 'ASSESSMENT_PENDING' },
        });
        await tx.statusHistory.create({
          data: {
            userId: existing.traineeId,
            changedById: req.user.id,
            fromStatus: existing.trainee.onboardingStatus,
            toStatus: 'ASSESSMENT_PENDING',
            reason: 'Completed assigned retraining',
          },
        });
      }

      return resItem;
    });

    if (req.body.status === 'COMPLETED' && existing.assignedById !== req.user.id) {
      await createNotification({
        userId: existing.assignedById,
        title: 'Retraining Completed',
        message: `${existing.trainee.fullName} completed their retraining assignment.`,
        type: 'RETRAINING',
        link: '/feedback-retraining',
      });
    }

    res.json({ success: true, data: updated });
  })
);

module.exports = router;
