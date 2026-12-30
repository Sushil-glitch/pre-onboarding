const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../config/prisma');
const env = require('../config/env');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');
const { AppError, asyncHandler } = require('../utils/errors');
const { logActivity } = require('../utils/audit');
const { sendEmail, createNotification } = require('../utils/notifications');
const { getDashboardPathForUser } = require('../utils/roleTrack');

const router = express.Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const COMPANY_EMAIL_REGEX = /^[a-z0-9]+([._-][a-z0-9]+)*\.aksharaenterprises@gmail\.com$/i;

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    email: z
      .string()
      .trim()
      .email('Enter a valid email address')
      .max(180)
      .regex(COMPANY_EMAIL_REGEX, 'Email must follow the format: name.aksharaenterprises@gmail.com'),
    phone: z.string().trim().max(30).optional().nullable(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(8, 'Confirm password is required').max(128),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const verifyEmailSchema = z.object({
  token: z.string().min(10),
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
  return jwt.sign(
    { sub: user.id, role: user.role, tv: user.tokenVersion || 0 },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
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

// Public self-registration (always PENDING, no role or department assigned)
router.post(
  '/register',
  registerLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const normalizedEmail = req.body.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const rawVerifyToken = crypto.randomBytes(32).toString('hex');
    const verifyExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pendingCode = `REG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const user = await prisma.user.create({
      data: {
        employeeCode: pendingCode,
        fullName: req.body.fullName.trim(),
        email: normalizedEmail,
        phone: req.body.phone ? req.body.phone.trim() : null,
        passwordHash,
        role: null,
        departmentId: null,
        accountStatus: 'PENDING',
        emailVerified: false,
        emailVerificationToken: hashToken(rawVerifyToken),
        emailVerificationExpiresAt: verifyExpiresAt,
        registeredAt: new Date(),
        onboardingStatus: 'NOT_STARTED',
        mustChangePassword: false,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        accountStatus: true,
        emailVerified: true,
        registeredAt: true,
      },
    });

    await logActivity({
      userId: user.id,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      metadata: { email: user.email, status: 'PENDING' },
      ipAddress: req.ip,
    });

    // Fire-and-forget notifications & verification email so registration responds instantly
    setImmediate(() => {
      prisma.user
        .findMany({
          where: { role: 'SUPER_ADMIN', accountStatus: 'ACTIVE' },
          select: { id: true },
        })
        .then((superAdmins) =>
          Promise.all(
            superAdmins.map((admin) =>
              createNotification({
                userId: admin.id,
                title: 'New User Registration Pending Approval',
                message: `${user.fullName} (${user.email}) registered and is awaiting role & department approval.`,
                type: 'ONBOARDING',
                link: '/super-admin/users',
                sendEmail: true,
              })
            )
          )
        )
        .catch(() => {});

      if (env.smtp.host) {
        const verifyUrl = `${env.app.frontendUrl}/pending-approval?verifyToken=${rawVerifyToken}`;
        sendEmail({
          to: user.email,
          subject: `[${env.app.companyName}] Verify Your Email Address`,
          text: `Hello ${user.fullName},\n\nThank you for registering on ${env.app.companyName}. Please verify your email address within 24 hours by opening:\n${verifyUrl}\n\nYour account is currently pending Super Admin approval. You will be notified once a role and department are assigned.`,
        }).catch(() => {});
      }
    });

    res.status(201).json({
      success: true,
      message: 'Submitted! Waiting for Super Admin approval.',
      data: {
        ...user,
        dashboardPath: '/pending-approval',
      },
    });
  })
);

router.post(
  '/verify-email',
  registerLimiter,
  validate(verifyEmailSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findFirst({
      where: {
        emailVerificationToken: hashToken(req.body.token),
        emailVerificationExpiresAt: { gt: new Date() },
      },
      select: { id: true, fullName: true, email: true, accountStatus: true },
    });
    if (!user) throw new AppError('Invalid or expired email verification link.', 400);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpiresAt: null,
      },
    });
    await logActivity({ userId: user.id, action: 'EMAIL_VERIFIED', entityType: 'User', entityId: user.id, ipAddress: req.ip });
    res.json({
      success: true,
      message:
        user.accountStatus === 'PENDING'
          ? 'Email verified! Your account is still awaiting Super Admin approval.'
          : 'Email verified successfully.',
    });
  })
);

router.post(
  '/registration-status',
  loginLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { email: req.body.email.trim().toLowerCase() },
      select: {
        id: true,
        fullName: true,
        email: true,
        passwordHash: true,
        accountStatus: true,
        emailVerified: true,
        rejectionReason: true,
        registeredAt: true,
        approvedAt: true,
        role: true,
        department: { select: { name: true, code: true } },
      },
    });
    if (!user) throw new AppError('Invalid email or password', 401);
    const valid = await bcrypt.compare(req.body.password, user.passwordHash);
    if (!valid) throw new AppError('Invalid email or password', 401);

    res.json({
      success: true,
      data: {
        fullName: user.fullName,
        email: user.email,
        accountStatus: user.accountStatus,
        emailVerified: user.emailVerified,
        rejectionReason: user.rejectionReason,
        registeredAt: user.registeredAt,
        approvedAt: user.approvedAt,
        role: user.role,
        department: user.department,
      },
    });
  })
);

router.post(
  '/login',
  loginLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: { department: { select: { id: true, name: true, code: true } } },
    });

    if (!user) throw new AppError('Invalid email or password', 401);

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new AppError('Invalid email or password', 401);

    if (user.accountStatus === 'PENDING') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_PENDING',
        message: 'Your account is pending Super Admin approval.',
        statusInfo: {
          fullName: user.fullName,
          email: user.email,
          accountStatus: user.accountStatus,
          emailVerified: user.emailVerified,
          registeredAt: user.registeredAt,
        },
      });
    }
    if (user.accountStatus === 'REJECTED') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_REJECTED',
        message: user.rejectionReason
          ? `Your registration was rejected: ${user.rejectionReason}`
          : 'Your registration was rejected. Contact your administrator.',
        statusInfo: {
          fullName: user.fullName,
          email: user.email,
          accountStatus: user.accountStatus,
          rejectionReason: user.rejectionReason,
          registeredAt: user.registeredAt,
        },
      });
    }
    if (user.accountStatus === 'INACTIVE') throw new AppError('Your account has been deactivated', 403);
    if (user.accountStatus === 'SUSPENDED') throw new AppError('Your account has been suspended. Contact your administrator.', 403);
    if (user.accountStatus === 'INVITED') throw new AppError('Please accept your invitation and set your password first.', 403);
    if (!user.role) throw new AppError('No role has been assigned to your account yet. Contact Super Admin.', 403);

    await prisma.user.update({ where: { id: user.id }, data: { lastActivityAt: new Date() } }).catch(() => {});
    const token = signAccessToken(user);
    const refreshToken = await issueRefreshToken(user.id, res);
    await logActivity({ userId: user.id, action: 'USER_LOGIN', ipAddress: req.ip });

    const { passwordHash, resetToken, resetTokenExpiresAt, emailVerificationToken, emailVerificationExpiresAt, inviteToken, inviteTokenExpiresAt, ...safeUser } = user;
    res.json({
      success: true,
      data: {
        token,
        refreshToken,
        user: { ...safeUser, dashboardPath: getDashboardPathForUser(safeUser) },
      },
    });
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
    if (stored.user.accountStatus !== 'ACTIVE' || !stored.user.role) {
      throw new AppError('Account is not active', 403);
    }

    // Rotate refresh token
    await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    const newRefreshToken = await issueRefreshToken(stored.userId, res);
    const token = signAccessToken(stored.user);

    res.json({ success: true, data: { token, refreshToken: newRefreshToken } });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawToken = req.cookies?.refreshToken || req.body?.refreshToken;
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
    res.json({ success: true, data: { ...user, dashboardPath: getDashboardPathForUser(user) } });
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
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExpiresAt: null,
        mustChangePassword: false,
        tokenVersion: { increment: 1 },
      },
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
