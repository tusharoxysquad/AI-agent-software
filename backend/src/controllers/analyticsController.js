'use strict';

/**
 * Analytics Controller
 * Provides aggregated data for the analytics dashboard.
 */

const Call = require('../models/Call');
const Campaign = require('../models/Campaign');
const Contact = require('../models/Contact');
const mongoose = require('mongoose');

async function getOverallStats(req, res, next) {
  try {
    const [campaignStats, callStats, contactStats] = await Promise.all([
      Campaign.aggregate([
        { $match: { deletedAt: null } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Call.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 }, avgDuration: { $avg: '$duration' } } },
      ]),
      Contact.aggregate([
        { $match: { deletedAt: null } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    res.json({
      success: true,
      data: { campaignStats, callStats, contactStats },
    });
  } catch (err) { next(err); }
}

async function getCallsOverTime(req, res, next) {
  try {
    const { days = 30, campaignId } = req.query;
    const since = new Date(Date.now() - parseInt(days) * 24 * 60 * 60 * 1000);

    const match = { createdAt: { $gte: since } };
    if (campaignId) match.campaignId = new mongoose.Types.ObjectId(campaignId);

    const data = await Call.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'FAILED'] }, 1, 0] } },
          noAnswer: { $sum: { $cond: [{ $eq: ['$status', 'NO_ANSWER'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({ success: true, data });
  } catch (err) { next(err); }
}

async function getOutcomeDistribution(req, res, next) {
  try {
    const { campaignId } = req.query;
    const match = {};
    if (campaignId) match.campaignId = new mongoose.Types.ObjectId(campaignId);

    const data = await Call.aggregate([
      { $match: { ...match, 'aiOutcome.outcome': { $exists: true, $ne: null } } },
      { $group: { _id: '$aiOutcome.outcome', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    res.json({ success: true, data });
  } catch (err) { next(err); }
}

async function getCampaignPerformance(req, res, next) {
  try {
    const campaigns = await Campaign.find({ deletedAt: null })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    const data = campaigns.map((c) => ({
      name: c.name.length > 20 ? c.name.slice(0, 20) + '…' : c.name,
      id: c._id,
      total: c.totalContacts,
      completed: c.completedContacts,
      failed: c.failedContacts,
      interested: c.interestedContacts,
      successRate: c.totalContacts > 0
        ? Math.round((c.completedContacts / c.totalContacts) * 100)
        : 0,
    }));

    res.json({ success: true, data });
  } catch (err) { next(err); }
}

async function getDurationStats(req, res, next) {
  try {
    const { campaignId } = req.query;
    const match = { status: 'COMPLETED', duration: { $gt: 0 } };
    if (campaignId) match.campaignId = new mongoose.Types.ObjectId(campaignId);

    const [result] = await Call.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          avgDuration: { $avg: '$duration' },
          minDuration: { $min: '$duration' },
          maxDuration: { $max: '$duration' },
          totalDuration: { $sum: '$duration' },
          count: { $sum: 1 },
        },
      },
    ]);

    res.json({
      success: true,
      data: result || { avgDuration: 0, minDuration: 0, maxDuration: 0, totalDuration: 0, count: 0 },
    });
  } catch (err) { next(err); }
}

module.exports = { getOverallStats, getCallsOverTime, getOutcomeDistribution, getCampaignPerformance, getDurationStats };
