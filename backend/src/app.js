const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const prisma = require('./config/prisma');
const errorHandler = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimit');
const { uploadPath } = require('./middleware/upload');

const authRoutes = require('./routes/auth.routes');
const departmentRoutes = require('./routes/departments.routes');
const userRoutes = require('./routes/users.routes');
const moduleRoutes = require('./routes/modules.routes');
const callAuditRoutes = require('./routes/callAudits.routes');
const mockSalesRoutes = require('./routes/mockSales.routes');
const assessmentRoutes = require('./routes/assessments.routes');
const feedbackRoutes = require('./routes/feedback.routes');
const retrainingRoutes = require('./routes/retraining.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const notificationRoutes = require('./routes/notifications.routes');
const settingsRoutes = require('./routes/settings.routes');
const uploadRoutes = require('./routes/uploads.routes');
const techOnboardingRoutes = require('./routes/techOnboarding.routes');
const emailRoutes = require('./routes/email.routes');
const pitchingRoutes = require('./routes/pitching.routes');
const baRoutes = require('./routes/ba.routes');
const daRoutes = require('./routes/da.routes');
const libraryRoutes = require('./routes/library.routes');
const hrRecruitmentRoutes = require('./routes/hrRecruitment.routes');
const bizOpsRoutes = require('./routes/bizOps.routes');

const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'OnboardPro Pre-Onboarding Platform API',
    version: '1.0.0',
    description: 'REST API v1 for Call Audit & SalesPoint pre-onboarding training, practice, and assessment.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/login': { post: { tags: ['Auth'], summary: 'Login with email and password' } },
    '/auth/refresh': { post: { tags: ['Auth'], summary: 'Refresh access token via HttpOnly cookie' } },
    '/auth/logout': { post: { tags: ['Auth'], summary: 'Revoke refresh token and logout' } },
    '/users': { get: { tags: ['Employees'], summary: 'List/filter/paginate employees' }, post: { tags: ['Employees'], summary: 'Create employee' } },
    '/users/{id}/onboarding': { patch: { tags: ['Approvals'], summary: 'Final onboarding approval decision' } },
    '/departments': { get: { tags: ['Departments'], summary: 'List departments' }, post: { tags: ['Departments'], summary: 'Create department' } },
    '/modules': { get: { tags: ['Training'], summary: 'List training modules' }, post: { tags: ['Training'], summary: 'Create module' } },
    '/call-audits/scenarios': { get: { tags: ['Call Audit'], summary: 'List call audit scenarios' } },
    '/mock-sales/scenarios': { get: { tags: ['SalesPoint'], summary: 'List mock sales scenarios' } },
    '/assessments': { get: { tags: ['Assessments'], summary: 'List practice or final assessments' } },
    '/assessments/{id}/start': { post: { tags: ['Assessments'], summary: 'Start timed assessment attempt' } },
    '/assessments/attempts/{attemptId}/autosave': { patch: { tags: ['Assessments'], summary: 'Autosave answers & flags' } },
    '/assessments/attempts/{attemptId}/submit': { post: { tags: ['Assessments'], summary: 'Submit & auto-score attempt' } },
    '/analytics/dashboard': { get: { tags: ['Reports'], summary: 'Role-specific dashboard KPIs' } },
    '/analytics/performance/csv': { get: { tags: ['Reports'], summary: 'Export performance CSV report' } },
    '/notifications': { get: { tags: ['Notifications'], summary: 'List user notifications' } },
    '/settings': { get: { tags: ['Settings'], summary: 'Get platform settings' }, put: { tags: ['Settings'], summary: 'Upsert setting' } },
  },
};

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = Array.from(
  new Set([
    ...env.corsOrigin.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean),
    'http://localhost:5173',
    'https://ae-preonboarding.vercel.app',
    'https://onbaordprosushil.vercel.app',
  ])
);

app.use(
  cors({
    origin: (origin, callback) => {
      const normalized = origin ? origin.replace(/\/+$/, '') : '';
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}
app.use('/api', apiLimiter);
app.use('/uploads', express.static(uploadPath));

app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/ready', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, status: 'ready', database: 'connected' });
  } catch {
    res.status(503).json({ success: false, status: 'unavailable', database: 'disconnected' });
  }
});

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api/docs.json', (req, res) => res.json(swaggerSpec));

// Versioned REST API v1
const v1 = express.Router();
v1.use('/auth', authRoutes);
v1.use('/departments', departmentRoutes);
v1.use('/users', userRoutes);
v1.use('/modules', moduleRoutes);
v1.use('/call-audits', callAuditRoutes);
v1.use('/mock-sales', mockSalesRoutes);
v1.use('/assessments', assessmentRoutes);
v1.use('/feedback', feedbackRoutes);
v1.use('/retraining', retrainingRoutes);
v1.use('/analytics', analyticsRoutes);
v1.use('/reports', analyticsRoutes);
v1.use('/notifications', notificationRoutes);
v1.use('/settings', settingsRoutes);
v1.use('/uploads', uploadRoutes);
v1.use('/tech', techOnboardingRoutes);
v1.use('/emails', emailRoutes);
v1.use('/pitching', pitchingRoutes);
v1.use('/ba', baRoutes);
v1.use('/da', daRoutes);
v1.use('/library', libraryRoutes);
v1.use('/hr-recruitment', hrRecruitmentRoutes);
v1.use('/biz-ops', bizOpsRoutes);

app.use('/api/v1', v1);

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} not found` });
});

app.use(errorHandler);

module.exports = app;
