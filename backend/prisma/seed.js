const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const { seedTechnologyData } = require('./seedTech');
const { seedPitchData } = require('./seedPitch');
const { seedDepartmentModules } = require('./seedDepartments');
const { seedBaDaData } = require('./seedBaDa');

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

  // 3. Core Role Accounts
  const superAdminHash = await bcrypt.hash('superadmin@123', 10);
  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin.ae@gmail.com' },
    update: resetPasswords ? { passwordHash: superAdminHash, accountStatus: 'ACTIVE', role: 'SUPER_ADMIN' } : {},
    create: {
      employeeCode: 'AE-001',
      fullName: 'AE Super Admin',
      email: 'superadmin.ae@gmail.com',
      passwordHash: superAdminHash,
      role: 'SUPER_ADMIN',
      accountStatus: 'ACTIVE',
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  const managerHash = await bcrypt.hash('manager@123', 10);
  const aeManager = await prisma.user.upsert({
    where: { email: 'manager.ae@gmail.com' },
    update: resetPasswords ? { passwordHash: managerHash, accountStatus: 'ACTIVE', role: 'TRAINER_MANAGER' } : {},
    create: {
      employeeCode: 'AE-002',
      fullName: 'AE Manager',
      email: 'manager.ae@gmail.com',
      passwordHash: managerHash,
      role: 'TRAINER_MANAGER',
      accountStatus: 'ACTIVE',
      departmentId: callAuditDept.id,
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  const employeeHash = await bcrypt.hash('employee@123', 10);
  await prisma.user.upsert({
    where: { email: 'employee.ae@gmail.com' },
    update: resetPasswords ? { passwordHash: employeeHash, accountStatus: 'ACTIVE', role: 'TRAINEE' } : {},
    create: {
      employeeCode: 'AE-003',
      fullName: 'AE Employee',
      email: 'employee.ae@gmail.com',
      passwordHash: employeeHash,
      role: 'TRAINEE',
      accountStatus: 'ACTIVE',
      departmentId: callAuditDept.id,
      trainerId: aeManager.id,
      onboardingStatus: 'NOT_STARTED',
    },
  });

  const hrHash = await bcrypt.hash('hr@123', 10);
  await prisma.user.upsert({
    where: { email: 'hr.ae@gmail.com' },
    update: resetPasswords ? { passwordHash: hrHash, accountStatus: 'ACTIVE', role: 'HR' } : {},
    create: {
      employeeCode: 'AE-004',
      fullName: 'AE HR Manager',
      email: 'hr.ae@gmail.com',
      passwordHash: hrHash,
      role: 'HR',
      accountStatus: 'ACTIVE',
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  const salesTrainerHash = await bcrypt.hash('trainer@123', 10);
  await prisma.user.upsert({
    where: { email: 'trainer.sales.ae@gmail.com' },
    update: resetPasswords ? { passwordHash: salesTrainerHash, accountStatus: 'ACTIVE', role: 'TRAINER_MANAGER' } : {},
    create: {
      employeeCode: 'AE-005',
      fullName: 'SalesPoint Trainer',
      email: 'trainer.sales.ae@gmail.com',
      passwordHash: salesTrainerHash,
      role: 'TRAINER_MANAGER',
      accountStatus: 'ACTIVE',
      departmentId: salesPointDept.id,
      onboardingStatus: 'ONBOARDING_APPROVED',
    },
  });

  await seedTechnologyData({ creatorId: superAdmin.id });

  const techDept = await prisma.department.findUnique({ where: { code: 'TECHNOLOGY' } });
  if (techDept) {
    const techEmployeeHash = await bcrypt.hash('employee@123', 10);
    await prisma.user.upsert({
      where: { email: 'employee.tech.ae@gmail.com' },
      update: resetPasswords ? { passwordHash: techEmployeeHash, accountStatus: 'ACTIVE', role: 'TRAINEE', departmentId: techDept.id } : {},
      create: {
        employeeCode: 'AE-006',
        fullName: 'AE Tech Employee',
        email: 'employee.tech.ae@gmail.com',
        passwordHash: techEmployeeHash,
        role: 'TRAINEE',
        accountStatus: 'ACTIVE',
        departmentId: techDept.id,
        specialization: 'FULL_STACK_DEVELOPER',
        onboardingStatus: 'NOT_STARTED',
      },
    });
  }

  await seedDepartmentModules({ creatorId: superAdmin.id });
  await seedBaDaData({ creatorId: superAdmin.id, resetPasswords });
  await seedPitchData({ creatorId: superAdmin.id });
  console.log('Clean seed completed.');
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
