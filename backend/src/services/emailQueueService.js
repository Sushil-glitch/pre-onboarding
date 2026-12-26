const nodemailer = require('nodemailer');
const prisma = require('../config/prisma');
const env = require('../config/env');
const { renderEmailTemplate } = require('./emailTemplateService');

let transporter = null;
if (env.smtp.host && env.smtp.user && env.smtp.pass) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });
}

function redactSecretsFromText(str) {
  if (!str) return str;
  return String(str)
    .replace(/token=[A-Za-z0-9_-]{12,}/g, 'token=[REDACTED]')
    .replace(/inviteToken=[A-Za-z0-9_-]{12,}/g, 'inviteToken=[REDACTED]');
}

async function deliverJob(jobId) {
  const job = await prisma.emailLog.findUnique({ where: { id: jobId } });
  if (!job || job.status === 'SENT' || job.status === 'DELIVERED') return job;

  await prisma.emailLog.update({
    where: { id: jobId },
    data: { status: 'PROCESSING' },
  });

  if (!transporter) {
    return prisma.emailLog.update({
      where: { id: jobId },
      data: {
        status: 'FAILED',
        lastError: 'SMTP not configured on server',
      },
    });
  }

  try {
    await transporter.sendMail({
      from: env.smtp.from,
      to: job.recipient,
      subject: job.subject,
      html: job.htmlBody || undefined,
      text: job.textBody || undefined,
    });
    return prisma.emailLog.update({
      where: { id: jobId },
      data: {
        status: 'SENT',
        sentAt: new Date(),
        lastError: null,
        nextRetryAt: null,
      },
    });
  } catch (err) {
    const nextRetry = job.retryCount + 1;
    const shouldRetry = nextRetry < job.maxRetries;
    const delayMs = Math.pow(2, nextRetry) * 30 * 1000;
    return prisma.emailLog.update({
      where: { id: jobId },
      data: {
        status: shouldRetry ? 'RETRYING' : 'FAILED',
        retryCount: nextRetry,
        lastError: String(err.message || 'SMTP error').slice(0, 500),
        nextRetryAt: shouldRetry ? new Date(Date.now() + delayMs) : null,
      },
    });
  }
}

async function queueTemplateEmail({
  eventId,
  templateKey,
  recipient,
  recipientName,
  department,
  variables = {},
  processNow = true,
  redactStoredBody = false,
}) {
  if (!recipient) return null;

  // Duplicate prevention
  if (eventId) {
    const existing = await prisma.emailLog.findUnique({ where: { eventId } });
    if (existing) return existing;
  }

  const override = await prisma.emailTemplate.findUnique({ where: { key: templateKey } }).catch(() => null);
  if (override && override.isEnabled === false) return null;

  const { subject, html, text } = renderEmailTemplate(templateKey, variables, override);

  const job = await prisma.emailLog.create({
    data: {
      eventId: eventId || null,
      templateKey,
      recipient,
      recipientName: recipientName || variables.employeeName || null,
      department: department || variables.department || null,
      subject,
      status: 'QUEUED',
      htmlBody: redactStoredBody ? redactSecretsFromText(html) : html,
      textBody: redactStoredBody ? redactSecretsFromText(text) : text,
    },
  });

  if (processNow) {
    // Non-blocking send; business action never fails on SMTP issues
    if (!transporter) {
      await prisma.emailLog.update({ where: { id: job.id }, data: { status: 'FAILED', lastError: 'SMTP not configured on server' } }).catch(() => {});
      return job;
    }
    try {
      await transporter.sendMail({ from: env.smtp.from, to: job.recipient, subject, html, text });
      await prisma.emailLog.update({ where: { id: job.id }, data: { status: 'SENT', sentAt: new Date(), lastError: null } });
    } catch (err) {
      await prisma.emailLog.update({
        where: { id: job.id },
        data: { status: 'RETRYING', retryCount: 1, lastError: String(err.message || 'SMTP error').slice(0, 500), nextRetryAt: new Date(Date.now() + 60 * 1000) },
      }).catch(() => {});
    }
  }

  return prisma.emailLog.findUnique({ where: { id: job.id } });
}

async function processPendingRetries() {
  if (!transporter) return 0;
  const due = await prisma.emailLog.findMany({
    where: {
      status: { in: ['QUEUED', 'RETRYING'] },
      OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: new Date() } }],
    },
    take: 10,
    orderBy: { createdAt: 'asc' },
  });
  for (const job of due) {
    await deliverJob(job.id).catch(() => {});
  }
  return due.length;
}

module.exports = {
  queueTemplateEmail,
  deliverJob,
  processPendingRetries,
  isSmtpConfigured: () => Boolean(transporter),
};
