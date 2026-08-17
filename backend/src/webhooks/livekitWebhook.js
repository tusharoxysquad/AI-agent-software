'use strict';

const { WebhookReceiver } = require('livekit-server-sdk');
const Call = require('../models/Call');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const Conversation = require('../models/Conversation');
const { getAIProvider } = require('../integrations/ai');
const { emitCallUpdate, emitCampaignStats, emitTranscriptUpdate } = require('../socket');
const { finalizeCall } = require('../workers/callWorker');
const { CALL_STATUSES } = require('../constants');
const logger = require('../utils/logger');

const receiver = new WebhookReceiver(
  process.env.LIVEKIT_API_KEY || '',
  process.env.LIVEKIT_API_SECRET || ''
);

async function handleLiveKitWebhook(req, res) {
  try {
    // Verify LiveKit webhook signature
    const body = req.rawBody || JSON.stringify(req.body);
    let event;
    try {
      event = await receiver.receive(body, req.headers['authorization']);
    } catch (err) {
      logger.warn({ err }, 'LiveKit webhook signature verification failed');
      return res.status(401).json({ success: false, message: 'Invalid webhook signature' });
    }

    logger.info({ eventType: event.event, room: event.room?.name }, 'LiveKit webhook received');

    const roomName = event.room?.name;
    if (!roomName) return res.json({ success: true });

    // Find call by room name
    const call = await Call.findOne({ livekitRoomName: roomName });
    if (!call) {
      logger.warn({ roomName }, 'LiveKit webhook: no call found for room');
      return res.json({ success: true });
    }

    const callId = call._id.toString();
    const campaignId = call.campaignId.toString();

    switch (event.event) {
      case 'room_started':
        await Call.findByIdAndUpdate(callId, { status: CALL_STATUSES.CONNECTED, answeredAt: new Date() });
        emitCallUpdate(campaignId, { callId, status: CALL_STATUSES.CONNECTED });
        break;

      case 'participant_joined':
        if (event.participant?.identity?.startsWith('customer-')) {
          await Call.findByIdAndUpdate(callId, { status: CALL_STATUSES.IN_PROGRESS, answeredAt: new Date() });
          emitCallUpdate(campaignId, { callId, status: CALL_STATUSES.IN_PROGRESS });
        }
        break;

      case 'room_finished': {
        // Generate outcome if call was in progress
        const updatedCall = await Call.findById(callId);
        if (updatedCall && !['COMPLETED', 'FAILED', 'NO_ANSWER', 'BUSY'].includes(updatedCall.status)) {
          const transcriptText = (updatedCall.transcript || []).map(t => `${t.speaker}: ${t.text}`).join('\n');
          let outcome = null;

          if (transcriptText) {
            try {
              const aiProvider = getAIProvider();
              const campaign = await Campaign.findById(campaignId);
              outcome = await aiProvider.generateCallOutcome(transcriptText, campaign?.objective || '');
            } catch (err) {
              logger.error({ err }, 'Failed to generate call outcome from webhook');
            }
          }

          const endedAt = new Date();
          const duration = updatedCall.answeredAt
            ? Math.floor((endedAt - updatedCall.answeredAt) / 1000)
            : 0;

          await Call.findByIdAndUpdate(callId, {
            status: CALL_STATUSES.COMPLETED,
            endedAt,
            duration,
            ...(outcome && { summary: outcome.summary, aiOutcome: outcome }),
          });

          await finalizeCall(callId, campaignId, call.contactId.toString(), CALL_STATUSES.COMPLETED, outcome, logger);
        }
        break;
      }

      case 'track_published':
        // Could be used to detect when customer starts speaking
        break;
    }

    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, 'LiveKit webhook error');
    res.status(500).json({ success: false });
  }
}

/**
 * Called by AI agent to save transcript messages in real-time.
 */
async function saveTranscriptMessage(req, res) {
  try {
    const { callId, speaker, text } = req.body;
    if (!callId || !speaker || !text) {
      return res.status(400).json({ success: false, message: 'callId, speaker, text required' });
    }

    const message = { speaker, text, timestamp: new Date() };
    await Call.findByIdAndUpdate(callId, { $push: { transcript: message } });

    const call = await Call.findById(callId).select('campaignId');
    if (call) {
      emitTranscriptUpdate(callId, message);
      emitCallUpdate(call.campaignId.toString(), { callId, transcriptMessage: message });
    }

    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, 'Save transcript error');
    res.status(500).json({ success: false });
  }
}

module.exports = { handleLiveKitWebhook, saveTranscriptMessage };
