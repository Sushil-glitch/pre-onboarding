const env = require('../config/env');

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  // Prisma known request errors
  if (err.code === 'P2002') {
    statusCode = 409;
    const target = err.meta?.target ? err.meta.target.join(', ') : 'field';
    message = `Duplicate value for ${target}`;
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested record not found';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    message = 'Invalid reference ID provided';
  }

  if (statusCode >= 500 && env.nodeEnv !== 'test') {
    console.error('[Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
    ...(env.nodeEnv === 'development' && statusCode >= 500 ? { stack: err.stack } : {}),
  });
}

module.exports = errorHandler;
