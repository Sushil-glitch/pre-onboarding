const prisma = require('../config/prisma');

async function createNotification({ userId, title, message, type = 'INFO', link = null }) {
  if (!userId) return null;
  return prisma.notification.create({
    data: { userId, title, message, type, link },
  });
}

module.exports = { createNotification };
