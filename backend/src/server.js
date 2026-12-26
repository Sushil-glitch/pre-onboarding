const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');
const { seedCore } = require('../prisma/seed');

const server = app.listen(env.port, () => {
  console.log(`Pre-Onboarding API listening on port ${env.port} (${env.nodeEnv})`);
  seedCore({ resetPasswords: false }).catch((err) => {
    console.warn('Startup core seed skipped:', err.message);
  });
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});
