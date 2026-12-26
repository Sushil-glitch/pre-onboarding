const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');
const { logActivity, recordStatusChange } = require('../utils/audit');

const router = express.Router();

const ONBOARDING_STATUSES = [
  'NOT_STARTED',
  'TRAINING_IN_PROGRESS',
  'PRACTICE_IN_PROGRESS',
  'ASSESSMENT_PENDING',
  'UNDER_REVIEW',
  'RETRAINING_REQUIRED',
  'READY_FOR_ONBOARDING',
  'ONBOARDING_APPROVED',
  'REJECTED',
];

const createUserSchema = z.object({
  employeeCode: z.string().min(2).max(30),
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE']).default('TRAINEE'),
  mustChangePassword: z.boolean().default(true),
  phone: z.string().max(30).optional().nullable(),
  joiningDate: z.string().optional().nullable(),
  trainingDeadline: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  trainerId: z.string().optional().nullable(),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional().nullable(),
  role: z.enum(['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE']).optional(),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  departmentId: z.string().optional().nullable(),
  trainerId: z.string().optional().nullable(),
  trainingDeadline: z.string().optional().nullable(),
});

const allocateDeptSchema = z.object({
  departmentId: z.string().min(1),
  trainerId: z.string().optional().nullable(),
});

const onboardingSchema = z.object({
  onboardingStatus: z.enum(ONBOARDING_STATUSES),
  onboardingNotes: z.string().max(1000).optional().nullable(),
});

const safeUserSelect = {
  id: true,
  employeeCode: true,
  fullName: true,
  email: true,
  role: true,
  accountStatus: true,
  mustChangePassword: true,
  phone: true,
  joiningDate: true,
  trainingDeadline: true,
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

// List employees with pagination, search, and filters
router.get(
  '/',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  asyncHandler(async (req, res) => {
    const { role, departmentId, accountStatus, onboardingStatus, search, page = 1, limit = 50 } = req.query;
    const where = {};

    if (req.user.role === 'TRAINER_MANAGER') {
      where.OR = [{ trainerId: req.user.id }, { departmentId: req.user.departmentId || undefined }];
    }
    if (role) where.role = role;
    if (departmentId) where.departmentId = departmentId;
    if (accountStatus) where.accountStatus = accountStatus;
    if (onboardingStatus) where.onboardingStatus = onboardingStatus;
    if (search) {
      where.AND = [
        {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { employeeCode: { contains: search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));
    const take = Math.min(100, Number(limit));

    const [users, total] = await Promise.all([
      prisma.user.findMany({ where, select: safeUserSelect, orderBy: { createdAt: 'desc' }, skip, take }),
      prisma.user.count({ where }),
    ]);

    res.json({
      success: true,
      data: users,
      pagination: { page: Number(page), limit: take, total, totalPages: Math.ceil(total / take) },
    });
  })
);

// CSV Export
router.get(
  '/export/csv',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  asyncHandler(async (req, res) => {
    const users = await prisma.user.findMany({ select: safeUserSelect, orderBy: { employeeCode: 'asc' } });
    const header = 'EmployeeCode,FullName,Email,Role,AccountStatus,Department,OnboardingStatus\n';
    const rows = users
      .map((u) =>
        [
          u.employeeCode,
          `"${u.fullName.replace(/"/g, '""')}"`,
          u.email,
          u.role,
          u.accountStatus,
          `"${u.department?.name || 'Unassigned'}"`,
          u.onboardingStatus,
        ].join(',')
      )
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="employees.csv"');
    res.send(header + rows);
  })
);

// Get single employee profile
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
        callAuditSubmissions: { include: { scenario: { select: { id: true, title: true } } }, orderBy: { createdAt: 'desc' } },
        mockSalesSubmissions: { include: { scenario: { select: { id: true, title: true } } }, orderBy: { createdAt: 'desc' } },
        receivedFeedback: { include: { trainer: { select: { id: true, fullName: true } } }, orderBy: { createdAt: 'desc' } },
        retrainingAssigned: { include: { module: { select: { id: true, title: true } } }, orderBy: { createdAt: 'desc' } },
        statusHistory: {
          include: { changedBy: { select: { fullName: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!user) throw new AppError('User not found', 404);
    if (
      req.user.role === 'TRAINER_MANAGER' &&
      !isSelf &&
      user.trainerId !== req.user.id &&
      (!req.user.departmentId || user.departmentId !== req.user.departmentId)
    ) {
      throw new AppError('Insufficient permissions for this trainee record', 403);
    }
    res.json({ success: true, data: user });
  })
);

// Create employee
router.post(
  '/',
  authorize('SUPER_ADMIN', 'HR'),
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    if (req.body.role === 'SUPER_ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      throw new AppError('Only Super Admin can create Super Admin accounts', 403);
    }

    const passwordHash = await bcrypt.hash(req.body.password, 10);
    const { password, joiningDate, trainingDeadline, ...rest } = req.body;

    const user = await prisma.user.create({
      data: {
        ...rest,
        email: rest.email.toLowerCase(),
        passwordHash,
        joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
        trainingDeadline: trainingDeadline ? new Date(trainingDeadline) : null,
        onboardingStatus: rest.role === 'TRAINEE' ? 'NOT_STARTED' : 'ONBOARDING_APPROVED',
      },
      select: safeUserSelect,
    });

    await recordStatusChange({
      userId: user.id,
      changedById: req.user.id,
      toStatus: user.onboardingStatus,
      reason: 'Employee registered',
    });
    await logActivity({ userId: req.user.id, action: 'USER_CREATED', entityType: 'User', entityId: user.id });

    await createNotification({
      userId: user.id,
      title: 'Welcome to OnboardPro',
      message: `Your account (${user.employeeCode}) has been created. Please complete your assigned training modules.`,
      type: 'INFO',
      link: '/modules',
    });

    res.status(201).json({ success: true, data: user });
  })
);

// Update employee
router.patch(
  '/:id',
  authorize('SUPER_ADMIN', 'HR'),
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    if (req.body.role === 'SUPER_ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      throw new AppError('Only Super Admin can assign Super Admin role', 403);
    }
    const { trainingDeadline, ...rest } = req.body;
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        ...rest,
        ...(trainingDeadline !== undefined ? { trainingDeadline: trainingDeadline ? new Date(trainingDeadline) : null } : {}),
      },
      select: safeUserSelect,
    });
    await logActivity({ userId: req.user.id, action: 'USER_UPDATED', entityType: 'User', entityId: user.id });
    res.json({ success: true, data: user });
  })
);

