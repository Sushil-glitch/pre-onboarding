const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');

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
    if (req.query.traineeId && req.user.role !== 'TRAINEE') {
      where.traineeId = req.query.traineeId;
    }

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
    const item = await prisma.retrainingAssignment.create({
      data: {
        traineeId: req.body.traineeId,
        assignedById: req.user.id,
        moduleId: req.body.moduleId || null,
        reason: req.body.reason,
        targetScore: req.body.targetScore ?? null,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
      },
      include: {
        trainee: { select: { id: true, fullName: true } },
        module: { select: { id: true, title: true } },
      },
    });

    await prisma.user.update({
      where: { id: req.body.traineeId },
      data: { status: 'RETRAINING' },
    });

    await createNotification({
      userId: req.body.traineeId,
      title: 'Retraining Assigned',
      message: `Retraining has been assigned: ${req.body.reason}`,
      type: 'RETRAINING',
      link: '/retraining',
    });

    res.status(201).json({ success: true, data: item });
  })
);

router.patch(
  '/:id/status',
  validate(updateStatusSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.retrainingAssignment.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError('Retraining assignment not found', 404);

    if (req.user.role === 'TRAINEE' && existing.traineeId !== req.user.id) {
      throw new AppError('Access denied', 403);
    }

    const updated = await prisma.retrainingAssignment.update({
      where: { id: req.params.id },
      data: {
        status: req.body.status,
        completedAt: req.body.status === 'COMPLETED' ? new Date() : null,
      },
    });

    if (req.body.status === 'COMPLETED') {
      await prisma.user.update({
        where: { id: existing.traineeId },
        data: { status: 'ONBOARDING' },
      });
    }

    res.json({ success: true, data: updated });
  })
);

module.exports = router;
