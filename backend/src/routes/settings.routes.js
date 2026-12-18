const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();
router.use(authenticate);

const settingSchema = z.object({
  key: z.string().min(2).max(80),
  value: z.any(),
  description: z.string().max(300).optional().nullable(),
});

router.get(
  '/',
  authorize('SUPER_ADMIN', 'HR'),
  asyncHandler(async (req, res) => {
    const settings = await prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
    res.json({ success: true, data: settings });
  })
);

router.put(
  '/',
  authorize('SUPER_ADMIN'),
  validate(settingSchema),
  asyncHandler(async (req, res) => {
    const setting = await prisma.platformSetting.upsert({
      where: { key: req.body.key },
      create: req.body,
      update: { value: req.body.value, description: req.body.description },
    });
    res.json({ success: true, data: setting });
  })
);

router.get(
  '/activity-logs',
  authorize('SUPER_ADMIN', 'HR'),
  asyncHandler(async (req, res) => {
    const logs = await prisma.activityLog.findMany({
      include: { user: { select: { fullName: true, email: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: logs });
  })
);

module.exports = router;
