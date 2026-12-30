const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');
const { logActivity, recordStatusChange } = require('../utils/audit');
const { queueTemplateEmail } = require('../services/emailQueueService');
const { validateRoleTrack } = require('../utils/roleTrack');
const { sendEmail } = require('../utils/notifications');
const env = require('../config/env');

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

const SPECIALIZATIONS = [
  'FRONTEND_DEVELOPER',
  'BACKEND_DEVELOPER',
  'FULL_STACK_DEVELOPER',
  'UI_UX_DESIGNER',
  'SOFTWARE_TESTER',
  'DATA_ANALYST',
  'AI_ML_DEVELOPER',
  'AI_AUTOMATION_ENGINEER',
  'DEVOPS_ENGINEER',
  'OTHER',
];

const createUserSchema = z.object({
  employeeCode: z.string().min(2).max(30),
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).optional(),
  sendInvite: z.boolean().optional(),
  role: z.enum(['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE']).default('TRAINEE'),
  mustChangePassword: z.boolean().default(true),
  phone: z.string().max(30).optional().nullable(),
  joiningDate: z.string().optional().nullable(),
  onboardingStartDate: z.string().optional().nullable(),
  trainingDeadline: z.string().optional().nullable(),
  specialization: z.enum(SPECIALIZATIONS).optional().nullable(),
  reportingManager: z.string().max(120).optional().nullable(),
  departmentId: z.string().optional().nullable(),
  trainerId: z.string().optional().nullable(),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional().nullable(),
  role: z.enum(['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE']).optional(),
  accountStatus: z.enum(['PENDING', 'INVITED', 'ACTIVE', 'REJECTED', 'INACTIVE', 'SUSPENDED']).optional(),
  departmentId: z.string().optional().nullable(),
  specialization: z.enum(SPECIALIZATIONS).optional().nullable(),
  reportingManager: z.string().max(120).optional().nullable(),
  trainerId: z.string().optional().nullable(),
  onboardingStartDate: z.string().optional().nullable(),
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
  emailVerified: true,
  registeredAt: true,
  rejectionReason: true,
  mustChangePassword: true,
  phone: true,
  joiningDate: true,
  onboardingStartDate: true,
  trainingDeadline: true,
  specialization: true,
  reportingManager: true,
  lastActivityAt: true,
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
  updatedAt: true,
};

router.use(authenticate);

// Super Admin User Management summary counts (real DB counts)
router.get(
  '/summary',
  authorize('SUPER_ADMIN', 'HR'),
  asyncHandler(async (req, res) => {
    const [total, pending, active, rejected, suspended, invited, inactive] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { accountStatus: 'PENDING' } }),
      prisma.user.count({ where: { accountStatus: 'ACTIVE' } }),
      prisma.user.count({ where: { accountStatus: 'REJECTED' } }),
      prisma.user.count({ where: { accountStatus: 'SUSPENDED' } }),
      prisma.user.count({ where: { accountStatus: 'INVITED' } }),
      prisma.user.count({ where: { accountStatus: 'INACTIVE' } }),
    ]);
    res.json({
      success: true,
      data: { total, pending, active, rejected, suspended, invited, inactive },
    });
  })
);

function getTrainerManagerScope(user) {
  const orConditions = [{ trainerId: user.id }];
  if (user.departmentId) {
    orConditions.push({ departmentId: user.departmentId });
  }
  return { OR: orConditions };
}

