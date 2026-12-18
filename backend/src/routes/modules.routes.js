const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');

const router = express.Router();

const moduleSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().min(5).max(1000),
  content: z.string().min(10),
  videoUrl: z.string().url().optional().nullable().or(z.literal('')),
  durationMinutes: z.number().int().min(1).max(600).default(30),
  orderIndex: z.number().int().min(1).default(1),
  isRequired: z.boolean().default(true),
  departmentId: z.string().optional().nullable(),
});

const progressSchema = z.object({
  progressPercent: z.number().int().min(0).max(100),
  completed: z.boolean().optional(),
});

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { departmentId } = req.query;
    const where = {};

    if (req.user.role === 'TRAINEE') {
      where.OR = [
        { departmentId: null },
        ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
      ];
    } else if (departmentId) {
      where.departmentId = departmentId;
    }

    const modules = await prisma.trainingModule.findMany({
      where,
      orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      include: {
        department: { select: { id: true, name: true, code: true } },
        progress: {
          where: { userId: req.user.id },
          select: { completed: true, progressPercent: true, completedAt: true },
        },
      },
    });

    const formatted = modules.map((m) => ({
      ...m,
      userProgress: m.progress[0] || { completed: false, progressPercent: 0, completedAt: null },
      progress: undefined,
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
    const mod = await prisma.trainingModule.create({
      data: {
        ...req.body,
        videoUrl: req.body.videoUrl || null,
        createdById: req.user.id,
      },
    });
    res.status(201).json({ success: true, data: mod });
  })
);

router.patch(
  '/:id',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(moduleSchema.partial()),
  asyncHandler(async (req, res) => {
    const mod = await prisma.trainingModule.update({
      where: { id: req.params.id },
      data: {
        ...req.body,
        ...(req.body.videoUrl === '' ? { videoUrl: null } : {}),
      },
    });
    res.json({ success: true, data: mod });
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

    res.json({ success: true, data: progress });
  })
);

module.exports = router;
