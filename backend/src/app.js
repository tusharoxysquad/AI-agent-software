'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const compression = require('compression');
const morgan = require('morgan');

const authRoutes = require('./routes/auth');
const campaignRoutes = require('./routes/campaigns');
const contactRoutes = require('./routes/contacts');
const callRoutes = require('./routes/calls');
const agentRoutes = require('./routes/agent');
const webhookRoutes = require('./routes/webhooks');
const healthRoutes = require('./routes/health');
const { errorHandler, notFound } = require('./middlewares/errorHandler');
const logger = require('./utils/logger');

function createApp() {
  const app = express();

  // Security
  app.use(helmet());
  app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  }));

  // Rate limiting
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { success: false, message: 'Too many requests' } }));
  app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 300 }));

  // Body parsing - capture raw body for webhook signature verification
  app.use('/api/webhooks', express.raw({ type: '*/*' }), (req, res, next) => {
    req.rawBody = req.body;
    try { req.body = JSON.parse(req.body); } catch { req.body = {}; }
    next();
  });

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Sanitize MongoDB queries
  app.use(mongoSanitize());
  app.use(compression());

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('combined', { stream: { write: msg => logger.info(msg.trim()) } }));
  }

  // Routes
  app.use('/health', healthRoutes);
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/campaigns', campaignRoutes);
  app.use('/api/contacts', contactRoutes);
  app.use('/api/calls', callRoutes);
  app.use('/api/agent', agentRoutes);
  app.use('/api/webhooks', webhookRoutes);

  // Error handling
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