// List employees with pagination, search, and filters
router.get(
  '/',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  asyncHandler(async (req, res) => {
    const { role, departmentId, specialization, accountStatus, onboardingStatus, search, page = 1, limit = 50 } = req.query;
    const where = {};

    if (req.user.role === 'TRAINER_MANAGER') {
      Object.assign(where, getTrainerManagerScope(req.user));
    }
    if (role) where.role = role;
    if (departmentId) where.departmentId = departmentId;
    if (specialization) where.specialization = specialization;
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
    const where = req.user.role === 'TRAINER_MANAGER' ? getTrainerManagerScope(req.user) : {};
    const users = await prisma.user.findMany({ where, select: safeUserSelect, orderBy: { employeeCode: 'asc' } });
    const safeCsv = (v) => {
      const s = String(v ?? '').replace(/"/g, '""');
      const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${neutralized}"`;
    };
    const header = 'EmployeeCode,FullName,Email,Role,AccountStatus,Department,Specialization,OnboardingStatus\n';
    const rows = users
      .map((u) =>
        [
          safeCsv(u.employeeCode),
          safeCsv(u.fullName),
          safeCsv(u.email),
          safeCsv(u.role),
          safeCsv(u.accountStatus),
          safeCsv(u.department?.name || 'Unassigned'),
          safeCsv(u.specialization || ''),
          safeCsv(u.onboardingStatus),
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

    const useInvite = Boolean(req.body.sendInvite || !req.body.password);
    const rawPassword = req.body.password || crypto.randomBytes(24).toString('hex');
    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const rawInvite = useInvite ? crypto.randomBytes(24).toString('hex') : null;
    const inviteTokenHash = rawInvite ? crypto.createHash('sha256').update(rawInvite).digest('hex') : null;
    const inviteExpiresAt = useInvite ? new Date(Date.now() + 72 * 60 * 60 * 1000) : null;
    const { password, sendInvite, joiningDate, onboardingStartDate, trainingDeadline, ...rest } = req.body;

    const user = await prisma.user.create({
      data: {
        ...rest,
        email: rest.email.toLowerCase(),
        passwordHash,
        accountStatus: useInvite ? 'INVITED' : 'ACTIVE',
        inviteToken: inviteTokenHash,
        inviteTokenExpiresAt: inviteExpiresAt,
        invitedAt: useInvite ? new Date() : null,
        joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
        onboardingStartDate: onboardingStartDate ? new Date(onboardingStartDate) : null,
        trainingDeadline: trainingDeadline ? new Date(trainingDeadline) : null,
        onboardingStatus: rest.role === 'TRAINEE' ? 'NOT_STARTED' : 'ONBOARDING_APPROVED',
      },
      select: safeUserSelect,
    });

    await recordStatusChange({
      userId: user.id,
      changedById: req.user.id,
      toStatus: user.onboardingStatus,
      reason: useInvite ? 'Employee invited' : 'Employee registered',
    });
    await logActivity({ userId: req.user.id, action: 'USER_CREATED', entityType: 'User', entityId: user.id });

    await createNotification({
      userId: user.id,
      title: 'Welcome to OnboardPro',
      message: `Your account (${user.employeeCode}) has been created. Please complete your assigned training modules.`,
      type: 'INFO',
      link: '/modules',
    });

    if (useInvite && rawInvite) {
      await queueTemplateEmail({
        eventId: `welcome:${user.id}`,
        templateKey: 'WELCOME',
        recipient: user.email,
        recipientName: user.fullName,
        department: user.department?.name || null,
        redactStoredBody: true,
        variables: {
          employeeName: user.fullName,
          department: user.department?.name || null,
          specialization: user.specialization ? user.specialization.replace(/_/g, ' ') : null,
          managerName: user.reportingManager || user.trainer?.fullName || null,
          joiningDate: user.joiningDate,
          onboardingDeadline: user.trainingDeadline,
          activationLink: `${env.app.frontendUrl}/login?inviteToken=${rawInvite}`,
          activationExpiry: inviteExpiresAt,
        },
      }).catch(() => {});
    }

    res.status(201).json({
      success: true,
      data: user,
      ...(useInvite && rawInvite ? { inviteToken: rawInvite, inviteExpiresAt } : {}),
    });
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
    if (req.params.id === req.user.id && (req.body.role || req.body.accountStatus)) {
      throw new AppError('You cannot modify your own role or account status', 403);
    }
    const { trainingDeadline, onboardingStartDate, ...rest } = req.body;
    const prev = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: { trainerId: true, role: true, departmentId: true, accountStatus: true },
    });
    if (!prev) throw new AppError('User not found', 404);

    // Validate role-track combination when role or department changes
    if (req.body.role !== undefined || req.body.departmentId !== undefined) {
      const targetRole = req.body.role !== undefined ? req.body.role : prev.role;
      const targetDeptId = req.body.departmentId !== undefined ? req.body.departmentId : prev.departmentId;
      let targetDeptCode = null;
      if (targetDeptId) {
        const dept = await prisma.department.findUnique({ where: { id: targetDeptId }, select: { code: true } });
        if (!dept) throw new AppError('Selected department not found', 404);
        targetDeptCode = dept.code;
      }
      if (targetRole) {
        const check = validateRoleTrack(targetRole, targetDeptCode);
        if (!check.valid) throw new AppError(check.message, 422);
      }
    }

    const invalidateSession = Boolean(req.body.role || req.body.accountStatus || req.body.departmentId !== undefined);
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        ...rest,
        ...(invalidateSession ? { tokenVersion: { increment: 1 } } : {}),
        ...(onboardingStartDate !== undefined ? { onboardingStartDate: onboardingStartDate ? new Date(onboardingStartDate) : null } : {}),
        ...(trainingDeadline !== undefined ? { trainingDeadline: trainingDeadline ? new Date(trainingDeadline) : null } : {}),
      },
      select: safeUserSelect,
    });
    if (invalidateSession) {
      await prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    if (rest.trainerId && rest.trainerId !== prev?.trainerId) {
      const mgr = await prisma.user.findUnique({ where: { id: rest.trainerId }, select: { fullName: true } });
      const mgrName = mgr?.fullName || 'your assigned manager';
      await createNotification({
        userId: user.id,
        title: 'Manager Assigned',
        message: `You have been assigned under ${mgrName}. They will be managing your pre-onboarding.`,
        type: 'TRAINING',
        link: '/dashboard',
        sendEmail: true,
      });
      await createNotification({
        userId: rest.trainerId,
        title: 'New Candidate Assigned',
        message: `You have been assigned to manage ${user.fullName} (${user.employeeCode}).`,
        type: 'TRAINING',
        link: '/employees',
        sendEmail: true,
      });
    }
    await logActivity({ userId: req.user.id, action: 'USER_UPDATED', entityType: 'User', entityId: user.id, metadata: { role: user.role, accountStatus: user.accountStatus, departmentId: user.departmentId } });
    res.json({ success: true, data: user });
  })
);

