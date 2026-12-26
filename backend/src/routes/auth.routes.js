const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../config/prisma');
const env = require('../config/env');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');
const { AppError, asyncHandler } = require('../utils/errors');
const { logActivity } = require('../utils/audit');
const { sendEmail } = require('../utils/notifications');

const router = express.Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(6),
});

const forgotSchema = z.object({ email: z.string().email() });
const resetSchema = z.object({ token: z.string().min(10), newPassword: z.string().min(6) });

function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

async function issueRefreshToken(userId, res) {
  const rawToken = crypto.randomBytes(40).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: { tokenHash: hashToken(rawToken), userId, expiresAt },
  });
  res.cookie('refreshToken', rawToken, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
  return rawToken;
}

router.post(
  '/login',
  loginLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { department: { select: { id: true, name: true, code: true } } },
    });

    if (!user) throw new AppError('Invalid email or password', 401);
    if (user.accountStatus === 'INACTIVE') throw new AppError('Your account has been deactivated', 403);
    if (user.accountStatus === 'SUSPENDED') throw new AppError('Your account has been suspended. Contact your administrator.', 403);
    if (user.accountStatus === 'INVITED') throw new AppError('Please accept your invitation and set your password first.', 403);

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new AppError('Invalid email or password', 401);

    await prisma.user.update({ where: { id: user.id }, data: { lastActivityAt: new Date() } }).catch(() => {});
    const token = signAccessToken(user);
    await issueRefreshToken(user.id, res);
    await logActivity({ userId: user.id, action: 'USER_LOGIN', ipAddress: req.ip });

    const { passwordHash, resetToken, resetTokenExpiresAt, ...safeUser } = user;
    res.json({ success: true, data: { token, user: safeUser } });
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const rawToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!rawToken) throw new AppError('Refresh token required', 401);

    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new AppError('Invalid or expired refresh token', 401);
    }
    if (stored.user.accountStatus !== 'ACTIVE') {
      throw new AppError('Account is not active', 403);
    }

    // Rotate refresh token
    await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    await issueRefreshToken(stored.userId, res);
    const token = signAccessToken(stored.user);

    res.json({ success: true, data: { token } });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawToken = req.cookies?.refreshToken;
    if (rawToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(rawToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.clearCookie('refreshToken', { path: '/api/v1/auth' });
    res.json({ success: true, message: 'Logged out successfully' });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        employeeCode: true,
        fullName: true,
        email: true,
        role: true,
        accountStatus: true,
        mustChangePassword: true,
        phone: true,
        joiningDate: true,
        onboardingStartDate: true,
        trainingDeadline: true,
        specialization: true,
        reportingManager: true,
        departmentId: true,
        department: { select: { id: true, name: true, code: true } },
        trainerId: true,
        trainer: { select: { id: true, fullName: true, email: true } },
        onboardingStatus: true,
        onboardingNotes: true,
        approvedAt: true,
        createdAt: true,
      },
    });
    res.json({ success: true, data: user });
  })
);

router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new AppError('Current password is incorrect', 400);

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: req.user.id },
      data: { passwordHash, mustChangePassword: false },
    });
    await logActivity({ userId: req.user.id, action: 'PASSWORD_CHANGED', ipAddress: req.ip });
    res.json({ success: true, message: 'Password updated successfully' });
  })
);

router.post(
  '/forgot-password',
  loginLimiter,
  validate(forgotSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { email: req.body.email.toLowerCase() } });
    if (user) {
      const rawReset = crypto.randomBytes(24).toString('hex');
      await prisma.user.update({
        where: { id: user.id },
        data: { resetToken: hashToken(rawReset), resetTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      });
      await sendEmail({
        to: user.email,
        subject: '[OnboardPro] Password Reset Token',
        text: `Use this password reset token within 1 hour: ${rawReset}`,
      });
    }
    res.json({ success: true, message: 'If an account exists, password reset instructions have been issued.' });
  })
);

router.post(
  '/reset-password',
  validate(resetSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findFirst({
      where: {
        resetToken: hashToken(req.body.token),
        resetTokenExpiresAt: { gt: new Date() },
      },
    });
    if (!user) throw new AppError('Invalid or expired reset token', 400);

    const passwordHash = await bcrypt.hash(req.body.newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, resetToken: null, resetTokenExpiresAt: null, mustChangePassword: false },
    });
    await prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    res.json({ success: true, message: 'Password reset successful' });
  })
);

const acceptInviteSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(6),
});

router.post(
  '/accept-invite',
  loginLimiter,
  validate(acceptInviteSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findFirst({
      where: {
        inviteToken: hashToken(req.body.token),
        inviteTokenExpiresAt: { gt: new Date() },
        accountStatus: 'INVITED',
      },
    });
    if (!user) throw new AppError('Invalid or expired invitation link', 400);

    const passwordHash = await bcrypt.hash(req.body.password, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        accountStatus: 'ACTIVE',
        inviteToken: null,
        inviteTokenExpiresAt: null,
        mustChangePassword: false,
      },
    });
    await logActivity({ userId: user.id, action: 'INVITE_ACCEPTED', ipAddress: req.ip });
    res.json({ success: true, message: 'Account activated! You can now sign in.' });
  })
);

module.exports = router;
