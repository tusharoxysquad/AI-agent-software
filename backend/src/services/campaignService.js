'use strict';

const campaignRepository = require('../repositories/campaignRepository');
const contactRepository = require('../repositories/contactRepository');
const Contact = require('../models/Contact');
const { addCallJob, drainCampaignJobs, pauseCallQueue, resumeCallQueue } = require('../queues');
const { CAMPAIGN_STATUSES, CONTACT_STATUSES } = require('../constants');
const { AppError } = require('../utils/AppError');
const { emitCampaignStats } = require('../socket');
const logger = require('../utils/logger');

class CampaignService {
  async createCampaign(data, userId) {
    return campaignRepository.create({ ...data, createdBy: userId });
  }

  async getCampaigns(filters, options) {
    return campaignRepository.findAll(filters, options);
  }

  async getCampaignById(id) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign) throw new AppError('Campaign not found', 404, 'CAMPAIGN_NOT_FOUND');
    return campaign;
  }

  async updateCampaign(id, data) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign) throw new AppError('Campaign not found', 404, 'CAMPAIGN_NOT_FOUND');
    if (['RUNNING', 'COMPLETED'].includes(campaign.status)) {
      throw new AppError('Cannot update a running or completed campaign', 400, 'CAMPAIGN_UPDATE_FORBIDDEN');
    }
    return campaignRepository.update(id, data);
  }

  async deleteCampaign(id) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign) throw new AppError('Campaign not found', 404, 'CAMPAIGN_NOT_FOUND');
    return campaignRepository.softDelete(id);
  }

  async startCampaign(id) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign) throw new AppError('Campaign not found', 404, 'CAMPAIGN_NOT_FOUND');

    if (!['DRAFT', 'READY', 'PAUSED', 'STOPPED'].includes(campaign.status)) {
      throw new AppError(`Cannot start campaign in status: ${campaign.status}`, 400, 'CAMPAIGN_START_FAILED');
    }

    if (campaign.totalContacts === 0) {
      throw new AppError('Campaign has no contacts', 400, 'CAMPAIGN_NO_CONTACTS');
    }

    // Queue all pending contacts
    const pendingContacts = await contactRepository.findPendingForCampaign(id, 10000);

    if (pendingContacts.length === 0 && campaign.status !== 'PAUSED') {
      throw new AppError('No pending contacts to call', 400, 'CAMPAIGN_NO_PENDING_CONTACTS');
    }

    // Update campaign status
    await campaignRepository.update(id, {
      status: CAMPAIGN_STATUSES.RUNNING,
      startedAt: campaign.startedAt || new Date(),
      pausedAt: null,
    });

    // Add jobs to queue
    let queued = 0;
    for (const contact of pendingContacts) {
      await Contact.findByIdAndUpdate(contact._id, { status: CONTACT_STATUSES.QUEUED });
      await addCallJob(
        { campaignId: id, contactId: contact._id.toString(), attemptNumber: 1 },
        { jobId: `call-${contact._id}-1` }
      );
      queued++;
    }

    await campaignRepository.update(id, {
      $inc: { queuedContacts: queued, pendingContacts: -queued },
    });

    logger.info({ campaignId: id, queued }, 'Campaign started, contacts queued');
    return campaignRepository.findById(id);
  }

  async pauseCampaign(id) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign) throw new AppError('Campaign not found', 404, 'CAMPAIGN_NOT_FOUND');
    if (campaign.status !== CAMPAIGN_STATUSES.RUNNING) {
      throw new AppError('Campaign is not running', 400, 'CAMPAIGN_NOT_RUNNING');
    }

    await campaignRepository.update(id, { status: CAMPAIGN_STATUSES.PAUSED, pausedAt: new Date() });
    logger.info({ campaignId: id }, 'Campaign paused');
    return campaignRepository.findById(id);
  }

  async resumeCampaign(id) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign) throw new AppError('Campaign not found', 404, 'CAMPAIGN_NOT_FOUND');
    if (campaign.status !== CAMPAIGN_STATUSES.PAUSED) {
      throw new AppError('Campaign is not paused', 400, 'CAMPAIGN_NOT_PAUSED');
    }

    await campaignRepository.update(id, { status: CAMPAIGN_STATUSES.RUNNING, pausedAt: null });
    logger.info({ campaignId: id }, 'Campaign resumed');
    return campaignRepository.findById(id);
  }

  async stopCampaign(id) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign) throw new AppError('Campaign not found', 404, 'CAMPAIGN_NOT_FOUND');
    if (['COMPLETED', 'STOPPED', 'DRAFT'].includes(campaign.status)) {
      throw new AppError(`Campaign is already ${campaign.status}`, 400, 'CAMPAIGN_ALREADY_STOPPED');
    }

    // Drain pending jobs for this campaign
    const drained = await drainCampaignJobs(id);

    // Mark queued contacts as pending again
    await Contact.updateMany(
      { campaignId: id, status: CONTACT_STATUSES.QUEUED },
      { status: CONTACT_STATUSES.PENDING }
    );

    await campaignRepository.update(id, { status: CAMPAIGN_STATUSES.STOPPED, stoppedAt: new Date() });
    logger.info({ campaignId: id, drained }, 'Campaign stopped');
    return campaignRepository.findById(id);
  }

  async getCampaignStats(id) {
    const campaign = await campaignRepository.findById(id);
    if (!campaign) throw new AppError('Campaign not found', 404, 'CAMPAIGN_NOT_FOUND');

    const callRepository = require('../repositories/callRepository');
    const [callStats, callsOverTime] = await Promise.all([
      callRepository.getCallStats(id),
      callRepository.getCallsOverTime(id),
    ]);

    return { campaign, callStats, callsOverTime };
  }
}

module.exports = new CampaignService();
