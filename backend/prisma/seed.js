const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding core departments, settings, and 4 role accounts (no dummy data)...');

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

  // 3. Core 4 Role Accounts
  await prisma.user.upsert({
    where: { email: 'superadmin.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-001',
      fullName: 'AE Super Admin',
      email: 'superadmin.ae@gmail.com',
      passwordHash: await bcrypt.hash('superadmin@123', 10),
      role: 'SUPER_ADMIN',
      accountStatus: 'ACTIVE',
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  const aeManager = await prisma.user.upsert({
    where: { email: 'manager.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-002',
      fullName: 'AE Manager',
      email: 'manager.ae@gmail.com',
      passwordHash: await bcrypt.hash('manager@123', 10),
      role: 'TRAINER_MANAGER',
      accountStatus: 'ACTIVE',
      departmentId: callAuditDept.id,
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  await prisma.user.upsert({
    where: { email: 'employee.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-003',
      fullName: 'AE Employee',
      email: 'employee.ae@gmail.com',
      passwordHash: await bcrypt.hash('employee@123', 10),
      role: 'TRAINEE',
      accountStatus: 'ACTIVE',
      departmentId: callAuditDept.id,
      trainerId: aeManager.id,
      onboardingStatus: 'NOT_STARTED',
    },
  });

  await prisma.user.upsert({
    where: { email: 'hr.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-004',
      fullName: 'AE HR Manager',
      email: 'hr.ae@gmail.com',
      passwordHash: await bcrypt.hash('hr@123', 10),
      role: 'HR',
      accountStatus: 'ACTIVE',
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  await prisma.user.upsert({
    where: { email: 'trainer.sales.ae@gmail.com' },
    update: {},
    create: {
      employeeCode: 'AE-005',
      fullName: 'SalesPoint Trainer',
      email: 'trainer.sales.ae@gmail.com',
      passwordHash: await bcrypt.hash('trainer@123', 10),
      role: 'TRAINER_MANAGER',
      accountStatus: 'ACTIVE',
      departmentId: salesPointDept.id,
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  console.log('Clean seed completed.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