// Allocate department & trainer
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
      type: 'TRAINING',
      link: '/modules',
    });

    if (user.trainerId) {
      await createNotification({
        userId: user.trainerId,
        title: 'New Trainee Assigned',
        message: `${user.fullName} (${user.employeeCode}) has been assigned to you in ${dept.name}.`,
        type: 'TRAINING',
        link: '/employees',
      });
    }

    await logActivity({
      userId: req.user.id,
      action: 'DEPARTMENT_ALLOCATED',
      entityType: 'User',
      entityId: user.id,
      metadata: { departmentId: dept.id, trainerId: user.trainerId },
    });

    res.json({ success: true, data: user });
  })
);

// Transactional Final Onboarding Approval / Status Update
router.patch(
  '/:id/onboarding',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(onboardingSchema),
  asyncHandler(async (req, res) => {
    const { onboardingStatus, onboardingNotes } = req.body;
    if (onboardingStatus === 'ONBOARDING_APPROVED' && !['SUPER_ADMIN', 'HR'].includes(req.user.role)) {
      throw new AppError('Only HR or Super Admin can grant final onboarding approval', 403);
    }

    const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError('User not found', 404);

    if (
      req.user.role === 'TRAINER_MANAGER' &&
      existing.trainerId !== req.user.id &&
      (!req.user.departmentId || existing.departmentId !== req.user.departmentId)
    ) {
      throw new AppError('Insufficient permissions to update this trainee', 403);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: req.params.id },
        data: {
          onboardingStatus,
          onboardingNotes: onboardingNotes ?? null,
          approvedById: ['ONBOARDING_APPROVED', 'REJECTED'].includes(onboardingStatus) ? req.user.id : null,
          approvedAt: ['ONBOARDING_APPROVED', 'REJECTED'].includes(onboardingStatus) ? new Date() : null,
        },
        select: safeUserSelect,
      });

      await tx.onboardingApproval.create({
        data: {
          traineeId: user.id,
          decidedById: req.user.id,
          decision: onboardingStatus,
          notes: onboardingNotes ?? null,
        },
      });

      await tx.statusHistory.create({
        data: {
          userId: user.id,
          changedById: req.user.id,
          fromStatus: existing.onboardingStatus,
          toStatus: onboardingStatus,
          reason: onboardingNotes ?? null,
        },
      });

      return user;
    });

    await logActivity({
      userId: req.user.id,
      action: 'ONBOARDING_DECISION',
      entityType: 'User',
      entityId: updated.id,
      metadata: { onboardingStatus },
    });

    await createNotification({
      userId: updated.id,
      title: `Onboarding Status: ${onboardingStatus.replace(/_/g, ' ')}`,
      message:
        onboardingStatus === 'ONBOARDING_APPROVED'
          ? 'Congratulations! Your pre-onboarding has been approved.'
          : `Your onboarding status was updated to ${onboardingStatus.replace(/_/g, ' ')}.`,
      type: 'ONBOARDING',
      link: '/dashboard',
      sendEmail: true,
    });

    if (onboardingStatus === 'READY_FOR_ONBOARDING') {
      const hrUsers = await prisma.user.findMany({
        where: { role: { in: ['HR', 'SUPER_ADMIN'] }, accountStatus: 'ACTIVE' },
        select: { id: true },
      });
      await Promise.all(
        hrUsers.map((hr) =>
          createNotification({
            userId: hr.id,
            title: 'Trainee Ready for Final Approval',
            message: `${updated.fullName} (${updated.employeeCode}) was marked Ready for Onboarding by ${req.user.fullName}.`,
            type: 'ONBOARDING',
            link: '/employees',
          })
        )
      );
    }

    res.json({ success: true, data: updated });
  })
);

router.delete(
  '/:id',
  authorize('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id) throw new AppError('Cannot delete your own account', 400);
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'User deleted' });
  })
);

module.exports = router;
