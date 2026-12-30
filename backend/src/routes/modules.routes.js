const express = require('express');
const fs = require('fs');
const zlib = require('zlib');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');
const { recordStatusChange } = require('../utils/audit');
const { generateModulePdfBuffer } = require('../utils/modulePdf');

function extractTextFromPdfBuffer(buffer) {
  const raw = buffer.toString('latin1');
  const chunks = [];
  // Extract uncompressed text operators (...) Tj / TJ
  const tjMatches = raw.match(/\(([^()\\]{3,200})\)\s*Tj/g) || [];
  for (const m of tjMatches) {
    chunks.push(m.replace(/\)\s*Tj$/, '').slice(1));
  }
  // Try inflating FlateDecode streams for readable text
  const streamRegex = /stream[\r\n]+([\s\S]*?)[\r\n]+endstream/g;
  let match;
  while ((match = streamRegex.exec(raw)) !== null) {
    try {
      const inflated = zlib.inflateSync(Buffer.from(match[1], 'latin1')).toString('utf8');
      const inner = inflated.match(/\(([^()\\]{2,200})\)/g) || [];
      for (const s of inner) {
        const clean = s.slice(1, -1).replace(/[^\x20-\x7E\n]/g, ' ').trim();
        if (clean.length > 2) chunks.push(clean);
      }
    } catch {
      // ignore non-flate streams
    }
  }
  const text = chunks.join(' ').replace(/\s+/g, ' ').trim();
  return text || 'Imported PDF document content. Review and verify before publishing.';
}

async function fetchWebsiteText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'OnboardPro-Importer/1.0' } });
  if (!res.ok) throw new AppError(`Failed to fetch website (${res.status})`, 400);
  const html = await res.text();
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : new URL(url).hostname;
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 6000);
  return { title, content: cleaned || `Imported resource from ${url}` };
}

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

// Downloadable offline PDF chapter for every training module (RBAC department-scoped)
router.get(
  '/:id/pdf',
  asyncHandler(async (req, res) => {
    const mod = await prisma.trainingModule.findUnique({
      where: { id: req.params.id },
      include: { department: { select: { id: true, name: true, code: true } } },
    });
    if (!mod) throw new AppError('Training module not found', 404);
    if (
      req.user.role === 'TRAINEE' &&
      mod.departmentId &&
      req.user.departmentId &&
      mod.departmentId !== req.user.departmentId
    ) {
      throw new AppError('Access restricted to your assigned department modules', 403);
    }

    const pdfBuffer = generateModulePdfBuffer(mod);
    const safeName = mod.title
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 60) || 'module';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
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

    if (mod.status === 'PUBLISHED') {
      const targetTrainees = await prisma.user.findMany({
        where: {
          role: 'TRAINEE',
          accountStatus: 'ACTIVE',
          ...(mod.departmentId ? { departmentId: mod.departmentId } : {}),
        },
        select: { id: true },
      });
      await Promise.all(
        targetTrainees.map((t) =>
          createNotification({
            userId: t.id,
            title: 'New Training Module Uploaded',
            message: `${req.user.fullName} uploaded "${mod.title}". Open Training Modules to start.`,
            type: 'TRAINING',
            link: '/modules',
            sendEmail: true,
          })
        )
      );
    }

    res.status(201).json({ success: true, data: mod });
  })
);

router.patch(
  '/:id',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(moduleSchema.partial()),
  asyncHandler(async (req, res) => {
    const { materials, ...moduleData } = req.body;
    const existing = await prisma.trainingModule.findUnique({
      where: { id: req.params.id },
      include: { assignments: true },
    });
    if (!existing) throw new AppError('Training module not found', 404);

    const mod = await prisma.trainingModule.update({
      where: { id: req.params.id },
      data: moduleData,
      include: { materials: true },
    });

    if (existing.status === 'DRAFT' && moduleData.status === 'PUBLISHED') {
      for (const a of existing.assignments) {
        await createNotification({
          userId: a.traineeId,
          title: 'Training Module Approved & Published',
          message: `Manager approved "${mod.title}". It is now ready in your Training Modules.`,
          type: 'TRAINING',
          link: '/modules',
        });
      }
    }

    res.json({ success: true, data: mod });
  })
);

