'use strict';

const { Worker } = require('bullmq');
const { v4: uuidv4 } = require('uuid');
const { QUEUE_NAMES, CALL_STATUSES, CONTACT_STATUSES, RETRYABLE_STATUSES, NON_RETRYABLE_OUTCOMES } = require('../constants');
const { getRedisClient } = require('../config/redis');
const { addRetryJob } = require('../queues');
const { isWithinCallingHours, msUntilNextCallingWindow } = require('../utils/callingHours');
const { getTelephonyProvider } = require('../integrations/telephony');
const { getAIProvider } = require('../integrations/ai');
const Call = require('../models/Call');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const Conversation = require('../models/Conversation');
const { emitCallUpdate, emitCampaignStats } = require('../socket');
const logger = require('../utils/logger');

const CALL_TIMEOUT_MS = (parseInt(process.env.MAX_CALL_DURATION_SECONDS) || 300) * 1000;

async function processCallJob(job) {
  const { campaignId, contactId, callId, attemptNumber = 1, jobId } = job.data;

  const log = logger.child({ campaignId, contactId, callId, jobId, attemptNumber });
  log.info('Processing call job');

  // Load campaign and contact
  const [campaign, contact] = await Promise.all([
    Campaign.findById(campaignId),
    Contact.findById(contactId),
  ]);

  if (!campaign || campaign.deletedAt) {
    log.warn('Campaign not found or deleted, skipping');
    return { skipped: true };
  }

  if (!contact || contact.deletedAt) {
    log.warn('Contact not found or deleted, skipping');
    return { skipped: true };
  }

  // Check campaign status
  if (!['RUNNING'].includes(campaign.status)) {
    log.info({ status: campaign.status }, 'Campaign not running, skipping call');
    await Contact.findByIdAndUpdate(contactId, { status: CONTACT_STATUSES.SKIPPED });
    return { skipped: true };
  }

  // Check calling hours
  if (!isWithinCallingHours(campaign.callingHours)) {
    const delayMs = msUntilNextCallingWindow(campaign.callingHours);
    log.info({ delayMs }, 'Outside calling hours, delaying job');
    await job.moveToDelayed(Date.now() + delayMs);
    return { delayed: true };
  }

  // Idempotency: check if a call is already active for this contact
  const existingActiveCall = await Call.findOne({
    contactId,
    status: { $in: ['INITIATED', 'RINGING', 'CONNECTED', 'IN_PROGRESS'] },
  });

  if (existingActiveCall) {
    log.warn({ existingCallId: existingActiveCall._id }, 'Active call already exists, skipping');
    return { skipped: true };
  }

  // Update contact status
  await Contact.findByIdAndUpdate(contactId, {
    status: CONTACT_STATUSES.CALLING,
    lastAttemptAt: new Date(),
    $inc: { attemptCount: 1 },
  });

  await Campaign.findByIdAndUpdate(campaignId, {
    $inc: { callingContacts: 1, pendingContacts: -1 },
  });

  // Create call record
  const roomName = `call-${callId || uuidv4()}`;
  const call = await Call.create({
    campaignId,
    contactId,
    phoneNumber: contact.phoneNumber,
    provider: process.env.TELEPHONY_PROVIDER || 'livekit',
    status: CALL_STATUSES.INITIATED,
    attemptNumber,
    startedAt: new Date(),
    jobId: job.id,
    livekitRoomName: roomName,
  });

  const actualCallId = call._id.toString();
  log.info({ actualCallId, roomName }, 'Call record created');

  emitCallUpdate(campaignId, { callId: actualCallId, status: CALL_STATUSES.INITIATED, contactId, phoneNumber: contact.phoneNumber });

  try {
    const telephonyProvider = getTelephonyProvider();

    const { providerCallId } = await telephonyProvider.startCall({
      to: contact.phoneNumber,
      from: campaign.callerId || process.env.TELEPHONY_FROM_NUMBER,
      roomName,
      callId: actualCallId,
      metadata: {
        contactName: contact.name,
        campaignName: campaign.name,
        campaignId,
        contactId,
      },
    });

    await Call.findByIdAndUpdate(actualCallId, {
      providerCallId,
      status: CALL_STATUSES.RINGING,
    });

    log.info({ providerCallId }, 'Call initiated with provider');

    // For mock/browser mode: simulate call completion after a delay
    if (['mock', 'browser'].includes(process.env.CALL_MODE)) {
      await simulateMockCall(actualCallId, campaignId, contactId, contact, campaign, log);
    } else {
      // For real telephony: wait for webhook to update call status
      await waitForCallCompletion(actualCallId, log);
    }

  } catch (err) {
    log.error({ err }, 'Call initiation failed');
    await handleCallFailure(actualCallId, campaignId, contactId, campaign, contact, err, attemptNumber, log);
    throw err;
  }

  return { callId: actualCallId };
}

