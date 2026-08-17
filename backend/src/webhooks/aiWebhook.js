'use strict';

/**
 * AI webhook handler.
 * Called by the LiveKit AI Agent service to:
 *  - Save tool outcomes (mark_interested, mark_not_interested, etc.)
 *  - Save inline notes/responses from the AI
 */

const Call = require('../models/Call');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const Conversation = require('../models/Conversation');
const { emitCallUpdate, emitCampaignStats, emitTranscriptUpdate } = require('../socket');
const { CALL_STATUSES } = require('../constants');
const logger = require('../utils/logger');

/**
 * Verify the internal agent secret header.
 */
function verifyAgentSecret(req) {
  const secret = process.env.BACKEND_API_SECRET || '';
  if (!secret) return true; // No secret configured — allow (dev mode)
  return req.headers['x-agent-secret'] === secret;
}

/**
 * POST /api/webhooks/ai/transcript
 * Save a single transcript message (called by agent per utterance).
 * This is already handled in livekitWebhook.js but kept here for backward compat.
 */
async function saveTranscript(req, res) {
  try {
    if (!verifyAgentSecret(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
    const { callId, speaker, text } = req.body;
    if (!callId || !speaker || !text) {
      return res.status(400).json({ success: false, message: 'callId, speaker, text required' });
    }

    const message = { speaker, text, timestamp: new Date() };
    await Call.findByIdAndUpdate(callId, { $push: { transcript: message } });

    const call = await Call.findById(callId).select('campaignId').lean();
    if (call) {
      emitTranscriptUpdate(callId, message);
      emitCallUpdate(call.campaignId.toString(), { callId, transcriptMessage: message });
    }
    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, 'AI transcript webhook error');
    res.status(500).json({ success: false });
  }
}

/**
 * POST /api/webhooks/ai/outcome
 * Called by agent tools: mark_interested, mark_not_interested, schedule_followup, request_human.
 */
async function saveOutcome(req, res) {
  try {
    if (!verifyAgentSecret(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
    const { callId, outcome, notes, reason, preferredTime } = req.body;
    if (!callId || !outcome) {
      return res.status(400).json({ success: false, message: 'callId and outcome required' });
    }

    const valid = ['INTERESTED', 'NOT_INTERESTED', 'CALL_BACK', 'QUALIFIED', 'NOT_QUALIFIED',
      'WRONG_NUMBER', 'DO_NOT_CALL', 'NO_RESPONSE', 'OTHER'];
    if (!valid.includes(outcome)) {
      return res.status(400).json({ success: false, message: `Invalid outcome: ${outcome}` });
    }

    const aiOutcome = {
      outcome,
      notes: notes || reason || null,
      preferredTime: preferredTime || null,
      timestamp: new Date(),
    };

    await Call.findByIdAndUpdate(callId, { aiOutcome });

    // Also update contact if we have contact info
    const call = await Call.findById(callId).select('campaignId contactId').lean();
    if (call) {
      await Contact.findByIdAndUpdate(call.contactId, { outcome });
      emitCallUpdate(call.campaignId.toString(), { callId, outcome: aiOutcome });
    }

    logger.info({ callId, outcome }, 'AI outcome saved');
    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, 'AI outcome webhook error');
    res.status(500).json({ success: false });
  }
}

/**
 * POST /api/webhooks/ai/note
 * Called by save_customer_response tool to persist arbitrary key-value data.
 */
async function saveNote(req, res) {
  try {
    if (!verifyAgentSecret(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
    const { callId, key, value } = req.body;
    if (!callId || !key) return res.status(400).json({ success: false, message: 'callId and key required' });

    await Call.findByIdAndUpdate(callId, { [`metadata.${key}`]: value });
    logger.info({ callId, key }, 'AI note saved');
    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, 'AI note webhook error');
    res.status(500).json({ success: false });
  }
}

/**
 * POST /api/webhooks/ai/tool
 * General tool-call event log (used for auditing all tool invocations).
 */
async function logToolCall(req, res) {
  try {
    if (!verifyAgentSecret(req)) return res.status(401).json({ success: false, message: 'Unauthorized' });
    const { callId, toolName, toolArgs } = req.body;
    logger.info({ callId, toolName, toolArgs }, 'AI tool called');
    // Store tool call in call metadata for audit trail
    if (callId && toolName) {
      await Call.findByIdAndUpdate(callId, {
        $push: { 'metadata.toolCalls': { tool: toolName, args: toolArgs, timestamp: new Date() } },
      });
    }
    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, 'AI tool log error');
    res.status(500).json({ success: false });
  }
}

module.exports = { saveTranscript, saveOutcome, saveNote, logToolCall };