const approveRegistrationSchema = z.object({
  role: z.enum(['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE']),
  departmentId: z.string().optional().nullable(),
  specialization: z.enum(SPECIALIZATIONS).optional().nullable(),
  trainerId: z.string().optional().nullable(),
  employeeCode: z.string().min(2).max(30).optional(),
});

const rejectRegistrationSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a rejection reason').max(500),
});

// Super Admin: Approve & activate pending/rejected user with role + track
router.post(
  '/:id/approve',
  authorize('SUPER_ADMIN'),
  validate(approveRegistrationSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError('User not found', 404);

    let dept = null;
    if (req.body.departmentId) {
      dept = await prisma.department.findUnique({ where: { id: req.body.departmentId } });
      if (!dept) throw new AppError('Department not found', 404);
    }

    const check = validateRoleTrack(req.body.role, dept?.code || null);
    if (!check.valid) throw new AppError(check.message, 422);

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        role: req.body.role,
        departmentId: dept?.id || null,
        specialization: req.body.specialization || null,
        trainerId: req.body.trainerId || null,
        ...(req.body.employeeCode ? { employeeCode: req.body.employeeCode.trim().toUpperCase() } : {}),
        accountStatus: 'ACTIVE',
        rejectionReason: null,
        approvedById: req.user.id,
        approvedAt: new Date(),
        tokenVersion: { increment: 1 },
      },
      select: safeUserSelect,
    });

    await prisma.refreshToken.updateMany({ where: { userId: updated.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await logActivity({
      userId: req.user.id,
      action: 'USER_APPROVED',
      entityType: 'User',
      entityId: updated.id,
      metadata: { role: updated.role, department: dept?.code || 'ALL', previousStatus: existing.accountStatus },
      ipAddress: req.ip,
    });

    // Non-blocking notification & approval email so Super Admin UI responds immediately
    setImmediate(() => {
      createNotification({
        userId: updated.id,
        title: 'Account Approved',
        message: `Your account has been approved as ${updated.role}${dept ? ` (${dept.name})` : ''}. You can now access your dashboard.`,
        type: 'ONBOARDING',
        link: '/dashboard',
        sendEmail: false,
      }).catch(() => {});

      if (env.smtp.host) {
        sendEmail({
          to: updated.email,
          subject: `[${env.app.companyName}] Your Account Has Been Approved`,
          text: `Hello ${updated.fullName},\n\nYour registration on ${env.app.companyName} has been approved.\nRole: ${updated.role}\nDepartment: ${dept?.name || 'All Departments'}\n\nSign in here: ${env.app.frontendUrl}/login`,
        }).catch(() => {});
      }
    });

    res.json({ success: true, message: 'User approved and activated.', data: updated });
  })
);

