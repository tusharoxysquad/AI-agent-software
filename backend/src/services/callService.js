'use strict';

const callRepository = require('../repositories/callRepository');
const Call = require('../models/Call');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const { AppError } = require('../utils/AppError');
const { addCallJob } = require('../queues');
const { CONTACT_STATUSES } = require('../constants');
const logger = require('../utils/logger');

class CallService {
  async getCalls(filters, options) {
    return callRepository.findAll(filters, options);
  }

  async getCallById(id) {
    const call = await callRepository.findById(id);
    if (!call) throw new AppError('Call not found', 404, 'CALL_NOT_FOUND');
    return call;
  }

  async retryCall(callId) {
    const call = await Call.findById(callId).populate('contactId').populate('campaignId');
    if (!call) throw new AppError('Call not found', 404, 'CALL_NOT_FOUND');

    const campaign = call.campaignId;
    const contact = call.contactId;

    if (!['FAILED', 'NO_ANSWER', 'BUSY'].includes(call.status)) {
      throw new AppError('Call cannot be retried in its current status', 400, 'CALL_RETRY_INVALID');
    }

    const maxRetries = campaign.maxRetries ?? 2;
    if (call.attemptNumber >= maxRetries + 1) {
      throw new AppError('Maximum retry attempts reached', 400, 'MAX_RETRIES_REACHED');
    }

    await Contact.findByIdAndUpdate(contact._id, { status: CONTACT_STATUSES.QUEUED });
    const newAttempt = call.attemptNumber + 1;
    await addCallJob(
      { campaignId: campaign._id.toString(), contactId: contact._id.toString(), attemptNumber: newAttempt },
      { jobId: `retry-manual-${contact._id}-${newAttempt}` }
    );

    logger.info({ callId, newAttempt }, 'Manual retry scheduled');
    return { scheduled: true, attemptNumber: newAttempt };
  }

  async updateCallFromWebhook(providerCallId, updates) {
    const call = await callRepository.findByProviderCallId(providerCallId);
    if (!call) {
      logger.warn({ providerCallId }, 'Webhook: call not found');
      return null;
    }
    return callRepository.update(call._id, updates);
  }
}

module.exports = new CallService();