// Bulk import from 1 PDF/Text/CSV file and/or Website URL -> creates DRAFT module + optional draft assignment
router.post(
  '/bulk-import',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const { websiteUrl, departmentId, traineeId, title: customTitle } = req.body;
    if (!req.file && !websiteUrl) {
      throw new AppError('Provide at least one PDF/text file or a website URL', 400);
    }

    const parts = [];
    const materials = [];
    let derivedTitle = customTitle?.trim() || '';

    if (req.file) {
      const buf = fs.readFileSync(req.file.path);
      const isPdf = req.file.originalname.toLowerCase().endsWith('.pdf');
      const extracted = isPdf ? extractTextFromPdfBuffer(buf) : buf.toString('utf8').slice(0, 6000);
      if (!derivedTitle) derivedTitle = req.file.originalname.replace(/\.[^.]+$/, '');
      parts.push(`[Document: ${req.file.originalname}]\n${extracted}`);
      materials.push({
        title: req.file.originalname,
        type: isPdf ? 'PDF' : 'SOP',
        url: `/uploads/${req.file.filename}`,
        contentText: extracted.slice(0, 1000),
        orderIndex: materials.length + 1,
      });
    }

    if (websiteUrl) {
      const web = await fetchWebsiteText(websiteUrl);
      if (!derivedTitle) derivedTitle = web.title;
      parts.push(`[Website: ${websiteUrl}]\n${web.content}`);
      materials.push({
        title: web.title,
        type: 'EXTERNAL_LINK',
        url: websiteUrl,
        contentText: web.content.slice(0, 1000),
        orderIndex: materials.length + 1,
      });
    }

    const combinedContent = parts.join('\n\n');
    const mod = await prisma.trainingModule.create({
      data: {
        title: derivedTitle || 'Imported Training Draft',
        description: `Auto-drafted from ${[req.file ? 'PDF/File' : null, websiteUrl ? 'Website' : null].filter(Boolean).join(' & ')}. Pending manager verification.`,
        content: combinedContent,
        durationMinutes: 30,
        status: 'DRAFT',
        departmentId: departmentId || null,
        createdById: req.user.id,
        materials: { create: materials },
      },
      include: { materials: true, department: { select: { id: true, name: true, code: true } } },
    });

    if (traineeId) {
      await prisma.trainingAssignment.upsert({
        where: { moduleId_traineeId: { moduleId: mod.id, traineeId } },
        create: { moduleId: mod.id, traineeId, isMandatory: true },
        update: {},
      });
    }

    res.status(201).json({ success: true, data: mod });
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
      sendEmail: true,
    });

    res.status(201).json({ success: true, data: assignment });
  })
);

router.delete(
  '/:id',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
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
      await prisma.$transaction([
        prisma.user.update({
          where: { id: req.user.id },
          data: { onboardingStatus: 'TRAINING_IN_PROGRESS' },
        }),
        prisma.statusHistory.create({
          data: {
            userId: req.user.id,
            changedById: req.user.id,
            fromStatus: 'NOT_STARTED',
            toStatus: 'TRAINING_IN_PROGRESS',
            reason: `Started/completed module "${mod.title}"`,
          },
        }),
      ]);
    }

    if (isCompleted && req.user.role === 'TRAINEE' && req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        title: 'Training Module Completed',
        message: `${req.user.fullName} completed "${mod.title}".`,
        type: 'TRAINING',
        link: '/employees',
        sendEmail: true,
      });
    }

    res.json({ success: true, data: progress });
  })
);

module.exports = router;
