const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const { AppError, asyncHandler } = require('../utils/errors');

const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication token required', 401);
  }

  const token = authHeader.split(' ')[1];
  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Invalid or expired access token', 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: {
      id: true,
      employeeCode: true,
      fullName: true,
      email: true,
      role: true,
      accountStatus: true,
      emailVerified: true,
      tokenVersion: true,
      mustChangePassword: true,
      departmentId: true,
      specialization: true,
      reportingManager: true,
      trainerId: true,
      onboardingStatus: true,
      department: { select: { id: true, name: true, code: true } },
    },
  });

  if (!user) throw new AppError('User account not found', 401);
  if (typeof decoded.tv === 'number' && decoded.tv !== user.tokenVersion) {
    throw new AppError('Your session has expired due to an account update. Please sign in again.', 401);
  }
  if (user.accountStatus === 'PENDING') {
    throw new AppError('Your account is pending Super Admin approval.', 403);
  }
  if (user.accountStatus === 'REJECTED') {
    throw new AppError('Your registration was rejected. Contact your administrator.', 403);
  }
  if (user.accountStatus === 'INACTIVE') {
    throw new AppError('Account is deactivated', 403);
  }
  if (user.accountStatus === 'SUSPENDED') {
    throw new AppError('Account is suspended. Contact your administrator.', 403);
  }
  if (user.accountStatus === 'INVITED') {
    throw new AppError('Please accept your invitation and set your password first.', 403);
  }
  if (!user.role) {
    throw new AppError('No role assigned to this account yet. Contact Super Admin.', 403);
  }

  req.user = user;
  next();
});

const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) return next(new AppError('Authentication required', 401));
  if (!allowedRoles.includes(req.user.role)) {
    return next(new AppError('Insufficient permissions for this action', 403));
  }
  next();
};

const authorizeDepartment = (...allowedCodes) => (req, res, next) => {
  if (!req.user) return next(new AppError('Authentication required', 401));
  if (['SUPER_ADMIN', 'HR'].includes(req.user.role)) return next();
  const code = req.user.department?.code;
  if (!code || !allowedCodes.includes(code)) {
    return next(new AppError('Access restricted to authorized department members', 403));
  }
  next();
};

const authorizeResourceOwnership = (getOwnerId) => (req, res, next) => {
  if (!req.user) return next(new AppError('Authentication required', 401));
  if (['SUPER_ADMIN', 'HR'].includes(req.user.role)) return next();
  const ownerId = getOwnerId(req);
  if (req.user.role === 'TRAINEE' && ownerId && ownerId !== req.user.id) {
    return next(new AppError('Access denied: you can only access your own records', 403));
  }
  next();
};

module.exports = { authenticate, authorize, authorizeDepartment, authorizeResourceOwnership };
