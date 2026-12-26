const express = require('express');
const crypto = require('crypto');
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
router.use(authenticate);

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

function computeProfileCompletion(p) {
  const fields = [
    p.qualification,
    p.institution,
    p.branch,
    p.graduationYear,
    p.programmingLanguages && p.programmingLanguages.length,
    p.developmentTools && p.developmentTools.length,
    p.skills && p.skills.length,
    p.githubUrl || p.linkedinUrl || p.portfolioUrl,
    p.resumeUrl,
  ];
  const filled = fields.filter(Boolean).length;
  return Math.round((filled / fields.length) * 100);
}

// ==========================================
// 1. TECHNICAL PROFILES
// ==========================================
const techProfileSchema = z.object({
  qualification: z.string().max(120).optional().nullable(),
  institution: z.string().max(160).optional().nullable(),
  branch: z.string().max(120).optional().nullable(),
  graduationYear: z.number().int().min(1970).max(2035).optional().nullable(),
  previousExperience: z.string().max(1000).optional().nullable(),
  internshipExperience: z.string().max(1000).optional().nullable(),
  programmingLanguages: z.array(z.string()).optional().nullable(),
  frontendFrameworks: z.array(z.string()).optional().nullable(),
  backendFrameworks: z.array(z.string()).optional().nullable(),
  databaseKnowledge: z.array(z.string()).optional().nullable(),
  developmentTools: z.array(z.string()).optional().nullable(),
  cloudPlatforms: z.array(z.string()).optional().nullable(),
  versionControl: z.string().max(120).optional().nullable(),
  testingTools: z.array(z.string()).optional().nullable(),
  aiTools: z.array(z.string()).optional().nullable(),
  skills: z.array(z.object({ name: z.string(), level: z.enum(['Beginner', 'Intermediate', 'Advanced', 'Expert']) })).optional().nullable(),
  githubUrl: z.string().url().optional().nullable().or(z.literal('')),
  linkedinUrl: z.string().url().optional().nullable().or(z.literal('')),
  portfolioUrl: z.string().url().optional().nullable().or(z.literal('')),
  resumeUrl: z.string().max(500).optional().nullable(),
});

router.get(
  '/technical-profiles/me',
  asyncHandler(async (req, res) => {
    const profile = await prisma.technicalProfile.findUnique({ where: { userId: req.user.id } });
    res.json({ success: true, data: profile });
  })
);

router.put(
  '/technical-profiles/me',
  validate(techProfileSchema),
  asyncHandler(async (req, res) => {
    const cleaned = {
      ...req.body,
      githubUrl: req.body.githubUrl || null,
      linkedinUrl: req.body.linkedinUrl || null,
      portfolioUrl: req.body.portfolioUrl || null,
    };
    const completionPercent = computeProfileCompletion(cleaned);
    const profile = await prisma.technicalProfile.upsert({
      where: { userId: req.user.id },
      create: { userId: req.user.id, ...cleaned, completionPercent },
      update: { ...cleaned, completionPercent },
    });
    await prisma.user.update({ where: { id: req.user.id }, data: { lastActivityAt: new Date() } }).catch(() => {});
    res.json({ success: true, data: profile });
  })
);

router.get(
  '/technical-profiles/:userId',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  asyncHandler(async (req, res) => {
    const target = await prisma.user.findUnique({ where: { id: req.params.userId }, select: { departmentId: true, trainerId: true } });
    if (!target) throw new AppError('User not found', 404);
    if (
      req.user.role === 'TRAINER_MANAGER' &&
      target.trainerId !== req.user.id &&
      (!req.user.departmentId || target.departmentId !== req.user.departmentId)
    ) {
      throw new AppError('Insufficient permissions for this profile', 403);
    }
    const profile = await prisma.technicalProfile.findUnique({ where: { userId: req.params.userId } });
    res.json({ success: true, data: profile });
  })
);

// ==========================================
// 2. SYSTEM & SOFTWARE SETUP CHECKLIST
// ==========================================
const setupItemSchema = z.object({
  toolName: z.string().min(2).max(120),
  description: z.string().min(5).max(500),
  officialUrl: z.string().url().optional().nullable(),
  installGuide: z.string().max(1500).optional().nullable(),
  tutorialUrl: z.string().url().optional().nullable(),
  supportedOs: z.string().max(120).default('Windows / macOS / Linux'),
  departmentCode: z.string().default('TECHNOLOGY'),
  specializations: z.array(z.enum(SPECIALIZATIONS)).optional().nullable(),
  isRequired: z.boolean().default(true),
  orderIndex: z.number().int().min(1).default(1),
});

