const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { upload } = require('../middleware/upload');
const { AppError, asyncHandler } = require('../utils/errors');
const { logActivity } = require('../utils/audit');
const { createNotification } = require('../utils/notifications');
const { generateClientReply, scorePitchAttempt, getLlmConfig } = require('../services/aiPitchService');

const router = express.Router();

const STAFF_ROLES = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'];

const replySchema = z.object({
  scenarioId: z.string().min(1),
  transcript: z
    .array(
      z.object({
        speaker: z.enum(['trainee', 'client']),
        text: z.string(),
        timestampSec: z.number().optional(),
      })
    )
    .default([]),
  traineeMessage: z.string().min(1).max(2000),
});

const attemptSchema = z.object({
  scenarioId: z.string().min(1),
  traineeSkillLevel: z.enum(['fresher_bde', 'experienced_sales', 'field_rep']).optional().default('fresher_bde'),
  audioUrl: z.string().max(1000).nullable().optional(),
  durationSeconds: z.number().int().min(0).max(3600).default(0),
  transcript: z
    .array(
      z.object({
        speaker: z.enum(['trainee', 'client']),
        text: z.string(),
        timestampSec: z.number().optional(),
      })
    )
    .min(1),
});

const reviewSchema = z.object({
  trainerScore: z.number().min(0).max(100),
  trainerFeedback: z.string().max(2000).optional(),
});

const workbookLogSchema = z.object({
  sandboxLeadId: z.string().min(1),
  outcome: z.enum(['POSITIVE', 'REQUIREMENT_CAPTURED', 'NOT_INTERESTED', 'CALLBACK', 'RUDE_NO_ANSWER']),
  notes: z.string().max(3000).optional().default(''),
  recordingUrl: z.string().max(1000).nullable().optional(),
  screenshotUrls: z.array(z.string().max(1000)).max(5).optional().default([]),
});

// Status endpoint so UI can show whether external LLM or smart rule engine is active
router.get(
  '/engine-status',
  authenticate,
  (req, res) => {
    const llm = getLlmConfig();
    res.json({
      success: true,
      data: {
        provider: llm ? llm.provider : 'rule_based',
        model: llm ? llm.model : 'SOP-Aware Persona Engine',
        sandboxIsolated: true,
      },
    });
  }
);

// Trainee-safe upload endpoint for mock call recordings (.webm/.mp3/.wav) and screenshot proofs
router.post(
  '/upload',
  authenticate,
  upload.single('file'),
  (req, res) => {
    if (!req.file) throw new AppError('No file uploaded', 400);
    res.status(201).json({
      success: true,
      data: {
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        url: `/uploads/${req.file.filename}`,
      },
    });
  }
);

// List Pitch Scenarios (optionally filtered by brand)
router.get(
  '/scenarios',
  authenticate,
  asyncHandler(async (req, res) => {
    const where = { isActive: true, isPractice: true };
    if (req.query.brand && ['TALENTY', 'DIGITAL_FOOTPRINT', 'RENOVATE_AI', 'SCALEWISE_PRO'].includes(req.query.brand)) {
      where.brand = req.query.brand;
    }
    const scenarios = await prisma.pitchScenario.findMany({
      where,
      orderBy: [{ brand: 'asc' }, { personaState: 'asc' }],
    });
    res.json({ success: true, data: scenarios });
  })
);

// Live AI Client Persona Reply (Voice or Text loop)
router.post(
  '/reply',
  authenticate,
  validate(replySchema),
  asyncHandler(async (req, res) => {
    const scenario = await prisma.pitchScenario.findUnique({ where: { id: req.body.scenarioId } });
    if (!scenario) throw new AppError('Pitch scenario not found', 404);

    const { reply, mode } = await generateClientReply({
      scenario,
      transcript: req.body.transcript,
      traineeMessage: req.body.traineeMessage,
    });
    res.json({ success: true, data: { reply, mode } });
  })
);

