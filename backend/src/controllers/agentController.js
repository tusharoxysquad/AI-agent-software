'use strict';

const { AccessToken } = require('livekit-server-sdk');
const { getAIProvider } = require('../integrations/ai');
const { getTelephonyProvider } = require('../integrations/telephony');
const { AppError } = require('../utils/AppError');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

/**
 * Generate a LiveKit token for the browser-based AI agent test.
 */
async function getAgentTestToken(req, res, next) {
  try {
    if (!process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET) {
      throw new AppError('LiveKit is not configured', 503, 'LIVEKIT_NOT_CONFIGURED');
    }

    const roomName = `test-${req.user._id}-${uuidv4()}`;
    const identity = `admin-${req.user._id}`;

    const at = new AccessToken(
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET,
      { identity, name: req.user.name, ttl: '1h' }
    );
    at.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });
    const token = await at.toJwt();

    res.json({
      success: true,
      data: {
        token,
        roomName,
        livekitUrl: process.env.LIVEKIT_URL,
        identity,
      },
    });
  } catch (err) { next(err); }
}

/**
 * Test AI response generation.
 */
async function testAI(req, res, next) {
  try {
    const { message, systemPrompt } = req.body;
    const aiProvider = getAIProvider();
    const messages = [
      { role: 'system', content: systemPrompt || 'You are a helpful AI assistant.' },
      { role: 'user', content: message || 'Hello' },
    ];
    const response = await aiProvider.generateResponse(messages);
    res.json({ success: true, data: { response } });
  } catch (err) { next(err); }
}

/**
 * Get agent/service status.
 */
async function getAgentStatus(req, res, next) {
  try {
    const aiProvider = getAIProvider();
    const aiHealthy = await aiProvider.healthCheck();

    res.json({
      success: true,
      data: {
        ai: aiHealthy ? 'ok' : 'error',
        provider: process.env.AI_PROVIDER,
        callMode: process.env.CALL_MODE,
        telephonyProvider: process.env.TELEPHONY_PROVIDER,
      },
    });
  } catch (err) { next(err); }
}

module.exports = { getAgentTestToken, testAI, getAgentStatus };
