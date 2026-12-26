const dotenv = require('dotenv');
dotenv.config();

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || 'dev_fallback_secret_change_me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_fallback_refresh_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173,https://ae-preonboarding.vercel.app',
  storageProvider: process.env.STORAGE_PROVIDER || 'local',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Akshara Support Desk <aksahraenterprises@gmail.com>',
  },
  app: {
    companyName: process.env.COMPANY_NAME || 'OnboardPro',
    supportEmail: process.env.SUPPORT_EMAIL || process.env.SMTP_USER || 'support@onboardpro.local',
    frontendUrl: (process.env.FRONTEND_URL || 'https://ae-preonboarding.vercel.app').replace(/\/+$/, ''),
    timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  },
};

module.exports = env;