const setupProgressSchema = z.object({
  status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'ISSUE_REPORTED']),
  evidenceUrl: z.string().max(500).optional().nullable(),
  issueNotes: z.string().max(1000).optional().nullable(),
});

router.get(
  '/setup-checklists',
  asyncHandler(async (req, res) => {
    const items = await prisma.setupChecklistItem.findMany({
      orderBy: [{ orderIndex: 'asc' }, { toolName: 'asc' }],
      include: {
        progress: {
          where: { userId: req.query.userId && req.user.role !== 'TRAINEE' ? req.query.userId : req.user.id },
        },
      },
    });

    const userSpec = req.user.specialization;
    const filtered = items
      .filter((item) => {
        if (req.user.role !== 'TRAINEE') return true;
        if (!Array.isArray(item.specializations) || item.specializations.length === 0) return true;
        return !userSpec || item.specializations.includes(userSpec);
      })
      .map((item) => ({
        ...item,
        userProgress: item.progress[0] || { status: 'NOT_STARTED', evidenceUrl: null, issueNotes: null, verifiedAt: null },
        progress: undefined,
      }));

    res.json({ success: true, data: filtered });
  })
);

router.post(
  '/setup-checklists',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(setupItemSchema),
  asyncHandler(async (req, res) => {
    const item = await prisma.setupChecklistItem.create({ data: req.body });
    res.status(201).json({ success: true, data: item });
  })
);

router.patch(
  '/setup-checklists/:itemId/progress',
  validate(setupProgressSchema),
  asyncHandler(async (req, res) => {
    const item = await prisma.setupChecklistItem.findUnique({ where: { id: req.params.itemId } });
    if (!item) throw new AppError('Setup checklist item not found', 404);

    const progress = await prisma.employeeSetupProgress.upsert({
      where: { userId_itemId: { userId: req.user.id, itemId: item.id } },
      create: { userId: req.user.id, itemId: item.id, ...req.body },
      update: req.body,
    });
    if (req.body.status === 'ISSUE_REPORTED' && req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        title: 'Setup Issue Reported',
        message: `${req.user.fullName} reported an issue setting up ${item.toolName}.`,
        type: 'TRAINING',
        link: '/employees',
      });
    }
    res.json({ success: true, data: progress });
  })
);

router.patch(
  '/setup-checklists/:itemId/verify/:userId',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  asyncHandler(async (req, res) => {
    const progress = await prisma.employeeSetupProgress.upsert({
      where: { userId_itemId: { userId: req.params.userId, itemId: req.params.itemId } },
      create: { userId: req.params.userId, itemId: req.params.itemId, status: 'VERIFIED', verifiedById: req.user.id, verifiedAt: new Date() },
      update: { status: 'VERIFIED', verifiedById: req.user.id, verifiedAt: new Date() },
    });
    res.json({ success: true, data: progress });
  })
);

// ==========================================
// 3. PRACTICAL ASSIGNMENTS & SUBMISSIONS
// ==========================================
const assignmentSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(5),
  requirements: z.string().min(5),
  departmentCode: z.string().default('TECHNOLOGY'),
  specialization: z.enum(SPECIALIZATIONS).optional().nullable(),
  difficulty: z.string().default('Intermediate'),
  maxMarks: z.number().int().min(1).max(500).default(100),
  referenceUrl: z.string().url().optional().nullable().or(z.literal('')),
  githubTemplateUrl: z.string().url().optional().nullable().or(z.literal('')),
  submissionInstructions: z.string().max(1000).optional().nullable(),
  allowResubmission: z.boolean().default(true),
  deadline: z.string().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  reviewerId: z.string().optional().nullable(),
});

const submitAssignmentSchema = z.object({
  githubUrl: z.string().url().optional().nullable().or(z.literal('')),
  prUrl: z.string().url().optional().nullable().or(z.literal('')),
  liveUrl: z.string().url().optional().nullable().or(z.literal('')),
  figmaUrl: z.string().url().optional().nullable().or(z.literal('')),
  attachmentUrl: z.string().max(500).optional().nullable(),
  comments: z.string().max(2000).optional().nullable(),
  asDraft: z.boolean().optional(),
});

const reviewSubmissionSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED']),
  marks: z.number().min(0).max(500).optional().nullable(),
  feedback: z.string().min(2).max(2000),
});

router.get(
  '/assignments',
  asyncHandler(async (req, res) => {
    const where = {};
    if (req.user.role === 'TRAINEE') {
      where.OR = [
        { assignedToId: req.user.id },
        {
          assignedToId: null,
          ...(req.user.department?.code ? { departmentCode: req.user.department.code } : {}),
          ...(req.user.specialization ? { OR: [{ specialization: null }, { specialization: req.user.specialization }] } : {}),
        },
      ];
    } else if (req.query.departmentCode) {
      where.departmentCode = req.query.departmentCode;
    }

    const assignments = await prisma.practicalAssignment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        assignedTo: { select: { id: true, fullName: true, employeeCode: true } },
        reviewer: { select: { id: true, fullName: true } },
        submissions: req.user.role === 'TRAINEE'
          ? { where: { userId: req.user.id } }
          : { include: { user: { select: { id: true, fullName: true, employeeCode: true } }, reviewedBy: { select: { id: true, fullName: true } } } },
      },
    });
    res.json({ success: true, data: assignments });
  })
);

router.post(
  '/assignments',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(assignmentSchema),
  asyncHandler(async (req, res) => {
    const { deadline, referenceUrl, githubTemplateUrl, ...rest } = req.body;
    const assignment = await prisma.practicalAssignment.create({
      data: {
        ...rest,
        referenceUrl: referenceUrl || null,
        githubTemplateUrl: githubTemplateUrl || null,
        deadline: deadline ? new Date(deadline) : null,
        createdById: req.user.id,
        reviewerId: rest.reviewerId || req.user.id,
      },
    });
    if (assignment.assignedToId) {
      await createNotification({
        userId: assignment.assignedToId,
        title: 'New Practical Assignment',
        message: `You have been assigned "${assignment.title}".`,
        type: 'TRAINING',
        link: '/tech/assignments',
      });
    }
    res.status(201).json({ success: true, data: assignment });
  })
);

router.post(
  '/assignments/:id/submit',
  validate(submitAssignmentSchema),
  asyncHandler(async (req, res) => {
    const assignment = await prisma.practicalAssignment.findUnique({ where: { id: req.params.id } });
    if (!assignment) throw new AppError('Assignment not found', 404);

    const existing = await prisma.assignmentSubmission.findUnique({
      where: { assignmentId_userId: { assignmentId: assignment.id, userId: req.user.id } },
    });

    if (existing && existing.status === 'APPROVED') {
      throw new AppError('This assignment has already been approved', 400);
    }

    const nextStatus = req.body.asDraft
      ? 'DRAFT'
      : existing && ['CHANGES_REQUESTED', 'REJECTED'].includes(existing.status)
      ? 'RESUBMITTED'
      : 'SUBMITTED';

    const prevHistory = Array.isArray(existing?.history) ? existing.history : [];
    const entry = {
      version: (existing?.version || 0) + 1,
      status: nextStatus,
      githubUrl: req.body.githubUrl || null,
      prUrl: req.body.prUrl || null,
      liveUrl: req.body.liveUrl || null,
      figmaUrl: req.body.figmaUrl || null,
      comments: req.body.comments || null,
      submittedAt: new Date().toISOString(),
    };

    const sub = await prisma.assignmentSubmission.upsert({
      where: { assignmentId_userId: { assignmentId: assignment.id, userId: req.user.id } },
      create: {
        assignmentId: assignment.id,
        userId: req.user.id,
        githubUrl: req.body.githubUrl || null,
        prUrl: req.body.prUrl || null,
        liveUrl: req.body.liveUrl || null,
        figmaUrl: req.body.figmaUrl || null,
        attachmentUrl: req.body.attachmentUrl || null,
        comments: req.body.comments || null,
        status: nextStatus,
        version: 1,
        history: [entry],
      },
      update: {
        githubUrl: req.body.githubUrl || null,
        prUrl: req.body.prUrl || null,
        liveUrl: req.body.liveUrl || null,
        figmaUrl: req.body.figmaUrl || null,
        attachmentUrl: req.body.attachmentUrl || null,
        comments: req.body.comments || null,
        status: nextStatus,
        version: (existing?.version || 0) + 1,
        history: [...prevHistory, entry],
        submittedAt: new Date(),
      },
    });

    if (!req.body.asDraft && assignment.reviewerId) {
      await createNotification({
        userId: assignment.reviewerId,
        title: `Assignment ${nextStatus === 'RESUBMITTED' ? 'Resubmitted' : 'Submitted'}`,
        message: `${req.user.fullName} submitted "${assignment.title}".`,
        type: 'TRAINING',
        link: '/tech/assignments',
      });
    }

    res.status(201).json({ success: true, data: sub });
  })
);

