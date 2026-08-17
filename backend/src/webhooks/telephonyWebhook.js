'use strict';

const Call = require('../models/Call');
const { getTelephonyProvider } = require('../integrations/telephony');
const { finalizeCall } = require('../workers/callWorker');
const { CALL_STATUSES } = require('../constants');
const { emitCallUpdate } = require('../socket');
const logger = require('../utils/logger');

// Idempotency store (use Redis in production for multi-instance)
const processedEvents = new Set();

async function handleTelephonyWebhook(req, res) {
  try {
    const provider = process.env.TELEPHONY_PROVIDER || 'livekit';

    // Verify webhook signature
    const telephonyProvider = getTelephonyProvider();
    if (!telephonyProvider.verifyWebhook(req)) {
      logger.warn('Telephony webhook signature verification failed');
      return res.status(401).json({ success: false, message: 'Invalid webhook signature' });
    }

    if (provider === 'twilio') {
      await handleTwilioWebhook(req, res);
    } else if (provider === 'plivo') {
      await handlePlivoWebhook(req, res);
    } else {
      res.json({ success: true });
    }
  } catch (err) {
    logger.error({ err }, 'Telephony webhook error');
    res.status(500).json({ success: false });
  }
}

async function handleTwilioWebhook(req, res) {
  const { CallSid, CallStatus, CallDuration } = req.body;

  // Idempotency check
  const eventKey = `${CallSid}-${CallStatus}`;
  if (processedEvents.has(eventKey)) {
    logger.info({ eventKey }, 'Duplicate webhook event, skipping');
    return res.status(200).send('<Response></Response>');
  }
  processedEvents.add(eventKey);

  logger.info({ CallSid, CallStatus }, 'Twilio webhook received');

  const call = await Call.findOne({ providerCallId: CallSid });
  if (!call) {
    logger.warn({ CallSid }, 'Twilio webhook: call not found');
    return res.status(200).send('<Response></Response>');
  }

  const callId = call._id.toString();
  const campaignId = call.campaignId.toString();
  const contactId = call.contactId.toString();

  const statusMap = {
    initiated: CALL_STATUSES.INITIATED,
    ringing: CALL_STATUSES.RINGING,
    'in-progress': CALL_STATUSES.IN_PROGRESS,
    completed: CALL_STATUSES.COMPLETED,
    failed: CALL_STATUSES.FAILED,
    busy: CALL_STATUSES.BUSY,
    'no-answer': CALL_STATUSES.NO_ANSWER,
    canceled: CALL_STATUSES.CANCELLED,
  };

  const newStatus = statusMap[CallStatus] || call.status;
  const updates = { status: newStatus };

  if (CallStatus === 'in-progress') updates.answeredAt = new Date();
  if (['completed', 'failed', 'busy', 'no-answer', 'canceled'].includes(CallStatus)) {
    updates.endedAt = new Date();
    updates.duration = parseInt(CallDuration) || 0;
  }

  await Call.findByIdAndUpdate(callId, updates);
  emitCallUpdate(campaignId, { callId, status: newStatus });

  const terminalStatuses = ['completed', 'failed', 'busy', 'no-answer', 'canceled'];
  if (terminalStatuses.includes(CallStatus)) {
    await finalizeCall(callId, campaignId, contactId, newStatus, null, logger);
  }

  res.status(200).send('<Response></Response>');
}

async function handlePlivoWebhook(req, res) {
  const { CallUUID, CallStatus, Duration } = req.body;

  const eventKey = `${CallUUID}-${CallStatus}`;
  if (processedEvents.has(eventKey)) return res.json({ success: true });
  processedEvents.add(eventKey);

  logger.info({ CallUUID, CallStatus }, 'Plivo webhook received');

  const call = await Call.findOne({ providerCallId: CallUUID });
  if (!call) return res.json({ success: true });

  const statusMap = {
    initiated: CALL_STATUSES.INITIATED,
    ringing: CALL_STATUSES.RINGING,
    'in-progress': CALL_STATUSES.IN_PROGRESS,
    answered: CALL_STATUSES.CONNECTED,
    completed: CALL_STATUSES.COMPLETED,
    failed: CALL_STATUSES.FAILED,
    busy: CALL_STATUSES.BUSY,
    'no-answer': CALL_STATUSES.NO_ANSWER,
  };

  const newStatus = statusMap[CallStatus] || call.status;
  await Call.findByIdAndUpdate(call._id, {
    status: newStatus,
    ...(CallStatus === 'answered' && { answeredAt: new Date() }),
    ...(CallStatus === 'completed' && { endedAt: new Date(), duration: parseInt(Duration) || 0 }),
  });

  const terminalStatuses = ['completed', 'failed', 'busy', 'no-answer'];
  if (terminalStatuses.includes(CallStatus)) {
    await finalizeCall(call._id.toString(), call.campaignId.toString(), call.contactId.toString(), newStatus, null, logger);
  }

  res.json({ success: true });
}

/**
 * TwiML endpoint for Twilio to connect call to LiveKit SIP.
 */
async function getTwiML(req, res) {
  const { roomName, callId } = req.query;
  const sipUri = `sip:${roomName}@${process.env.LIVEKIT_SIP_DOMAIN || 'sip.livekit.io'}`;

  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Dial>
    <Sip>${sipUri}</Sip>
  </Dial>
</Response>`;

  res.setHeader('Content-Type', 'text/xml');
  res.send(twiml);
}

module.exports = { handleTelephonyWebhook, getTwiML };
