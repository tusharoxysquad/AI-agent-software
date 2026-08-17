'use strict';

const router = require('express').Router();
const { checkDB } = require('../config/database');
const { checkRedis } = require('../config/redis');
const { getAIProvider } = require('../integrations/ai');
const { getTelephonyProvider } = require('../integrations/telephony');

router.get('/', async (req, res) => {
  const [dbStatus, redisStatus] = await Promise.all([checkDB(), checkRedis()]);

  let aiStatus = 'unconfigured';
  let livekitStatus = 'unconfigured';
  let telephonyStatus = 'unconfigured';

  try {
    const aiProvider = getAIProvider();
    aiStatus = (await aiProvider.healthCheck()) ? 'ok' : 'error';
  } catch { aiStatus = 'error'; }

  try {
    const telephonyProvider = getTelephonyProvider();
    telephonyStatus = (await telephonyProvider.healthCheck()) ? 'ok' : 'error';
    if (process.env.LIVEKIT_URL) livekitStatus = telephonyStatus;
  } catch { telephonyStatus = 'error'; }

  const allOk = [dbStatus, redisStatus, aiStatus].every(s => s === 'ok');

  res.status(allOk ? 200 : 503).json({
    success: allOk,
    data: {
      backend: 'ok',
      mongodb: dbStatus,
      redis: redisStatus,
      ai: aiStatus,
      livekit: livekitStatus,
      telephony: telephonyStatus,
      callMode: process.env.CALL_MODE,
      aiProvider: process.env.AI_PROVIDER,
    },
  });
});

module.exports = router;
