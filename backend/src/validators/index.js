'use strict';

const { z } = require('zod');
const { AppError } = require('../utils/AppError');

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      const message = result.error.errors.map(e => `${e.path.slice(1).join('.')}: ${e.message}`).join(', ');
      return next(new AppError(message, 400, 'VALIDATION_ERROR'));
    }

    req.validated = result.data;
    next();
  };
}

// Auth schemas
const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(100),
    email: z.string().email(),
    password: z.string().min(8),
    role: z.enum(['ADMIN', 'USER']).optional(),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }),
});

// Campaign schemas
const createCampaignSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(200),
    description: z.string().optional(),
    objective: z.string().optional(),
    agentName: z.string().optional(),
    agentPrompt: z.string().optional(),
    callScript: z.string().optional(),
    openingMessage: z.string().optional(),
    closingMessage: z.string().optional(),
    maxRetries: z.number().int().min(0).max(10).optional(),
    retryDelay: z.number().int().min(60).optional(),
    concurrency: z.number().int().min(1).max(20).optional(),
    countryCode: z.string().length(2).optional(),
    callerId: z.string().optional(),
    maxCallDuration: z.number().int().min(30).max(3600).optional(),
    recordCalls: z.boolean().optional(),
    aiDisclosureEnabled: z.boolean().optional(),
    callingHours: z.object({
      start: z.string().regex(/^\d{2}:\d{2}$/),
      end: z.string().regex(/^\d{2}:\d{2}$/),
      timezone: z.string(),
      daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
    }).optional(),
  }),
});

const importPreviewSchema = z.object({
  body: z.object({
    columnMap: z.object({
      phone: z.string().optional(),
      name: z.string().optional(),
      email: z.string().optional(),
      company: z.string().optional(),
    }).optional(),
    countryCode: z.string().length(2).optional(),
  }).optional(),
});

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  createCampaignSchema,
  importPreviewSchema,
};
