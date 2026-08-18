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
const analyticsRoutes = require('./routes/analytics');
const { errorHandler, notFound } = require('./middlewares/errorHandler');
const logger = require('./utils/logger');

function createApp() {
  const app = express();

  // CORS must be before helmet
  const allowedOrigins = [
    process.env.CLIENT_URL,
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
  ].filter(Boolean);

  const corsOptions = {
    origin: (origin, callback) => {
      // Allow all in non-production for local dev servers
      if (process.env.NODE_ENV !== 'production') return callback(null, true);

      // Accept requests without an Origin header (server-to-server, mobile clients)
      if (!origin) return callback(null, true);

      // Exact allowed origins
      if (allowedOrigins.includes(origin)) return callback(null, true);

      // Allow localhost / 127.0.0.1 variants even if port differs
      try {
        const host = new URL(origin).hostname;
        if (host === 'localhost' || host === '127.0.0.1') return callback(null, true);
      } catch (e) {
        // ignore URL parse errors
      }

      logger.warn({ origin }, 'CORS origin not allowed');
      callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-agent-secret'],
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions)); // handle preflight for all routes

  // Security
  app.use(helmet({ crossOriginResourcePolicy: false }));

  // Rate limiting — auth routes get their own generous limiter
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please try again later' },
    skip: () => process.env.NODE_ENV === 'development', // skip rate limit in dev
  });
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'development',
  });
  app.use('/api/auth', authLimiter);
  app.use('/api', apiLimiter);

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
  app.use('/api/analytics', analyticsRoutes);

  // Error handling
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
