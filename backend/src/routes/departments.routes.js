const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

const departmentSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(30).toUpperCase(),
  description: z.string().max(500).optional().nullable(),
});

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const departments = await prisma.department.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            users: true,
            trainingModules: true,
            assessments: true,
            callAuditScenarios: true,
            mockSalesScenarios: true,
          },
        },
      },
    });
    res.json({ success: true, data: departments });
  })
);

router.post(
  '/',
  authorize('SUPER_ADMIN', 'HR'),
  validate(departmentSchema),
  asyncHandler(async (req, res) => {
    const department = await prisma.department.create({ data: req.body });
    res.status(201).json({ success: true, data: department });
  })
);

router.patch(
  '/:id',
  authorize('SUPER_ADMIN', 'HR'),
  validate(departmentSchema.partial()),
  asyncHandler(async (req, res) => {
    const department = await prisma.department.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json({ success: true, data: department });
  })
);

router.delete(
  '/:id',
  authorize('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    await prisma.department.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Department deleted' });
  })
);

module.exports = router;
