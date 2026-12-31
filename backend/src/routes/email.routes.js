const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const env = require('../config/env');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../utils/errors');
const { listTemplateDefinitions, renderEmailTemplate } = require('../services/emailTemplateService');
const { queueTemplateEmail, deliverJob, isSmtpConfigured } = require('../services/emailQueueService');
const nodemailer = require('nodemailer');

const router = express.Router();
router.use(authenticate);
router.use(authorize('SUPER_ADMIN', 'HR'));

const DEFAULT_EVAL_WEIGHTS = {
  SALESPOINT: {
    'Communication Skills': 20,
    'Product Knowledge': 15,
    'Calling Techniques': 15,
    'Objection Handling': 15,
    'Mock Call Performance': 25,
    'Professional Behaviour': 10,
  },
  CALL_AUDIT: {
    'Call Evaluation Accuracy': 25,
    'Compliance Knowledge': 20,
    'Error Identification': 20,
    'Audit Scorecard Preparation': 15,
    'Feedback Quality': 10,
    Documentation: 10,
  },
  TECHNOLOGY: {
    'Technical Assessment': 20,
    'Practical Assignment': 35,
    'Code Quality': 15,
    'GitHub Collaboration': 10,
    'Problem-Solving Skills': 10,
    Communication: 5,
    'Timely Completion': 5,
  },
};

const SAMPLE_PREVIEW_VARS = {
  companyName: env.app.companyName,
  employeeName: 'Ananya Sharma',
  department: 'Technology',
  specialization: 'Full Stack Developer',
  designation: 'Full Stack Developer',
  managerName: 'Karthik Rao',
  joiningDate: new Date(),
  onboardingDeadline: new Date(Date.now() + 7 * 86400000),
  activationLink: `${env.app.frontendUrl}/login`,
  activationExpiry: new Date(Date.now() + 24 * 3600000),
  dashboardLink: `${env.app.frontendUrl}/dashboard`,
  trainingName: 'Git and GitHub Collaboration',
  trainingLink: `${env.app.frontendUrl}/modules`,
  assessmentName: 'Full Stack Readiness Assessment',
  assessmentLink: `${env.app.frontendUrl}/assessments/final`,
  assessmentScore: 84,
  passingScore: 70,
  maximumMarks: 100,
  attemptNumber: 1,
  remainingAttempts: 1,
  reassessmentDeadline: new Date(Date.now() + 3 * 86400000),
  improvementAreas: ['REST API Validation', 'Database Indexing Basics'],
  assignmentName: 'Employee Management Mini App',
  assignmentLink: `${env.app.frontendUrl}/tech/assignments`,
  reviewerName: 'Karthik Rao',
  reviewerFeedback: 'Clean code structure and responsive layout. Great work on the API integration.',
  submissionDeadline: new Date(Date.now() + 2 * 86400000),
  finalScore: 88,
  completionDate: new Date(),
  certificateId: 'AE-CERT-2026-SAMPLE',
  certificateLink: `${env.app.frontendUrl}/tech/certificate`,
  pendingActivities: ['System Setup Checklist', 'Git & GitHub Collaboration Module'],
};

router.get(
  '/status',
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      data: {
        smtpConfigured: isSmtpConfigured(),
        from: env.smtp.from,
        companyName: env.app.companyName,
        timezone: env.app.timezone,
      },
    });
  })
);

router.get(
  '/templates',
  asyncHandler(async (req, res) => {
    const defs = listTemplateDefinitions();
    const overrides = await prisma.emailTemplate.findMany();
    const map = new Map(overrides.map((o) => [o.key, o]));

    const data = defs.map((d) => {
      const ov = map.get(d.key);
      return {
        ...d,
        subject: ov?.subject || d.defaultSubject,
        heading: ov?.heading || d.defaultHeading,
        ctaLabel: ov?.ctaLabel || d.defaultCta,
        isEnabled: ov ? ov.isEnabled : true,
        isCustomized: Boolean(ov),
      };
    });
    res.json({ success: true, data });
  })
);

router.get(
  '/templates/:key/preview',
  asyncHandler(async (req, res) => {
    const ov = await prisma.emailTemplate.findUnique({ where: { key: req.params.key } }).catch(() => null);
    const rendered = renderEmailTemplate(req.params.key, SAMPLE_PREVIEW_VARS, ov);
    res.json({ success: true, data: rendered });
  })
);

router.put(
  '/templates/:key',
  authorize('SUPER_ADMIN'),
  validate(
    z.object({
      subject: z.string().min(3).max(200),
      heading: z.string().min(2).max(160),
      ctaLabel: z.string().max(80).optional().nullable(),
      isEnabled: z.boolean().default(true),
    })
  ),
  asyncHandler(async (req, res) => {
    const defs = listTemplateDefinitions();
    const def = defs.find((d) => d.key === req.params.key);
    if (!def) throw new AppError('Template not found', 404);

    const saved = await prisma.emailTemplate.upsert({
      where: { key: def.key },
      create: { key: def.key, name: def.name, ...req.body },
      update: req.body,
    });
    res.json({ success: true, data: saved });
  })
);

