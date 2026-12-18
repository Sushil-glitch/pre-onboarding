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
  });
}

async function createNotification({ userId, title, message, type = 'INFO', link = null, sendEmail = false }) {
  if (!userId) return null;
  const notif = await prisma.notification.create({
    data: { userId, title, message, type, link },
  });

  if (sendEmail && transporter) {
    try {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      if (user?.email) {
        await transporter.sendMail({
          from: env.smtp.from,
          to: user.email,
          subject: `[OnboardPro] ${title}`,
          text: message,
        });
      }
    } catch {
      // SMTP delivery is optional; never fail in-app notification
    }
  }

  return notif;
}

module.exports = { createNotification };
