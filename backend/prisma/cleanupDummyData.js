/**
 * Dummy Data Cleanup Audit & Safe Execution Script
 *
 * DEFAULT MODE: DRY RUN (reads only — deletes NOTHING).
 * To execute cleanup after reviewing the dry-run report:
 *   node prisma/cleanupDummyData.js --execute --confirm=DELETE_DUMMY_DATA
 *
 * Preserves:
 *   - Departments
 *   - Training Modules & Resources
 *   - Platform Settings
 *   - Pitch Scenarios, Sandbox Leads, BA/DA Datasets
 *   - All real (non-seeded) user accounts
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const DUMMY_EMAILS = [
  'hr.ae@gmail.com',
  'manager.ae@gmail.com',
  'trainer.sales.ae@gmail.com',
  'employee.ae@gmail.com',
  'employee.tech.ae@gmail.com',
  'employee.ba.ae@gmail.com',
  'employee.da.ae@gmail.com',
];

const EXECUTE = process.argv.includes('--execute') && process.argv.includes('--confirm=DELETE_DUMMY_DATA');

(async () => {
  console.log(`=== ONBOARDPRO DUMMY DATA CLEANUP (${EXECUTE ? 'EXECUTE MODE' : 'DRY RUN — READ ONLY'}) ===\n`);

  const dummyUsers = await prisma.user.findMany({
    where: { email: { in: DUMMY_EMAILS } },
    select: { id: true, employeeCode: true, fullName: true, email: true, role: true, accountStatus: true },
  });
  const ids = dummyUsers.map((u) => u.id);

  const [
    realUserCount,
    deptCount,
    moduleCount,
    settingCount,
    assignmentCount,
    attemptCount,
    notifCount,
    pitchAttemptCount,
    baProgressCount,
    daProgressCount,
  ] = await Promise.all([
    prisma.user.count({ where: { email: { notIn: DUMMY_EMAILS } } }),
    prisma.department.count(),
    prisma.trainingModule.count(),
    prisma.platformSetting.count(),
    ids.length ? prisma.trainingAssignment.count({ where: { traineeId: { in: ids } } }) : 0,
    ids.length ? prisma.assessmentAttempt.count({ where: { traineeId: { in: ids } } }) : 0,
    ids.length ? prisma.notification.count({ where: { userId: { in: ids } } }) : 0,
    ids.length ? prisma.pitchAttempt.count({ where: { traineeId: { in: ids } } }) : 0,
    ids.length ? prisma.baProgress.count({ where: { traineeId: { in: ids } } }) : 0,
    ids.length ? prisma.daProgress.count({ where: { traineeId: { in: ids } } }) : 0,
  ]);

  console.log('PRESERVED (NOT TOUCHED):');
  console.log(`  - Non-dummy users (incl. Super Admin): ${realUserCount}`);
  console.log(`  - Departments: ${deptCount}`);
  console.log(`  - Training Modules: ${moduleCount}`);
  console.log(`  - Platform Settings: ${settingCount}\n`);

  console.log(`CANDIDATE DUMMY USERS (${dummyUsers.length}):`);
  for (const u of dummyUsers) {
    console.log(`  - ${u.employeeCode} | ${u.email} | ${u.role} | ${u.accountStatus}`);
  }
  console.log('\nDEPENDENT RECORDS OWNED BY DUMMY USERS:');
  console.log(`  - Training Assignments: ${assignmentCount}`);
  console.log(`  - Assessment Attempts: ${attemptCount}`);
  console.log(`  - Notifications: ${notifCount}`);
  console.log(`  - Pitch Attempts: ${pitchAttemptCount}`);
  console.log(`  - BA Progress Rows: ${baProgressCount}`);
  console.log(`  - DA Progress Rows: ${daProgressCount}`);

  if (!EXECUTE) {
    console.log('\nDry run complete. ZERO records were deleted.');
    console.log('To delete these exact records after backup & approval, run:');
    console.log('  node prisma/cleanupDummyData.js --execute --confirm=DELETE_DUMMY_DATA');
    await prisma.$disconnect();
    return;
  }

  if (ids.length === 0) {
    console.log('\nNo dummy accounts found to delete.');
    await prisma.$disconnect();
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.notification.deleteMany({ where: { userId: { in: ids } } });
    await tx.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await tx.trainingAssignment.deleteMany({ where: { traineeId: { in: ids } } });
    await tx.assessmentAttempt.deleteMany({ where: { traineeId: { in: ids } } });
    await tx.user.deleteMany({ where: { id: { in: ids } } });
  });

  console.log(`\nCleanup complete: removed ${dummyUsers.length} dummy user(s) and their dependent records.`);
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error('Cleanup script error:', err.message);
  await prisma.$disconnect();
  process.exit(1);
});