router.patch(
  '/assignments/submissions/:submissionId/review',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(reviewSubmissionSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.assignmentSubmission.findUnique({
      where: { id: req.params.submissionId },
      include: { assignment: true },
    });
    if (!existing) throw new AppError('Submission not found', 404);
    if (existing.userId === req.user.id) throw new AppError('You cannot review your own submission', 403);

    const prevHistory = Array.isArray(existing.history) ? existing.history : [];
    const updated = await prisma.assignmentSubmission.update({
      where: { id: existing.id },
      data: {
        status: req.body.status,
        marks: req.body.marks ?? existing.marks,
        feedback: req.body.feedback,
        reviewedById: req.user.id,
        reviewedAt: new Date(),
        history: [
          ...prevHistory,
          { event: 'REVIEW', status: req.body.status, marks: req.body.marks, feedback: req.body.feedback, reviewedAt: new Date().toISOString() },
        ],
      },
    });

    await logActivity({
      userId: req.user.id,
      action: 'ASSIGNMENT_REVIEWED',
      entityType: 'AssignmentSubmission',
      entityId: updated.id,
      metadata: { status: req.body.status, marks: req.body.marks },
    });

    await createNotification({
      userId: existing.userId,
      title: `Assignment ${req.body.status.replace(/_/g, ' ')}`,
      message: `"${existing.assignment.title}" was reviewed by ${req.user.fullName}: ${req.body.feedback.slice(0, 80)}`,
      type: 'FEEDBACK',
      link: '/tech/assignments',
    });

    if (['APPROVED', 'CHANGES_REQUESTED'].includes(req.body.status)) {
      const emp = await prisma.user.findUnique({ where: { id: existing.userId }, include: { department: true } });
      if (emp?.email) {
        await queueTemplateEmail({
          eventId: `assignment-review:${updated.id}:${req.body.status}:v${updated.version}`,
          templateKey: req.body.status === 'APPROVED' ? 'ASSIGNMENT_APPROVED' : 'CHANGES_REQUIRED',
          recipient: emp.email,
          recipientName: emp.fullName,
          department: emp.department?.name || null,
          variables: {
            employeeName: emp.fullName,
            department: emp.department?.name || null,
            assignmentName: existing.assignment.title,
            reviewerName: req.user.fullName,
            reviewerFeedback: req.body.feedback,
            assignmentLink: `${env.app.frontendUrl}/tech/assignments`,
          },
        }).catch(() => {});
      }
    }

    res.json({ success: true, data: updated });
  })
);

// ==========================================
// 4. COMPANY PROJECT LIBRARY
// ==========================================
const projectSchema = z.object({
  name: z.string().min(2).max(160),
  category: z.string().min(2).max(100),
  description: z.string().min(5),
  businessReqs: z.string().optional().nullable(),
  techStack: z.array(z.string()).optional().nullable(),
  demoUrl: z.string().url().optional().nullable().or(z.literal('')),
  architecture: z.string().optional().nullable(),
  frontendOverview: z.string().optional().nullable(),
  backendOverview: z.string().optional().nullable(),
  databaseOverview: z.string().optional().nullable(),
  deploymentOverview: z.string().optional().nullable(),
  learningObjectives: z.string().optional().nullable(),
  departmentCode: z.string().default('TECHNOLOGY'),
  isPublished: z.boolean().default(false),
});

router.get(
  '/projects',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'TRAINEE' ? { isPublished: true } : {};
    if (req.query.category) where.category = req.query.category;
    if (req.query.search) where.name = { contains: req.query.search, mode: 'insensitive' };
    const items = await prisma.projectLibraryItem.findMany({ where, orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: items });
  })
);