// Save completed Mock Pitch Attempt + run skill-based AI auto-scoring
router.post(
  '/attempts',
  authenticate,
  validate(attemptSchema),
  asyncHandler(async (req, res) => {
    const scenario = await prisma.pitchScenario.findUnique({ where: { id: req.body.scenarioId } });
    if (!scenario) throw new AppError('Pitch scenario not found', 404);

    const scoreResult = await scorePitchAttempt({
      scenario,
      transcript: req.body.transcript,
      traineeSkillLevel: req.body.traineeSkillLevel,
    });

    const attempt = await prisma.pitchAttempt.create({
      data: {
        scenarioId: scenario.id,
        traineeId: req.user.id,
        traineeSkillLevel: req.body.traineeSkillLevel || 'fresher_bde',
        audioUrl: req.body.audioUrl || null,
        durationSeconds: req.body.durationSeconds || 0,
        transcriptJson: req.body.transcript,
        autoScore: scoreResult.autoScore,
        branchScore: scoreResult.branchScore,
        aiFeedback: scoreResult.aiFeedback,
        scoringMode: scoreResult.scoringMode,
        isPractice: true,
        auditFeedback: {
          create: scoreResult.auditFeedback,
        },
      },
      include: {
        scenario: { select: { id: true, title: true, brand: true, personaState: true, personaLabel: true } },
        trainee: { select: { id: true, fullName: true, email: true, employeeCode: true } },
        auditFeedback: true,
      },
    });

    await logActivity({
      userId: req.user.id,
      action: 'PITCH_ATTEMPT_SUBMITTED',
      entityType: 'PitchAttempt',
      entityId: attempt.id,
      metadata: { brand: scenario.brand, personaState: scenario.personaState, autoScore: scoreResult.autoScore },
      ipAddress: req.ip,
    });

    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        type: 'TRAINING',
        title: 'New Pitching Practice Attempt',
        message: `${req.user.fullName} completed "${scenario.title}" (AI Score: ${scoreResult.autoScore}/100).`,
        link: '/pitching-practice',
        sendEmail: true,
      });
    }

    res.status(201).json({ success: true, data: attempt });
  })
);

// List Pitch Attempts (trainee sees own; staff sees all)
router.get(
  '/attempts',
  authenticate,
  asyncHandler(async (req, res) => {
    const where = { isPractice: true };
    if (!STAFF_ROLES.includes(req.user.role)) {
      where.traineeId = req.user.id;
    } else if (req.user.role === 'TRAINER_MANAGER') {
      where.trainee = {
        OR: [
          { trainerId: req.user.id },
          ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
        ],
      };
      if (req.query.traineeId) where.traineeId = String(req.query.traineeId);
    } else if (req.query.traineeId) {
      where.traineeId = String(req.query.traineeId);
    }

    const attempts = await prisma.pitchAttempt.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        scenario: { select: { id: true, title: true, brand: true, personaState: true, personaLabel: true } },
        trainee: { select: { id: true, fullName: true, email: true, employeeCode: true } },
        reviewedBy: { select: { id: true, fullName: true } },
        auditFeedback: true,
      },
    });
    res.json({ success: true, data: attempts });
  })
);

// Manager / Trainer review layer for PitchAttempt
router.patch(
  '/attempts/:id/review',
  authenticate,
  authorize(...STAFF_ROLES),
  validate(reviewSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.pitchAttempt.findUnique({
      where: { id: req.params.id },
      include: {
        scenario: { select: { title: true } },
        trainee: { select: { id: true, trainerId: true, departmentId: true } },
      },
    });
    if (!existing) throw new AppError('Pitch attempt not found', 404);
    if (
      req.user.role === 'TRAINER_MANAGER' &&
      existing.trainee?.trainerId !== req.user.id &&
      (!req.user.departmentId || existing.trainee?.departmentId !== req.user.departmentId)
    ) {
      throw new AppError('Insufficient permissions to review this trainee pitch attempt', 403);
    }

    const updated = await prisma.pitchAttempt.update({
      where: { id: existing.id },
      data: {
        trainerScore: req.body.trainerScore,
        trainerFeedback: req.body.trainerFeedback || '',
        reviewedById: req.user.id,
        reviewedAt: new Date(),
      },
      include: {
        scenario: { select: { id: true, title: true, brand: true, personaState: true, personaLabel: true } },
        trainee: { select: { id: true, fullName: true, email: true, employeeCode: true } },
        reviewedBy: { select: { id: true, fullName: true } },
        auditFeedback: true,
      },
    });

    await createNotification({
      userId: existing.traineeId,
      type: 'FEEDBACK',
      title: 'Pitching Practice Reviewed',
      message: `${req.user.fullName} reviewed "${existing.scenario.title}" (Trainer Score: ${req.body.trainerScore}/100).`,
      link: '/pitching-practice',
      sendEmail: true,
    });

    res.json({ success: true, data: updated });
  })
);

// Dummy Leads Sandbox (strictly isolated with isPractice: true)
router.get(
  '/sandbox-leads',
  authenticate,
  asyncHandler(async (req, res) => {
    const where = { isPractice: true };
    if (req.query.sector && req.query.sector !== 'ALL') {
      where.sector = String(req.query.sector);
    }
    const leads = await prisma.sandboxLead.findMany({
      where,
      orderBy: [{ sector: 'asc' }, { companyName: 'asc' }],
      include: {
        logs: {
          where: STAFF_ROLES.includes(req.user.role)
            ? { isPractice: true }
            : { isPractice: true, traineeId: req.user.id },
          orderBy: { submittedAt: 'desc' },
          take: 3,
          include: { trainee: { select: { id: true, fullName: true } } },
        },
      },
    });

    const allSectors = await prisma.sandboxLead.findMany({
      where: { isPractice: true },
      distinct: ['sector'],
      select: { sector: true },
      orderBy: { sector: 'asc' },
    });

    res.json({
      success: true,
      data: {
        leads,
        sectors: allSectors.map((s) => s.sector),
      },
    });
  })
);

