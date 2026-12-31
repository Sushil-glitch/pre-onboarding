const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { AppError, asyncHandler } = require('../utils/errors');
const { logActivity } = require('../utils/audit');

const router = express.Router();
router.use(authenticate);

const folderSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().max(1000).optional().nullable(),
  color: z.string().max(40).optional().nullable(),
  parentId: z.string().optional().nullable(),
  orderIndex: z.number().int().min(0).optional().default(0),
});

const fileSchema = z.object({
  folderId: z.string().min(1),
  title: z.string().trim().min(1).max(240),
  description: z.string().max(2000).optional().nullable(),
  type: z.enum(['PDF', 'VIDEO', 'NOTE', 'IMAGE', 'AUDIO', 'LINK']).optional().default('PDF'),
  fileUrl: z.string().trim().min(1).max(1500),
  fileSize: z.number().int().min(0).optional().default(0),
  taskText: z.string().max(3000).optional().nullable(),
  isPublished: z.boolean().optional().default(true),
});

const updateFileSchema = z.object({
  folderId: z.string().min(1).optional(),
  title: z.string().trim().min(1).max(240).optional(),
  description: z.string().max(2000).optional().nullable(),
  type: z.enum(['PDF', 'VIDEO', 'NOTE', 'IMAGE', 'AUDIO', 'LINK']).optional(),
  fileUrl: z.string().trim().min(1).max(1500).optional(),
  fileSize: z.number().int().min(0).optional(),
  taskText: z.string().max(3000).optional().nullable(),
  isPublished: z.boolean().optional(),
});

// Upload a PDF/media file directly for adding or replacing library items
router.post(
  '/upload',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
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

// Full folder list with direct + recursive file counts
router.get(
  '/folders',
  asyncHandler(async (req, res) => {
    const folders = await prisma.libraryFolder.findMany({
      orderBy: [{ orderIndex: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { files: true, children: true } } },
    });

    const byId = new Map(folders.map((f) => [f.id, { ...f, totalFileCount: f._count.files }]));
    const childrenMap = new Map();
    for (const f of folders) {
      if (f.parentId) {
        if (!childrenMap.has(f.parentId)) childrenMap.set(f.parentId, []);
        childrenMap.get(f.parentId).push(f.id);
      }
    }
    const calcTotal = (id, seen = new Set()) => {
      if (seen.has(id)) return 0;
      seen.add(id);
      const node = byId.get(id);
      if (!node) return 0;
      let total = node._count.files;
      for (const cid of childrenMap.get(id) || []) total += calcTotal(cid, seen);
      return total;
    };

    const enriched = folders.map((f) => ({
      id: f.id,
      name: f.name,
      description: f.description,
      color: f.color,
      parentId: f.parentId,
      orderIndex: f.orderIndex,
      directFileCount: f._count.files,
      childFolderCount: f._count.children,
      totalFileCount: calcTotal(f.id),
    }));

    const totalFiles = await prisma.libraryFile.count({
      where: req.user.role === 'TRAINEE' ? { isPublished: true } : {},
    });

    res.json({ success: true, data: { folders: enriched, totalFiles } });
  })
);

// Paginated, searchable, filterable files (includes descendants when folderId is given)
router.get(
  '/files',
  asyncHandler(async (req, res) => {
    const { folderId, type, search, page = 1, limit = 30 } = req.query;
    const where = {};

    if (req.user.role === 'TRAINEE') {
      where.isPublished = true;
    }

    if (folderId && folderId !== 'ALL') {
      const allFolders = await prisma.libraryFolder.findMany({ select: { id: true, parentId: true } });
      const ids = new Set([String(folderId)]);
      let added = true;
      while (added) {
        added = false;
        for (const f of allFolders) {
          if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
            ids.add(f.id);
            added = true;
          }
        }
      }
      where.folderId = { in: Array.from(ids) };
    }

    if (type && type !== 'ALL') {
      where.type = String(type).toUpperCase();
    }

    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { folder: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const take = Math.min(100, Math.max(1, Number(limit) || 30));
    const currentPage = Math.max(1, Number(page) || 1);
    const skip = (currentPage - 1) * take;

    const [files, total] = await Promise.all([
      prisma.libraryFile.findMany({
        where,
        include: { folder: { select: { id: true, name: true, parentId: true } } },
        orderBy: [{ orderIndex: 'asc' }, { updatedAt: 'desc' }],
        skip,
        take,
      }),
      prisma.libraryFile.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        files,
        pagination: {
          page: currentPage,
          limit: take,
          total,
          pages: Math.max(1, Math.ceil(total / take)),
        },
      },
    });
  })
);

// Create folder (Admin / HR / Manager)
router.post(
  '/folders',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(folderSchema),
  asyncHandler(async (req, res) => {
    const folder = await prisma.libraryFolder.create({ data: req.body });
    await logActivity({ userId: req.user.id, action: 'LIBRARY_FOLDER_CREATED', entityType: 'LibraryFolder', entityId: folder.id });
    res.status(201).json({ success: true, data: folder });
  })
);

// Add new file/PDF entry
router.post(
  '/files',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(fileSchema),
  asyncHandler(async (req, res) => {
    const folder = await prisma.libraryFolder.findUnique({ where: { id: req.body.folderId } });
    if (!folder) throw new AppError('Target folder not found', 404);
    const file = await prisma.libraryFile.create({
      data: { ...req.body, updatedById: req.user.id },
      include: { folder: { select: { id: true, name: true } } },
    });
    await logActivity({ userId: req.user.id, action: 'LIBRARY_FILE_CREATED', entityType: 'LibraryFile', entityId: file.id });
    res.status(201).json({ success: true, data: file });
  })
);

// Update / replace PDF or file URL (increments version safely)
router.patch(
  '/files/:id',
  authorize('SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'),
  validate(updateFileSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.libraryFile.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new AppError('Library file not found', 404);
    const urlChanged = req.body.fileUrl && req.body.fileUrl !== existing.fileUrl;
    const updated = await prisma.libraryFile.update({
      where: { id: existing.id },
      data: {
        ...req.body,
        updatedById: req.user.id,
        ...(urlChanged ? { version: { increment: 1 } } : {}),
      },
      include: { folder: { select: { id: true, name: true } } },
    });
    await logActivity({
      userId: req.user.id,
      action: urlChanged ? 'LIBRARY_FILE_REPLACED' : 'LIBRARY_FILE_UPDATED',
      entityType: 'LibraryFile',
      entityId: updated.id,
      metadata: { title: updated.title, version: updated.version },
    });
    res.json({ success: true, data: updated });
  })
);

// Delete file (Super Admin / HR)
router.delete(
  '/files/:id',
  authorize('SUPER_ADMIN', 'HR'),
  asyncHandler(async (req, res) => {
    await prisma.libraryFile.delete({ where: { id: req.params.id } });
    await logActivity({ userId: req.user.id, action: 'LIBRARY_FILE_DELETED', entityType: 'LibraryFile', entityId: req.params.id });
    res.json({ success: true, message: 'File deleted from library' });
  })
);

module.exports = router;
