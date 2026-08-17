'use strict';

const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('5000'),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  REDIS_URL: z.string().min(1, 'REDIS_URL is required'),

  AI_PROVIDER: z.enum(['openai', 'local']).default('openai'),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_REALTIME_MODEL: z.string().default('gpt-4o-realtime-preview-2024-10-01'),
  OPENAI_MODEL: z.string().default('gpt-4o'),

  LIVEKIT_URL: z.string().optional(),
  LIVEKIT_API_KEY: z.string().optional(),
  LIVEKIT_API_SECRET: z.string().optional(),

  TELEPHONY_PROVIDER: z.enum(['livekit', 'twilio', 'plivo', 'mock']).default('livekit'),
  CALL_MODE: z.enum(['browser', 'telephony', 'mock']).default('browser'),
  TELEPHONY_SIP_TRUNK_ID: z.string().optional(),
  TELEPHONY_FROM_NUMBER: z.string().optional(),

  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_PHONE_NUMBER: z.string().optional(),

  PLIVO_AUTH_ID: z.string().optional(),
  PLIVO_AUTH_TOKEN: z.string().optional(),
  PLIVO_PHONE_NUMBER: z.string().optional(),

  CALL_CONCURRENCY: z.string().default('1'),
  MAX_RETRIES: z.string().default('2'),
  RETRY_DELAY_SECONDS: z.string().default('300'),
  MAX_CALL_DURATION_SECONDS: z.string().default('300'),

  CALLING_START_TIME: z.string().default('09:00'),
  CALLING_END_TIME: z.string().default('18:00'),
  CALLING_TIMEZONE: z.string().default('Asia/Kolkata'),

  DEFAULT_COUNTRY_CODE: z.string().default('IN'),

  RECORD_CALLS: z.string().default('false'),

  S3_ENDPOINT: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  S3_REGION: z.string().optional(),

  AI_DISCLOSURE_ENABLED: z.string().default('true'),
});

function validateEnv() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const errors = result.error.errors.map(e => `  ${e.path.join('.')}: ${e.message}`).join('\n');
    console.error(`\n❌ Environment validation failed:\n${errors}\n`);
    process.exit(1);
  }

  const env = result.data;

  // Provider-specific validation
  if (env.AI_PROVIDER === 'openai' && !env.OPENAI_API_KEY) {
    console.error('\n❌ OPENAI_API_KEY is required when AI_PROVIDER=openai\n');
    process.exit(1);
  }

  if (env.CALL_MODE === 'telephony') {
    if (!env.LIVEKIT_URL || !env.LIVEKIT_API_KEY || !env.LIVEKIT_API_SECRET) {
      console.error('\n❌ LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET are required when CALL_MODE=telephony\n');
      process.exit(1);
    }
    if (env.TELEPHONY_PROVIDER === 'twilio' && (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN)) {
      console.error('\n❌ Telephony configuration is incomplete. Configure TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.\n');
      process.exit(1);
    }
    if (env.TELEPHONY_PROVIDER === 'plivo' && (!env.PLIVO_AUTH_ID || !env.PLIVO_AUTH_TOKEN)) {
      console.error('\n❌ Telephony configuration is incomplete. Configure PLIVO_AUTH_ID and PLIVO_AUTH_TOKEN.\n');
      process.exit(1);
    }
    if (env.TELEPHONY_PROVIDER === 'livekit' && !env.TELEPHONY_SIP_TRUNK_ID) {
      console.error('\n❌ TELEPHONY_SIP_TRUNK_ID is required when TELEPHONY_PROVIDER=livekit and CALL_MODE=telephony\n');
      process.exit(1);
    }
  }

  if (env.NODE_ENV === 'production' && env.CALL_MODE === 'mock') {
    console.error('\n❌ CALL_MODE=mock is not allowed in production\n');
    process.exit(1);
  }

  return env;
}

module.exports = { validateEnv };
