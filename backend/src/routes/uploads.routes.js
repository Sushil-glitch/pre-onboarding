const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { AppError } = require('../utils/errors');

const router = express.Router();

router.post(
  '/',
  authenticate,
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

module.exports = router;
