const prisma = require('../config/prisma');
const env = require('../config/env');
const { createNotification } = require('../utils/notifications');
const { queueTemplateEmail } = require('./emailQueueService');

function dateKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

/**
 * Checks for active trainees whose trainingDeadline falls within the next 24 hours
 * and dispatches a single, non-duplicate in-app notification + DEADLINE_REMINDER email.
 */
async function processDeadlineReminders({ windowHours = 24 } = {}) {
  const now = new Date();
  const cutoff = new Date(now.getTime() + windowHours * 60 * 60 * 1000);

  const dueUsers = await prisma.user.findMany({
    where: {
      role: 'TRAINEE',
      accountStatus: 'ACTIVE',
      onboardingStatus: {
        notIn: ['ONBOARDING_APPROVED', 'REJECTED'],
      },
      trainingDeadline: {
        gte: now,
        lte: cutoff,
      },
    },
    include: {
      department: { select: { name: true } },
    },
  });

  let sentCount = 0;
  for (const user of dueUsers) {
    const eventId = `deadline-${windowHours}h:${user.id}:${dateKey(user.trainingDeadline)}`;
    const alreadyLogged = await prisma.emailLog.findUnique({ where: { eventId } }).catch(() => null);
    if (alreadyLogged) continue;

    await createNotification({
      userId: user.id,
      type: 'ONBOARDING',
      title: 'Onboarding Deadline Approaching',
      message: `Your pre-onboarding deadline (${dateKey(user.trainingDeadline)}) is within ${windowHours} hours. Please complete any remaining modules or tasks.`,
      link: '/dashboard',
      sendEmail: false,
    });

    await queueTemplateEmail({
      eventId,
      templateKey: 'DEADLINE_REMINDER',
      recipient: user.email,
      recipientName: user.fullName,
      department: user.department?.name || null,
      variables: {
        employeeName: user.fullName,
        department: user.department?.name || 'Onboarding',
        onboardingDeadline: user.trainingDeadline,
        dashboardLink: `${env.app.frontendUrl}/login`,
      },
    }).catch(() => {});

    sentCount++;
  }

  return { checked: dueUsers.length, sent: sentCount };
}

module.exports = { processDeadlineReminders };
