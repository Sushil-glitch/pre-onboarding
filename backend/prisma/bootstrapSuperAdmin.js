/**
 * Secure one-time Super Admin bootstrap script.
 * Reads credentials strictly from environment variables — NEVER hardcode passwords.
 *
 * Usage:
 *   SUPER_ADMIN_EMAIL="admin@company.com" \
 *   SUPER_ADMIN_PASSWORD="YourStrongPassword123!" \
 *   SUPER_ADMIN_NAME="Company Super Admin" \
 *   node prisma/bootstrapSuperAdmin.js
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

(async () => {
  const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || '';
  const fullName = (process.env.SUPER_ADMIN_NAME || 'Super Admin').trim();
  const employeeCode = (process.env.SUPER_ADMIN_CODE || 'AE-ADMIN-001').trim().toUpperCase();

  if (!email || !email.includes('@')) {
    console.error('ERROR: SUPER_ADMIN_EMAIL environment variable is required.');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('ERROR: SUPER_ADMIN_PASSWORD must be at least 10 characters.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        fullName,
        passwordHash,
        role: 'SUPER_ADMIN',
        accountStatus: 'ACTIVE',
        emailVerified: true,
        rejectionReason: null,
        tokenVersion: { increment: 1 },
      },
    });
    console.log(`Super Admin updated: ${email} (role=SUPER_ADMIN, status=ACTIVE)`);
  } else {
    await prisma.user.create({
      data: {
        employeeCode,
        fullName,
        email,
        passwordHash,
        role: 'SUPER_ADMIN',
        accountStatus: 'ACTIVE',
        emailVerified: true,
        onboardingStatus: 'ONBOARDING_APPROVED',
      },
    });
    console.log(`Super Admin created: ${email} (employeeCode=${employeeCode})`);
  }

  await prisma.$disconnect();
})().catch(async (err) => {
  console.error('Bootstrap failed:', err.message);
  await prisma.$disconnect();
  process.exit(1);
});
