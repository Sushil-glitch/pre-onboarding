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
      mustChangePassword: true,
      departmentId: true,
      trainerId: true,
      onboardingStatus: true,
      department: { select: { id: true, name: true, code: true } },
    },
  });

  if (!user) throw new AppError('User account not found', 401);
  if (user.accountStatus === 'INACTIVE') {
    throw new AppError('Account is deactivated', 403);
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

module.exports = { authenticate, authorize };