async function simulateMockCall(callId, campaignId, contactId, contact, campaign, log) {
  // Simulate call being answered
  await new Promise(r => setTimeout(r, 2000));

  await Call.findByIdAndUpdate(callId, {
    status: CALL_STATUSES.CONNECTED,
    answeredAt: new Date(),
  });

  await Contact.findByIdAndUpdate(contactId, { status: CONTACT_STATUSES.CONNECTED });
  emitCallUpdate(campaignId, { callId, status: CALL_STATUSES.CONNECTED, contactId });

  // Simulate AI conversation
  const aiProvider = getAIProvider();
  const systemPrompt = buildSystemPrompt(campaign, contact);

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'assistant', content: campaign.openingMessage || `Hello, am I speaking with ${contact.name}?` },
    { role: 'user', content: 'Yes, this is ' + (contact.name || 'the customer') + '.' },
  ];

  const aiResponse = await aiProvider.generateResponse(messages);
  messages.push({ role: 'assistant', content: aiResponse });

  // Simulate customer response
  messages.push({ role: 'user', content: 'I see. Can you tell me more?' });
  const aiResponse2 = await aiProvider.generateResponse(messages);
  messages.push({ role: 'assistant', content: aiResponse2 });

  // Build transcript
  const transcript = [
    { speaker: 'AI', text: campaign.openingMessage || `Hello, am I speaking with ${contact.name}?`, timestamp: new Date() },
    { speaker: 'CUSTOMER', text: `Yes, this is ${contact.name || 'the customer'}.`, timestamp: new Date() },
    { speaker: 'AI', text: aiResponse, timestamp: new Date() },
    { speaker: 'CUSTOMER', text: 'I see. Can you tell me more?', timestamp: new Date() },
    { speaker: 'AI', text: aiResponse2, timestamp: new Date() },
  ];

  const transcriptText = transcript.map(t => `${t.speaker}: ${t.text}`).join('\n');
  const outcome = await aiProvider.generateCallOutcome(transcriptText, campaign.objective);

  const endedAt = new Date();
  const duration = Math.floor((endedAt - new Date()) / 1000) + 30;

  await Call.findByIdAndUpdate(callId, {
    status: CALL_STATUSES.COMPLETED,
    endedAt,
    duration,
    transcript,
    summary: outcome.summary,
    aiOutcome: outcome,
  });

  await Conversation.create({
    callId,
    campaignId,
    contactId,
    messages: messages.map(m => ({ role: m.role, text: m.content, timestamp: new Date() })),
  });

  await finalizeCall(callId, campaignId, contactId, CALL_STATUSES.COMPLETED, outcome, log);
}

async function waitForCallCompletion(callId, log) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      log.warn({ callId }, 'Call timeout reached');
      resolve();
    }, CALL_TIMEOUT_MS);

    // Poll for call completion
    const interval = setInterval(async () => {
      const call = await Call.findById(callId).lean();
      if (!call) {
        clearInterval(interval);
        clearTimeout(timeout);
        resolve();
        return;
      }
      const terminalStatuses = [CALL_STATUSES.COMPLETED, CALL_STATUSES.FAILED, CALL_STATUSES.NO_ANSWER, CALL_STATUSES.BUSY, CALL_STATUSES.CANCELLED];
      if (terminalStatuses.includes(call.status)) {
        clearInterval(interval);
        clearTimeout(timeout);
        resolve();
      }
    }, 5000);
  });
}

async function handleCallFailure(callId, campaignId, contactId, campaign, contact, err, attemptNumber, log) {
  const failureReason = err.message || 'Unknown error';

  await Call.findByIdAndUpdate(callId, {
    status: CALL_STATUSES.FAILED,
    endedAt: new Date(),
    failureReason,
  });

  await finalizeCall(callId, campaignId, contactId, CALL_STATUSES.FAILED, null, log);

  // Schedule retry if applicable
  const maxRetries = campaign.maxRetries ?? parseInt(process.env.MAX_RETRIES) ?? 2;
  if (attemptNumber < maxRetries + 1) {
    const retryDelay = (campaign.retryDelay || parseInt(process.env.RETRY_DELAY_SECONDS) || 300) * 1000;
    log.info({ attemptNumber, maxRetries, retryDelay }, 'Scheduling retry');
    await addRetryJob({ campaignId, contactId, attemptNumber: attemptNumber + 1 }, retryDelay);
  }
}

