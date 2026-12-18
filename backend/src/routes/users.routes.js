const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');

const router = express.Router();

const createUserSchema = z.object({
  employeeCode: z.string().min(2).max(30),
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE']).default('TRAINEE'),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ONBOARDING', 'RETRAINING', 'APPROVED', 'REJECTED']).optional(),
  phone: z.string().max(30).optional().nullable(),
  departmentId: z.string().optional().nullable(),
  trainerId: z.string().optional().nullable(),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional().nullable(),
  role: z.enum(['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE']).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ONBOARDING', 'RETRAINING', 'APPROVED', 'REJECTED']).optional(),
  departmentId: z.string().optional().nullable(),
  trainerId: z.string().optional().nullable(),
});

const allocateDeptSchema = z.object({
  departmentId: z.string().min(1),
  trainerId: z.string().optional().nullable(),
});

const onboardingSchema = z.object({
  onboardingStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'HOLD']),
  onboardingNotes: z.string().max(1000).optional().nullable(),
});

const safeUserSelect = {
  id: true,
  employeeCode: true,
  fullName: true,
  email: true,
  role: true,
  status: true,
  phone: true,
  joiningDate: true,
  departmentId: true,
  department: { select: { id: true, name: true, code: true } },
  trainerId: true,
  trainer: { select: { id: true, fullName: true, email: true } },
  onboardingStatus: true,
  onboardingNotes: true,
  approvedById: true,
  approvedBy: { select: { id: true, fullName: true } },
  approvedAt: true,
  createdAt: true,
};

router.use(authenticate);

router.get(
  '/',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  asyncHandler(async (req, res) => {
    const { role, departmentId, status, onboardingStatus, search } = req.query;
    const where = {};

    if (role) where.role = role;
    if (departmentId) where.departmentId = departmentId;
    if (status) where.status = status;
    if (onboardingStatus) where.onboardingStatus = onboardingStatus;
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { employeeCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: safeUserSelect,
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: users });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const isSelf = req.user.id === req.params.id;
    if (!isSelf && !['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'].includes(req.user.role)) {
      throw new AppError('Insufficient permissions', 403);
    }

    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        ...safeUserSelect,
        moduleProgress: { include: { module: { select: { id: true, title: true } } } },
        assessmentAttempts: {
          include: { assessment: { select: { id: true, title: true, type: true, passingScore: true } } },
          orderBy: { createdAt: 'desc' },
        },
        callAuditSubmissions: {
          include: { scenario: { select: { id: true, title: true } } },
          orderBy: { createdAt: 'desc' },
        },
        mockSalesSubmissions: {
          include: { scenario: { select: { id: true, title: true } } },
          orderBy: { createdAt: 'desc' },
        },
        receivedFeedback: {
          include: { trainer: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: 'desc' },
        },
        retrainingAssigned: {
          include: { module: { select: { id: true, title: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!user) throw new AppError('User not found', 404);
    res.json({ success: true, data: user });
  })
);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'HR'),
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    if (req.body.role === 'SUPER_ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      throw new AppError('Only Super Admin can create Super Admin accounts', 403);
    }

    const passwordHash = await bcrypt.hash(req.body.password, 10);
    const { password, ...rest } = req.body;
    const defaultStatus = rest.role === 'TRAINEE' ? 'ONBOARDING' : 'ACTIVE';

    const user = await prisma.user.create({
      data: {
        ...rest,
        email: rest.email.toLowerCase(),
        status: rest.status || defaultStatus,
        passwordHash,
      },
      select: safeUserSelect,
    });

    await createNotification({
      userId: user.id,
      title: 'Welcome to Pre-Onboarding',
      message: `Your account (${user.employeeCode}) has been created. Complete your assigned training modules and assessments.`,
      type: 'INFO',
      link: '/modules',
    });

    res.status(201).json({ success: true, data: user });
  })
);

router.patch(
  '/:id',
  authorize('SUPER_ADMIN', 'HR'),
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    if (req.body.role === 'SUPER_ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      throw new AppError('Only Super Admin can assign Super Admin role', 403);
    }
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: req.body,
      select: safeUserSelect,
    });
    res.json({ success: true, data: user });
  })
);

router.patch(
  '/:id/allocate-department',
  authorize('SUPER_ADMIN', 'HR'),
  validate(allocateDeptSchema),
  asyncHandler(async (req, res) => {
    const dept = await prisma.department.findUnique({ where: { id: req.body.departmentId } });
    if (!dept) throw new AppError('Department not found', 404);

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        departmentId: req.body.departmentId,
        ...(req.body.trainerId !== undefined ? { trainerId: req.body.trainerId } : {}),
      },
      select: safeUserSelect,
    });

    await createNotification({
      userId: user.id,
      title: 'Department Allocated',
      message: `You have been allocated to the ${dept.name} department.`,
      type: 'INFO',
      link: '/modules',
    });

    res.json({ success: true, data: user });
  })
);

router.patch(
  '/:id/onboarding',
  authorize('SUPER_ADMIN', 'HR'),
  validate(onboardingSchema),
  asyncHandler(async (req, res) => {
    const { onboardingStatus, onboardingNotes } = req.body;
    const statusMap = {
      APPROVED: 'APPROVED',
      REJECTED: 'REJECTED',
      HOLD: 'ONBOARDING',
      PENDING: 'ONBOARDING',
    };

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        onboardingStatus,
        onboardingNotes: onboardingNotes ?? null,
        status: statusMap[onboardingStatus],
        approvedById: onboardingStatus === 'APPROVED' || onboardingStatus === 'REJECTED' ? req.user.id : null,
        approvedAt: onboardingStatus === 'APPROVED' || onboardingStatus === 'REJECTED' ? new Date() : null,
      },
      select: safeUserSelect,
    });

    await createNotification({
      userId: user.id,
      title: `Onboarding ${onboardingStatus}`,
      message:
        onboardingStatus === 'APPROVED'
          ? 'Congratulations! Your pre-onboarding has been approved.'
          : `Your onboarding status is now ${onboardingStatus}.${onboardingNotes ? ` Note: ${onboardingNotes}` : ''}`,
      type: 'ONBOARDING',
      link: '/dashboard',
    });

    res.json({ success: true, data: user });
  })
);

router.delete(
  '/:id',
  authorize('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id) {
      throw new AppError('Cannot delete your own account', 400);
    }
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'User deleted' });
  })
);

module.exports = router;
