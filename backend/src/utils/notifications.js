const nodemailer = require('nodemailer');
const prisma = require('../config/prisma');
const env = require('../config/env');

let transporter = null;
if (env.smtp.host && env.smtp.user && env.smtp.pass) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
}

async function sendEmail({ to, subject, text }) {
  if (!transporter || !to) return false;
  try {
    await transporter.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
    });
    return true;
  } catch {
    return false;
  }
}

async function createNotification({ userId, title, message, type = 'INFO', link = null, sendEmail: shouldSendEmail = false }) {
  if (!userId) return null;
  const notif = await prisma.notification.create({
    data: { userId, title, message, type, link },
  });

  if (shouldSendEmail && transporter) {
    prisma.user
      .findUnique({ where: { id: userId }, select: { email: true } })
      .then((user) => {
        if (user?.email) {
          return sendEmail({ to: user.email, subject: `[OnboardPro] ${title}`, text: message });
        }
        return false;
      })
      .catch(() => {});
  }

  return notif;
}

module.exports = { createNotification, sendEmail };