// Create Workbook Practice Log (isolated practice staging table)
router.post(
  '/workbook-logs',
  authenticate,
  validate(workbookLogSchema),
  asyncHandler(async (req, res) => {
    const lead = await prisma.sandboxLead.findUnique({ where: { id: req.body.sandboxLeadId } });
    if (!lead || !lead.isPractice) throw new AppError('Sandbox lead not found', 404);

    const log = await prisma.workbookPracticeLog.create({
      data: {
        traineeId: req.user.id,
        sandboxLeadId: lead.id,
        outcome: req.body.outcome,
        notes: req.body.notes || '',
        recordingUrl: req.body.recordingUrl || null,
        screenshotUrls: req.body.screenshotUrls || [],
        isPractice: true,
      },
      include: {
        sandboxLead: { select: { id: true, companyName: true, sector: true, phoneNumber: true, location: true } },
        trainee: { select: { id: true, fullName: true, employeeCode: true } },
      },
    });

    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        type: 'TRAINING',
        title: 'New Workbook Practice Log',
        message: `${req.user.fullName} logged a practice call for "${lead.companyName}" (${req.body.outcome.replace(/_/g, ' ')}).`,
        link: '/pitching-practice',
        sendEmail: true,
      });
    }

    res.status(201).json({ success: true, data: log });
  })
);

// List Workbook Practice Logs
router.get(
  '/workbook-logs',
  authenticate,
  asyncHandler(async (req, res) => {
    const where = { isPractice: true };
    if (!STAFF_ROLES.includes(req.user.role)) {
      where.traineeId = req.user.id;
    } else if (req.user.role === 'TRAINER_MANAGER') {
      where.trainee = {
        OR: [
          { trainerId: req.user.id },
          ...(req.user.departmentId ? [{ departmentId: req.user.departmentId }] : []),
        ],
      };
      if (req.query.traineeId) where.traineeId = String(req.query.traineeId);
    } else if (req.query.traineeId) {
      where.traineeId = String(req.query.traineeId);
    }

    const logs = await prisma.workbookPracticeLog.findMany({
      where,
      orderBy: { submittedAt: 'desc' },
      take: 100,
      include: {
        sandboxLead: { select: { id: true, companyName: true, sector: true, phoneNumber: true, location: true, source: true } },
        trainee: { select: { id: true, fullName: true, employeeCode: true } },
      },
    });
    res.json({ success: true, data: logs });
  })
);

// AI-assisted report/note improver (preserves original notes, never invents facts/scores/dates)
const improveNotesSchema = z.object({
  notes: z.string().trim().min(5).max(5000),
  mode: z.enum(['improve', 'draft_from_audit']).optional().default('improve'),
});

router.post(
  '/improve-notes',
  authenticate,
  validate(improveNotesSchema),
  asyncHandler(async (req, res) => {
    const originalNotes = req.body.notes.trim();
    const llm = getLlmConfig();
    if (!llm) {
      return res.json({
        success: true,
        data: {
          mode: 'manual_fallback',
          originalNotes,
          improvedNotes: originalNotes,
          warning: 'AI assistant unavailable — your original notes are preserved for manual submission.',
        },
      });
    }

    try {
      const systemPrompt =
        req.body.mode === 'draft_from_audit'
          ? 'You are a corporate QA assistant. Convert the provided factual audit notes into a clear, concise summary. NEVER invent call details, names, scores, or dates. Flag any missing facts explicitly.'
          : 'You are a corporate writing assistant. Rewrite the provided notes for clarity, grammar, and professionalism. Keep all scores, dates, and facts identical. NEVER invent new call details. Flag missing facts if unclear.';

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const endpoint =
        llm.provider === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';

      const resp = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llm.apiKey}`,
        },
        body: JSON.stringify({
          model: llm.model,
          temperature: 0.2,
          max_tokens: 600,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: originalNotes },
          ],
        }),
      });
      clearTimeout(timer);

      if (!resp.ok) throw new Error(`LLM HTTP ${resp.status}`);
      const json = await resp.json();
      const improved = json.choices?.[0]?.message?.content?.trim();
      if (!improved) throw new Error('Empty LLM response');

      res.json({
        success: true,
        data: {
          mode: llm.provider,
          originalNotes,
          improvedNotes: improved,
        },
      });
    } catch {
      res.json({
        success: true,
        data: {
          mode: 'manual_fallback',
          originalNotes,
          improvedNotes: originalNotes,
          warning: 'AI assistant temporarily unavailable — your original notes are preserved for manual submission.',
        },
      });
    }
  })
);

module.exports = router;
