'use strict';

const callService = require('../services/callService');

async function getCalls(req, res, next) {
  try {
    const { page = 1, limit = 20, campaignId, status, contactId } = req.query;
    const filters = {};
    if (campaignId) filters.campaignId = campaignId;
    if (status) filters.status = status;
    if (contactId) filters.contactId = contactId;
    const result = await callService.getCalls(filters, { page: +page, limit: +limit });
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}

async function getCallById(req, res, next) {
  try {
    const call = await callService.getCallById(req.params.id);
    res.json({ success: true, data: call });
  } catch (err) { next(err); }
}

async function retryCall(req, res, next) {
  try {
    const result = await callService.retryCall(req.params.id);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}

module.exports = { getCalls, getCallById, retryCall };