router.post(
  '/projects',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(projectSchema),
  asyncHandler(async (req, res) => {
    const item = await prisma.projectLibraryItem.create({
      data: { ...req.body, demoUrl: req.body.demoUrl || null },
    });
    res.status(201).json({ success: true, data: item });
  })
);

router.patch(
  '/projects/:id',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(projectSchema.partial()),
  asyncHandler(async (req, res) => {
    const item = await prisma.projectLibraryItem.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json({ success: true, data: item });
  })
);

// ==========================================
// 5. RESOURCE CENTER
// ==========================================
const resourceSchema = z.object({
  title: z.string().min(2).max(160),
  category: z.string().min(2).max(100),
  description: z.string().max(1000).optional().nullable(),
  url: z.string().url().optional().nullable().or(z.literal('')),
  fileUrl: z.string().max(500).optional().nullable(),
  departmentCode: z.string().optional().nullable(),
  specialization: z.enum(SPECIALIZATIONS).optional().nullable(),
  isShared: z.boolean().default(true),
});

router.get(
  '/resources',
  asyncHandler(async (req, res) => {
    const where = {};
    if (req.user.role === 'TRAINEE') {
      where.OR = [
        { isShared: true },
        ...(req.user.department?.code ? [{ departmentCode: req.user.department.code }] : []),
      ];
    }
    if (req.query.category) where.category = req.query.category;
    if (req.query.search) where.title = { contains: req.query.search, mode: 'insensitive' };
    const items = await prisma.resourceItem.findMany({ where, orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: items });
  })
);

router.post(
  '/resources',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(resourceSchema),
  asyncHandler(async (req, res) => {
    const item = await prisma.resourceItem.create({ data: { ...req.body, url: req.body.url || null } });
    res.status(201).json({ success: true, data: item });
  })
);

router.delete(
  '/resources/:id',
  authorize('SUPER_ADMIN', 'HR'),
  asyncHandler(async (req, res) => {
    await prisma.resourceItem.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Resource deleted' });
  })
);

// ==========================================
// 6. SUPPORT TICKETS & THREADED MESSAGES
// ==========================================
const ticketSchema = z.object({
  subject: z.string().min(3).max(160),
  category: z.string().min(2).max(80),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  description: z.string().min(5).max(2000),
});

router.get(
  '/support-tickets',
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'TRAINEE' ? { userId: req.user.id } : {};
    if (req.user.role === 'TRAINER_MANAGER' && req.user.departmentId) {
      where.user = { departmentId: req.user.departmentId };
    }
    const tickets = await prisma.supportTicket.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, fullName: true, employeeCode: true, department: { select: { name: true, code: true } } } },
        messages: { include: { user: { select: { id: true, fullName: true, role: true } } }, orderBy: { createdAt: 'asc' } },
      },
    });
    res.json({ success: true, data: tickets });
  })
);

router.post(
  '/support-tickets',
  validate(ticketSchema),
  asyncHandler(async (req, res) => {
    const ticketCode = `TKT-${Date.now().toString().slice(-6)}`;
    const ticket = await prisma.supportTicket.create({
      data: {
        ...req.body,
        ticketCode,
        userId: req.user.id,
        assignedToId: req.user.trainerId || null,
      },
      include: { messages: true },
    });
    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        title: `New Support Ticket (${ticketCode})`,
        message: `${req.user.fullName}: ${req.body.subject}`,
        type: 'INFO',
        link: '/tech/support',
      });
    }
    res.status(201).json({ success: true, data: ticket });
  })
);

router.post(
  '/support-tickets/:id/messages',
  validate(z.object({ body: z.string().min(1).max(2000) })),
  asyncHandler(async (req, res) => {
    const ticket = await prisma.supportTicket.findUnique({ where: { id: req.params.id } });
    if (!ticket) throw new AppError('Ticket not found', 404);
    if (req.user.role === 'TRAINEE' && ticket.userId !== req.user.id) throw new AppError('Access denied', 403);

    const msg = await prisma.supportTicketMessage.create({
      data: { ticketId: ticket.id, userId: req.user.id, body: req.body.body },
      include: { user: { select: { id: true, fullName: true, role: true } } },
    });

    const recipientId = req.user.id === ticket.userId ? ticket.assignedToId : ticket.userId;
    if (recipientId) {
      await createNotification({
        userId: recipientId,
        title: `Reply on ${ticket.ticketCode}`,
        message: `${req.user.fullName}: ${req.body.body.slice(0, 80)}`,
        type: 'INFO',
        link: '/tech/support',
      });
    }
    res.status(201).json({ success: true, data: msg });
  })
);