// Super Admin: Reject registration with reason
router.post(
  '/:id/reject',
  authorize('SUPER_ADMIN'),
  validate(rejectRegistrationSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError('User not found', 404);
    if (existing.id === req.user.id) throw new AppError('You cannot reject your own account.', 403);

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        accountStatus: 'REJECTED',
        rejectionReason: req.body.reason.trim(),
        role: null,
        departmentId: null,
        tokenVersion: { increment: 1 },
      },
      select: safeUserSelect,
    });

    await prisma.refreshToken.updateMany({ where: { userId: updated.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await logActivity({
      userId: req.user.id,
      action: 'USER_REJECTED',
      entityType: 'User',
      entityId: updated.id,
      metadata: { reason: req.body.reason.trim(), previousStatus: existing.accountStatus },
      ipAddress: req.ip,
    });

    if (env.smtp.host) {
      setImmediate(() => {
        sendEmail({
          to: updated.email,
          subject: `[${env.app.companyName}] Update on Your Registration`,
          text: `Hello ${updated.fullName},\n\nYour registration on ${env.app.companyName} was not approved at this time.\nReason: ${req.body.reason.trim()}\n\nIf you believe this is a mistake, please contact ${env.app.supportEmail}.`,
        }).catch(() => {});
      });
    }

    res.json({ success: true, message: 'User registration rejected.', data: updated });
  })
);

