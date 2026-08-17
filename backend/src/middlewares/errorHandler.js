'use strict';

const logger = require('../utils/logger');

function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.isOperational ? err.message : 'An unexpected error occurred';

  if (!err.isOperational) {
    logger.error({ err, url: req.url, method: req.method }, 'Unhandled error');
  }

  res.status(statusCode).json({
    success: false,
    message,
    code,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
}

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.url} not found`, code: 'NOT_FOUND' });
}

module.exports = { errorHandler, notFound };