router.patch(
  '/support-tickets/:id/status',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(z.object({ status: z.enum(['OPEN', 'IN_PROGRESS', 'WAITING_FOR_EMPLOYEE', 'RESOLVED', 'CLOSED']) })),
  asyncHandler(async (req, res) => {
    const ticket = await prisma.supportTicket.update({ where: { id: req.params.id }, data: { status: req.body.status } });
    res.json({ success: true, data: ticket });
  })
);

// ==========================================
// 7. ANNOUNCEMENTS
// ==========================================
router.get(
  '/announcements',
  asyncHandler(async (req, res) => {
    const where = { isActive: true };
    if (req.user.role === 'TRAINEE') {
      where.OR = [
        { departmentCode: null },
        ...(req.user.department?.code ? [{ departmentCode: req.user.department.code }] : []),
      ];
    }
    const items = await prisma.announcement.findMany({
      where,
      include: { createdBy: { select: { fullName: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    res.json({ success: true, data: items });
  })
);

router.post(
  '/announcements',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(z.object({ title: z.string().min(2).max(160), body: z.string().min(5).max(2000), departmentCode: z.string().optional().nullable() })),
  asyncHandler(async (req, res) => {
    const item = await prisma.announcement.create({ data: { ...req.body, departmentCode: req.body.departmentCode || null, createdById: req.user.id } });
    res.status(201).json({ success: true, data: item });
  })
);

// ==========================================
// 8. CERTIFICATES
// ==========================================
router.get(
  '/certificates/me',
  asyncHandler(async (req, res) => {
    const cert = await prisma.certificate.findUnique({
      where: { userId: req.user.id },
      include: {
        user: { select: { fullName: true, employeeCode: true } },
        approvedBy: { select: { fullName: true, role: true } },
      },
    });
    res.json({ success: true, data: cert });
  })
);

router.post(
  '/certificates/issue/:userId',
  authorize('SUPER_ADMIN', 'HR'),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.params.userId },
      include: { department: true },
    });
    if (!user) throw new AppError('User not found', 404);
    if (user.onboardingStatus !== 'ONBOARDING_APPROVED') {
      throw new AppError('Certificate can only be issued after final onboarding approval', 400);
    }

    const existing = await prisma.certificate.findUnique({ where: { userId: user.id } });
    if (existing && !existing.revokedAt) {
      return res.json({ success: true, data: existing });
    }

    const certCode = `AE-CERT-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const cert = await prisma.certificate.upsert({
      where: { userId: user.id },
      create: {
        certificateCode: certCode,
        userId: user.id,
        approvedById: req.user.id,
        departmentName: user.department?.name || 'General',
        specialization: user.specialization || null,
      },
      update: {
        certificateCode: certCode,
        approvedById: req.user.id,
        departmentName: user.department?.name || 'General',
        specialization: user.specialization || null,
        issuedAt: new Date(),
        revokedAt: null,
        revokeReason: null,
      },
    });

    await createNotification({
      userId: user.id,
      title: 'Certificate Available',
      message: `Your onboarding completion certificate (${cert.certificateCode}) is ready to download.`,
      type: 'ONBOARDING',
      link: '/tech/certificate',
    });

    await queueTemplateEmail({
      eventId: `cert-available:${cert.id}`,
      templateKey: 'CERTIFICATE_AVAILABLE',
      recipient: user.email,
      recipientName: user.fullName,
      department: cert.departmentName,
      variables: {
        employeeName: user.fullName,
        department: cert.departmentName,
        certificateId: cert.certificateCode,
        completionDate: cert.issuedAt,
        certificateLink: `${env.app.frontendUrl}/tech/certificate`,
      },
    }).catch(() => {});

    res.status(201).json({ success: true, data: cert });
  })
);

router.patch(
  '/certificates/:id/revoke',
  authorize('SUPER_ADMIN', 'HR'),
  validate(z.object({ reason: z.string().min(3).max(300) })),
  asyncHandler(async (req, res) => {
    const cert = await prisma.certificate.update({
      where: { id: req.params.id },
      data: { revokedAt: new Date(), revokeReason: req.body.reason },
    });
    res.json({ success: true, data: cert });
  })
);

// ==========================================
// 9. TECHNOLOGY EMPLOYEE DASHBOARD AGGREGATION
// ==========================================
router.get(
  '/tech-dashboard',
  asyncHandler(async (req, res) => {
    const [
      profile,
      setupItems,
      setupProgress,
      modules,
      moduleProgress,
      attempts,
      assignments,
      submissions,
      feedback,
      announcements,
      openTickets,
      certificate,
    ] = await Promise.all([
      prisma.technicalProfile.findUnique({ where: { userId: req.user.id } }),
      prisma.setupChecklistItem.count({ where: { isRequired: true } }),
      prisma.employeeSetupProgress.count({ where: { userId: req.user.id, status: { in: ['COMPLETED', 'VERIFIED'] } } }),
      prisma.trainingModule.count({
        where: {
          status: 'PUBLISHED',
          OR: [{ departmentId: null }, ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : [])],
        },
      }),
      prisma.moduleProgress.count({ where: { userId: req.user.id, completed: true } }),
      prisma.assessmentAttempt.findMany({
        where: { traineeId: req.user.id, status: { in: ['SUBMITTED', 'TIMED_OUT', 'EVALUATED'] } },
        orderBy: { submittedAt: 'desc' },
        take: 5,
        include: { assessment: { select: { title: true, type: true } } },
      }),
      prisma.practicalAssignment.count({
        where: { OR: [{ assignedToId: req.user.id }, { assignedToId: null, departmentCode: req.user.department?.code || 'TECHNOLOGY' }] },
      }),
      prisma.assignmentSubmission.findMany({ where: { userId: req.user.id } }),
      prisma.trainerFeedback.findMany({ where: { traineeId: req.user.id }, include: { trainer: { select: { fullName: true } } }, orderBy: { createdAt: 'desc' }, take: 3 }),
      prisma.announcement.findMany({ where: { isActive: true, OR: [{ departmentCode: null }, { departmentCode: req.user.department?.code || 'TECHNOLOGY' }] }, orderBy: { createdAt: 'desc' }, take: 3 }),
      prisma.supportTicket.count({ where: { userId: req.user.id, status: { in: ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_EMPLOYEE'] } } }),
      prisma.certificate.findUnique({ where: { userId: req.user.id } }),
    ]);

    const profilePct = profile?.completionPercent || 0;
    const setupPct = setupItems > 0 ? Math.min(100, Math.round((setupProgress / setupItems) * 100)) : 0;
    const modPct = modules > 0 ? Math.min(100, Math.round((moduleProgress / modules) * 100)) : 0;
    const passedAssessment = attempts.some((a) => a.passed);
    const approvedAssignments = submissions.filter((s) => s.status === 'APPROVED').length;
    const assignPct = assignments > 0 ? Math.min(100, Math.round((approvedAssignments / assignments) * 100)) : 0;
    const finalApproved = req.user.onboardingStatus === 'ONBOARDING_APPROVED' ? 100 : 0;

    // Weighted Onboarding Completion: Profile 10%, Setup 10%, Learning 35%, Assessment 15%, Assignments 20%, Approval 10%
    const overallProgress = Math.round(
      profilePct * 0.1 + setupPct * 0.1 + modPct * 0.35 + (passedAssessment ? 100 : 0) * 0.15 + assignPct * 0.2 + finalApproved * 0.1
    );

    const bestScore = attempts.length > 0 ? Math.max(...attempts.map((a) => a.score || 0)) : null;

    res.json({
      success: true,
      data: {
        overallProgress,
        profileCompletion: profilePct,
        completedModules: moduleProgress,
        totalModules: modules,
        setupCompleted: setupProgress,
        setupTotal: setupItems,
        bestAssessmentScore: bestScore,
        assignmentsTotal: assignments,
        assignmentsApproved: approvedAssignments,
        pendingTasks: Math.max(0, modules - moduleProgress) + Math.max(0, setupItems - setupProgress) + Math.max(0, assignments - approvedAssignments),
        openTickets,
        hasCertificate: Boolean(certificate && !certificate.revokedAt),
        recentAttempts: attempts,
        recentFeedback: feedback,
        announcements,
      },
    });
  })
);

module.exports = router;
