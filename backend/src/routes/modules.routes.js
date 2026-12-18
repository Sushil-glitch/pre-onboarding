const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');

const router = express.Router();

const materialSchema = z.object({
  title: z.string().min(2),
  type: z.enum(['VIDEO', 'PDF', 'SOP', 'TEXT', 'EXTERNAL_LINK']).default('TEXT'),
  url: z.string().optional().nullable(),
  contentText: z.string().optional().nullable(),
});

const moduleSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().min(5).max(1000),
  content: z.string().min(10),
  durationMinutes: z.number().int().min(1).max(600).default(30),
  orderIndex: z.number().int().min(1).default(1),
  isRequired: z.boolean().default(true),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
  departmentId: z.string().optional().nullable(),
  materials: z.array(materialSchema).optional(),
});

const assignSchema = z.object({
  traineeId: z.string().min(1),
  dueDate: z.string().optional().nullable(),
  isMandatory: z.boolean().default(true),
});

const progressSchema = z.object({
  progressPercent: z.number().int().min(0).max(100),
  completed: z.boolean().optional(),
});

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { departmentId, status } = req.query;
    const where = {};

    if (req.user.role === 'TRAINEE') {
      where.status = 'PUBLISHED';
      where.OR = [
        { departmentId: null },
        ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
        { assignments: { some: { traineeId: req.user.id } } },
      ];
    } else {
      if (departmentId) where.departmentId = departmentId;
      if (status) where.status = status;
    }

    const modules = await prisma.trainingModule.findMany({
      where,
      orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      include: {
        department: { select: { id: true, name: true, code: true } },
        materials: { orderBy: { orderIndex: 'asc' } },
        assignments: {
          where: { traineeId: req.user.id },
          select: { dueDate: true, isMandatory: true },
        },
        progress: {
          where: { userId: req.user.id },
          select: { completed: true, progressPercent: true, completedAt: true },
        },
      },
    });

    const formatted = modules.map((m) => ({
      ...m,
      userProgress: m.progress[0] || { completed: false, progressPercent: 0, completedAt: null },
      assignment: m.assignments[0] || null,
      progress: undefined,
      assignments: undefined,
    }));

    res.json({ success: true, data: formatted });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const mod = await prisma.trainingModule.findUnique({
      where: { id: req.params.id },
      include: {
        department: { select: { id: true, name: true, code: true } },
        materials: { orderBy: { orderIndex: 'asc' } },
        progress: {
          where: { userId: req.user.id },
          select: { completed: true, progressPercent: true, completedAt: true },
        },
      },
    });
    if (!mod) throw new AppError('Training module not found', 404);
    res.json({
      success: true,
      data: {
        ...mod,
        userProgress: mod.progress[0] || { completed: false, progressPercent: 0, completedAt: null },
        progress: undefined,
      },
    });
  })
);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(moduleSchema),
  asyncHandler(async (req, res) => {
    const { materials, ...moduleData } = req.body;
    const mod = await prisma.trainingModule.create({
      data: {
        ...moduleData,
        createdById: req.user.id,
        ...(materials?.length
          ? {
              materials: {
                create: materials.map((m, idx) => ({ ...m, orderIndex: idx + 1 })),
              },
            }
          : {}),
      },
      include: { materials: true },
    });
    res.status(201).json({ success: true, data: mod });
  })
);

router.patch(
  '/:id',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(moduleSchema.partial()),
  asyncHandler(async (req, res) => {
    const { materials, ...moduleData } = req.body;
    const mod = await prisma.trainingModule.update({
      where: { id: req.params.id },
      data: moduleData,
      include: { materials: true },
    });
    res.json({ success: true, data: mod });
  })
);

router.post(
  '/:id/assign',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(assignSchema),
  asyncHandler(async (req, res) => {
    const mod = await prisma.trainingModule.findUnique({ where: { id: req.params.id } });
    if (!mod) throw new AppError('Training module not found', 404);

    const assignment = await prisma.trainingAssignment.upsert({
      where: { moduleId_traineeId: { moduleId: mod.id, traineeId: req.body.traineeId } },
      create: {
        moduleId: mod.id,
        traineeId: req.body.traineeId,
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        isMandatory: req.body.isMandatory,
      },
      update: {
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        isMandatory: req.body.isMandatory,
      },
    });

    await createNotification({
      userId: req.body.traineeId,
      title: 'New Training Assigned',
      message: `You have been assigned the module "${mod.title}".`,
      type: 'TRAINING',
      link: '/modules',
    });

    res.status(201).json({ success: true, data: assignment });
  })
);

router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'HR'),
  asyncHandler(async (req, res) => {
    await prisma.trainingModule.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Training module deleted' });
  })
);

router.post(
  '/:id/progress',
  validate(progressSchema),
  asyncHandler(async (req, res) => {
    const mod = await prisma.trainingModule.findUnique({ where: { id: req.params.id } });
    if (!mod) throw new AppError('Training module not found', 404);

    const isCompleted = req.body.completed ?? req.body.progressPercent >= 100;
    const progress = await prisma.moduleProgress.upsert({
      where: { userId_moduleId: { userId: req.user.id, moduleId: req.params.id } },
      create: {
        userId: req.user.id,
        moduleId: req.params.id,
        progressPercent: isCompleted ? 100 : req.body.progressPercent,
        completed: isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
      update: {
        progressPercent: isCompleted ? 100 : req.body.progressPercent,
        completed: isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
    });

    if (req.user.role === 'TRAINEE' && req.user.onboardingStatus === 'NOT_STARTED') {
      await prisma.user.update({
        where: { id: req.user.id },
        data: { onboardingStatus: 'TRAINING_IN_PROGRESS' },
      });
    }

    res.json({ success: true, data: progress });
  })
);

module.exports = router;
