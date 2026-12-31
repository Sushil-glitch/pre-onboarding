const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const { seedTechnologyData } = require('./seedTech');
const { seedPitchData } = require('./seedPitch');
const { seedDepartmentModules } = require('./seedDepartments');
const { seedBaDaData } = require('./seedBaDa');
const { importAarambhLibrary } = require('./importAarambhLibrary');

const prisma = new PrismaClient();

async function seedCore({ resetPasswords = false } = {}) {
  console.log('Seeding core departments, settings, and core role accounts...');

  // 1. Departments
  const callAuditDept = await prisma.department.upsert({
    where: { code: 'CALL_AUDIT' },
    update: {},
    create: {
      name: 'Call Audit',
      code: 'CALL_AUDIT',
      description: 'Quality assurance, compliance verification, and call scoring operations.',
    },
  });

  const salesPointDept = await prisma.department.upsert({
    where: { code: 'SALESPOINT' },
    update: {},
    create: {
      name: 'SalesPoint',
      code: 'SALESPOINT',
      description: 'Outbound & inbound consultative sales, objection handling, and conversion.',
    },
  });

  // 2. Platform Setting
  await prisma.platformSetting.upsert({
    where: { key: 'default_passing_score' },
    update: {},
    create: {
      key: 'default_passing_score',
      value: 75,
      description: 'Default passing percentage for final exams',
    },
  });

  // 3. Super Admin Account (all other users register dynamically via /register and are approved by Super Admin)
  const adminEmail = (process.env.SUPER_ADMIN_EMAIL || 'superadmin.ae@gmail.com').trim().toLowerCase();
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  let superAdmin = existingAdmin;

  if (!superAdmin) {
    const initialPassword = process.env.SUPER_ADMIN_PASSWORD || 'superadmin@123';
    const superAdminHash = await bcrypt.hash(initialPassword, 12);
    superAdmin = await prisma.user.create({
      data: {
        employeeCode: 'AE-001',
        fullName: process.env.SUPER_ADMIN_NAME || 'AE Super Admin',
        email: adminEmail,
        passwordHash: superAdminHash,
        role: 'SUPER_ADMIN',
        accountStatus: 'ACTIVE',
        emailVerified: true,
        onboardingStatus: 'ONBOARDING_APPROVED',
      },
    });
  } else if (resetPasswords && process.env.SUPER_ADMIN_PASSWORD) {
    const superAdminHash = await bcrypt.hash(process.env.SUPER_ADMIN_PASSWORD, 12);
    superAdmin = await prisma.user.update({
      where: { id: superAdmin.id },
      data: { passwordHash: superAdminHash, accountStatus: 'ACTIVE', role: 'SUPER_ADMIN', emailVerified: true },
    });
  }

  await seedTechnologyData({ creatorId: superAdmin.id });
  await seedDepartmentModules({ creatorId: superAdmin.id });
  await seedBaDaData({ creatorId: superAdmin.id, resetPasswords });
  await seedPitchData({ creatorId: superAdmin.id });
  await importAarambhLibrary();
  console.log('Clean seed completed (departments, modules, datasets, and Super Admin preserved; no dummy role accounts created).');
}

if (require.main === module) {
  seedCore({ resetPasswords: true })
    .catch((e) => {
      console.error('Seed error:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { seedCore };