router.delete(
  '/templates/:key/reset',
  authorize('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    await prisma.emailTemplate.deleteMany({ where: { key: req.params.key } });
    res.json({ success: true, message: 'Template restored to default' });
  })
);

router.post(
  '/templates/:key/test',
  authorize('SUPER_ADMIN', 'HR'),
  validate(z.object({ to: z.string().email() })),
  asyncHandler(async (req, res) => {
    const log = await queueTemplateEmail({
      templateKey: req.params.key,
      recipient: req.body.to,
      recipientName: SAMPLE_PREVIEW_VARS.employeeName,
      department: SAMPLE_PREVIEW_VARS.department,
      variables: { ...SAMPLE_PREVIEW_VARS, employeeName: 'Test Recipient' },
      processNow: true,
    });
    res.json({ success: true, data: log });
  })
);

router.post(
  '/send-custom',
  authorize('SUPER_ADMIN'),
  validate(
    z.object({
      to: z.union([z.string().email(), z.array(z.string().email()).min(1).max(10)]),
      subject: z.string().trim().min(2).max(200),
      text: z.string().trim().min(2).max(20000),
      html: z.string().max(40000).optional(),
      attachments: z
        .array(
          z.object({
            filename: z.string().trim().min(1).max(120),
            content: z.string().min(1).max(1200000),
            contentType: z.string().trim().max(80).optional(),
          })
        )
        .max(6)
        .optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    if (!isSmtpConfigured()) {
      throw new AppError('SMTP is not configured on this server', 503);
    }
    const transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: Number(env.smtp.port || 465),
      secure: Number(env.smtp.port || 465) === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
    const attachments = (req.body.attachments || []).map((a) => ({
      filename: a.filename,
      content: Buffer.from(a.content, 'base64'),
      ...(a.contentType ? { contentType: a.contentType } : {}),
    }));
    const info = await transporter.sendMail({
      from: env.smtp.from || env.smtp.user,
      to: Array.isArray(req.body.to) ? req.body.to.join(', ') : req.body.to,
      subject: req.body.subject,
      text: req.body.text,
      ...(req.body.html ? { html: req.body.html } : {}),
      ...(attachments.length ? { attachments } : {}),
    });
    res.json({ success: true, data: { messageId: info.messageId, accepted: info.accepted, attachmentCount: attachments.length } });
  })
);

router.get(
  '/logs',
  asyncHandler(async (req, res) => {
    const { status, templateKey, search, page = 1, limit = 25 } = req.query;
    const where = {};
    if (status) where.status = status;
    if (templateKey) where.templateKey = templateKey;
    if (search) {
      where.OR = [
        { recipient: { contains: search, mode: 'insensitive' } },
        { subject: { contains: search, mode: 'insensitive' } },
        { recipientName: { contains: search, mode: 'insensitive' } },
      ];
    }
    const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));
    const take = Math.min(100, Number(limit));
    const [logs, total] = await Promise.all([
      prisma.emailLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        select: {
          id: true,
          templateKey: true,
          recipient: true,
          recipientName: true,
          department: true,
          subject: true,
          status: true,
          retryCount: true,
          maxRetries: true,
          lastError: true,
          sentAt: true,
          createdAt: true,
        },
      }),
      prisma.emailLog.count({ where }),
    ]);
    res.json({ success: true, data: logs, pagination: { page: Number(page), limit: take, total, totalPages: Math.ceil(total / take) } });
  })
);

router.post(
  '/logs/:id/retry',
  authorize('SUPER_ADMIN', 'HR'),
  asyncHandler(async (req, res) => {
    const updated = await deliverJob(req.params.id);
    res.json({ success: true, data: updated });
  })
);

// Evaluation Settings (weights must sum to 100%)
router.get(
  '/evaluation-settings',
  asyncHandler(async (req, res) => {
    const rows = await prisma.evaluationSetting.findMany();
    const map = new Map(rows.map((r) => [r.departmentCode, r]));
    const data = Object.keys(DEFAULT_EVAL_WEIGHTS).map((code) => {
      const saved = map.get(code);
      return saved || { departmentCode: code, passingScore: 70, overallPassingScore: 75, maxAttempts: 2, weights: DEFAULT_EVAL_WEIGHTS[code] };
    });
    res.json({ success: true, data });
  })
);

router.put(
  '/evaluation-settings/:departmentCode',
  authorize('SUPER_ADMIN'),
  validate(
    z.object({
      passingScore: z.number().min(1).max(100),
      overallPassingScore: z.number().min(1).max(100),
      maxAttempts: z.number().int().min(1).max(10),
      weights: z.record(z.number().min(0).max(100)),
    })
  ),
  asyncHandler(async (req, res) => {
    const sum = Object.values(req.body.weights).reduce((acc, v) => acc + Number(v), 0);
    if (Math.round(sum) !== 100) {
      throw new AppError(`Evaluation criteria weights must total 100% (currently ${sum}%)`, 422);
    }
    const saved = await prisma.evaluationSetting.upsert({
      where: { departmentCode: req.params.departmentCode },
      create: { departmentCode: req.params.departmentCode, ...req.body },
      update: req.body,
    });
    res.json({ success: true, data: saved });
  })
);

module.exports = router;