// Super Admin: Suspend account immediately (invalidates all tokens)
router.post(
  '/:id/suspend',
  authorize('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError('User not found', 404);
    if (existing.id === req.user.id) throw new AppError('You cannot suspend your own account.', 403);

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: { accountStatus: 'SUSPENDED', tokenVersion: { increment: 1 } },
      select: safeUserSelect,
    });

    await prisma.refreshToken.updateMany({ where: { userId: updated.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await logActivity({
      userId: req.user.id,
      action: 'USER_SUSPENDED',
      entityType: 'User',
      entityId: updated.id,
      metadata: { previousStatus: existing.accountStatus },
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Account suspended and active sessions invalidated.', data: updated });
  })
);

// Super Admin: Reactivate suspended/inactive account
router.post(
  '/:id/reactivate',
  authorize('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const existing = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: { department: { select: { code: true } } },
    });
    if (!existing) throw new AppError('User not found', 404);
    if (!existing.role) throw new AppError('Assign a role and department using Approve before reactivating.', 422);

    const check = validateRoleTrack(existing.role, existing.department?.code || null);
    if (!check.valid) throw new AppError(check.message, 422);

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: { accountStatus: 'ACTIVE', rejectionReason: null, tokenVersion: { increment: 1 } },
      select: safeUserSelect,
    });

    await logActivity({
      userId: req.user.id,
      action: 'USER_REACTIVATED',
      entityType: 'User',
      entityId: updated.id,
      metadata: { previousStatus: existing.accountStatus },
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Account reactivated.', data: updated });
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

    let assignedMgrName = null;
    if (user.trainerId) {
      const mgr = await prisma.user.findUnique({ where: { id: user.trainerId }, select: { fullName: true } });
      assignedMgrName = mgr?.fullName || null;
    }

    await createNotification({
      userId: user.id,
      title: assignedMgrName ? 'Department & Manager Assigned' : 'Department Allocated',
      message: assignedMgrName
        ? `You have been assigned under ${assignedMgrName} in the ${dept.name} department. They will be managing your pre-onboarding.`
        : `You have been allocated to the ${dept.name} department.`,
      type: 'TRAINING',
      link: '/modules',
      sendEmail: true,
    });

    if (user.trainerId) {
      await createNotification({
        userId: user.trainerId,
        title: 'New Candidate Assigned',
        message: `You have been assigned to manage ${user.fullName} (${user.employeeCode}) in ${dept.name}.`,
        type: 'TRAINING',
        link: '/employees',
        sendEmail: true,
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
    if (['ONBOARDING_APPROVED', 'REJECTED'].includes(onboardingStatus) && req.user.role !== 'SUPER_ADMIN') {
      throw new AppError('Only Super Admin can approve or reject final Pre-Onboarding (PO) results', 403);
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
      title:
        onboardingStatus === 'ONBOARDING_APPROVED'
          ? 'PO Result: Passed & Approved'
          : onboardingStatus === 'REJECTED'
          ? 'PO Result: Not Cleared'
          : `Onboarding Status: ${onboardingStatus.replace(/_/g, ' ')}`,
      message:
        onboardingStatus === 'ONBOARDING_APPROVED'
          ? 'Congratulations! Super Admin has approved your Pre-Onboarding (PO) result.'
          : onboardingStatus === 'REJECTED'
          ? `Your Pre-Onboarding (PO) evaluation was marked as not cleared.${onboardingNotes ? ` Note: ${onboardingNotes}` : ''}`
          : `Your onboarding status was updated to ${onboardingStatus.replace(/_/g, ' ')}.`,
      type: 'ONBOARDING',
      link: '/dashboard',
      sendEmail: true,
    });

    if (['ONBOARDING_APPROVED', 'REJECTED'].includes(onboardingStatus) && updated.trainerId) {
      await createNotification({
        userId: updated.trainerId,
        title: `PO Decision: ${updated.fullName}`,
        message: `Super Admin marked ${updated.fullName} as ${onboardingStatus === 'ONBOARDING_APPROVED' ? 'PASSED (Approved)' : 'FAILED (Not Cleared)'}.`,
        type: 'ONBOARDING',
        link: '/employees',
        sendEmail: true,
      });
    }

    if (onboardingStatus === 'ONBOARDING_APPROVED') {
      await queueTemplateEmail({
        eventId: `onboarding-complete:${updated.id}:${updated.approvedAt?.toISOString() || 'v1'}`,
        templateKey: 'ONBOARDING_COMPLETED',
        recipient: updated.email,
        recipientName: updated.fullName,
        department: updated.department?.name || null,
        variables: {
          employeeName: updated.fullName,
          department: updated.department?.name || null,
          specialization: updated.specialization ? updated.specialization.replace(/_/g, ' ') : null,
          completionDate: updated.approvedAt || new Date(),
          dashboardLink: `${env.app.frontendUrl}/dashboard`,
        },
      }).catch(() => {});
    }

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
