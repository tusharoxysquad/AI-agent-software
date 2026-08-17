'use strict';

const campaignService = require('../services/campaignService');

async function createCampaign(req, res, next) {
  try {
    const campaign = await campaignService.createCampaign(req.validated.body, req.user._id);
    res.status(201).json({ success: true, data: campaign });
  } catch (err) { next(err); }
}

async function getCampaigns(req, res, next) {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const filters = {};
    if (status) filters.status = status;
    const result = await campaignService.getCampaigns(filters, { page: +page, limit: +limit });
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}

async function getCampaignById(req, res, next) {
  try {
    const campaign = await campaignService.getCampaignById(req.params.id);
    res.json({ success: true, data: campaign });
  } catch (err) { next(err); }
}

async function updateCampaign(req, res, next) {
  try {
    const campaign = await campaignService.updateCampaign(req.params.id, req.body);
    res.json({ success: true, data: campaign });
  } catch (err) { next(err); }
}

async function deleteCampaign(req, res, next) {
  try {
    await campaignService.deleteCampaign(req.params.id);
    res.json({ success: true, message: 'Campaign deleted' });
  } catch (err) { next(err); }
}

async function startCampaign(req, res, next) {
  try {
    const campaign = await campaignService.startCampaign(req.params.id);
    res.json({ success: true, data: campaign });
  } catch (err) { next(err); }
}

async function pauseCampaign(req, res, next) {
  try {
    const campaign = await campaignService.pauseCampaign(req.params.id);
    res.json({ success: true, data: campaign });
  } catch (err) { next(err); }
}

async function resumeCampaign(req, res, next) {
  try {
    const campaign = await campaignService.resumeCampaign(req.params.id);
    res.json({ success: true, data: campaign });
  } catch (err) { next(err); }
}

async function stopCampaign(req, res, next) {
  try {
    const campaign = await campaignService.stopCampaign(req.params.id);
    res.json({ success: true, data: campaign });
  } catch (err) { next(err); }
}

async function getCampaignStats(req, res, next) {
  try {
    const stats = await campaignService.getCampaignStats(req.params.id);
    res.json({ success: true, data: stats });
  } catch (err) { next(err); }
}

module.exports = {
  createCampaign, getCampaigns, getCampaignById, updateCampaign,
  deleteCampaign, startCampaign, pauseCampaign, resumeCampaign,
  stopCampaign, getCampaignStats,
};
