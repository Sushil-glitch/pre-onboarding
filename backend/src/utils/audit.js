const prisma = require('../config/prisma');

async function logActivity({ userId = null, action, entityType = null, entityId = null, metadata = null, ipAddress = null }) {
  try {
    return await prisma.activityLog.create({
      data: { userId, action, entityType, entityId, metadata, ipAddress },
    });
  } catch {
    return null;
  }
}

async function recordStatusChange({ userId, changedById = null, fromStatus = null, toStatus, reason = null }) {
  return prisma.statusHistory.create({
    data: { userId, changedById, fromStatus, toStatus, reason },
  });
}

module.exports = { logActivity, recordStatusChange };