async function finalizeCall(callId, campaignId, contactId, callStatus, outcome, log) {
  const contactStatus = mapCallStatusToContactStatus(callStatus);
  const contactOutcome = outcome?.outcome || null;

  await Contact.findByIdAndUpdate(contactId, {
    status: contactStatus,
    outcome: contactOutcome,
    lastCallId: callId,
  });

  // Update campaign stats
  const statUpdate = { $inc: { callingContacts: -1 } };
  switch (callStatus) {
    case CALL_STATUSES.COMPLETED: statUpdate.$inc.completedContacts = 1; break;
    case CALL_STATUSES.FAILED: statUpdate.$inc.failedContacts = 1; break;
    case CALL_STATUSES.NO_ANSWER: statUpdate.$inc.noAnswerContacts = 1; break;
    case CALL_STATUSES.BUSY: statUpdate.$inc.busyContacts = 1; break;
  }

  if (outcome?.outcome === 'INTERESTED') statUpdate.$inc.interestedContacts = 1;
  if (outcome?.outcome === 'NOT_INTERESTED') statUpdate.$inc.notInterestedContacts = 1;

  const updatedCampaign = await Campaign.findByIdAndUpdate(campaignId, statUpdate, { new: true });

  emitCallUpdate(campaignId, { callId, status: callStatus, contactId, outcome });
  emitCampaignStats(campaignId, updatedCampaign);

  // Check if campaign is complete
  if (updatedCampaign && updatedCampaign.pendingContacts <= 0 && updatedCampaign.queuedContacts <= 0 && updatedCampaign.callingContacts <= 0) {
    await Campaign.findByIdAndUpdate(campaignId, { status: 'COMPLETED', completedAt: new Date() });
    log.info({ campaignId }, 'Campaign completed');
  }
}

function mapCallStatusToContactStatus(callStatus) {
  const map = {
    [CALL_STATUSES.COMPLETED]: CONTACT_STATUSES.COMPLETED,
    [CALL_STATUSES.FAILED]: CONTACT_STATUSES.FAILED,
    [CALL_STATUSES.NO_ANSWER]: CONTACT_STATUSES.NO_ANSWER,
    [CALL_STATUSES.BUSY]: CONTACT_STATUSES.BUSY,
    [CALL_STATUSES.CANCELLED]: CONTACT_STATUSES.SKIPPED,
  };
  return map[callStatus] || CONTACT_STATUSES.FAILED;
}

function buildSystemPrompt(campaign, contact) {
  const disclosure = campaign.aiDisclosureEnabled
    ? 'You are an AI voice assistant. You must disclose that you are an AI if asked directly.'
    : '';

  return `${campaign.agentPrompt || ''}

${disclosure}

Campaign: ${campaign.name}
Objective: ${campaign.objective || ''}
Customer Name: ${contact.name || 'Customer'}
Phone: ${contact.phoneNumber}
Company: ${contact.company || ''}

${campaign.callScript || ''}

Keep responses short and natural for voice conversation. Be polite and professional.
If the customer asks to end the call or says they are not interested, respect their request and end the call politely.`.trim();
}

function createCallWorker() {
  const redisClient = getRedisClient();
  if (!redisClient) {
    logger.warn('Redis unavailable — BullMQ workers not started');
    return { worker: null, retryWorker: null };
  }

  const concurrency = parseInt(process.env.CALL_CONCURRENCY) || 1;

  const worker = new Worker(
    QUEUE_NAMES.CALL,
    processCallJob,
    {
      connection: { client: redisClient },
      concurrency,
      limiter: { max: concurrency, duration: 1000 },
    }
  );

  worker.on('completed', job => logger.info({ jobId: job.id }, 'Call job completed'));
  worker.on('failed', (job, err) => logger.error({ jobId: job?.id, err }, 'Call job failed'));
  worker.on('error', err => logger.error({ err }, 'Call worker error'));

  const retryWorker = new Worker(
    QUEUE_NAMES.RETRY,
    async job => {
      const { campaignId, contactId, attemptNumber } = job.data;
      const { addCallJob } = require('../queues');

      const contact = await Contact.findById(contactId);
      if (!contact) return;

      if ([CONTACT_STATUSES.COMPLETED, CONTACT_STATUSES.INVALID, CONTACT_STATUSES.SKIPPED].includes(contact.status)) return;

      const campaign = await Campaign.findById(campaignId);
      if (!campaign || campaign.status !== 'RUNNING') return;

      await Contact.findByIdAndUpdate(contactId, { status: CONTACT_STATUSES.QUEUED });
      await addCallJob({ campaignId, contactId, attemptNumber }, { jobId: `retry-${contactId}-${attemptNumber}` });
      logger.info({ campaignId, contactId, attemptNumber }, 'Retry job added to call queue');
    },
    { connection: { client: redisClient }, concurrency: 5 }
  );

  retryWorker.on('error', err => logger.error({ err }, 'Retry worker error'));

  return { worker, retryWorker };
}

module.exports = { createCallWorker, processCallJob, buildSystemPrompt, finalizeCall };
