'use strict';

const Call = require('../models/Call');

class CallRepository {
  async findById(id) {
    return Call.findById(id).populate('contactId', 'name phoneNumber email company').populate('campaignId', 'name');
  }

  async findAll(filters = {}, options = {}) {
    const query = { ...filters };
    const { page = 1, limit = 20, sort = { createdAt: -1 } } = options;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      Call.find(query).sort(sort).skip(skip).limit(limit)
        .populate('contactId', 'name phoneNumber email')
        .populate('campaignId', 'name')
        .lean(),
      Call.countDocuments(query),
    ]);

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async findByProviderCallId(providerCallId) {
    return Call.findOne({ providerCallId });
  }

  async update(id, data) {
    return Call.findByIdAndUpdate(id, data, { new: true });
  }

  async getCallStats(campaignId) {
    return Call.aggregate([
      { $match: { campaignId: require('mongoose').Types.ObjectId.createFromHexString(campaignId) } },
      { $group: { _id: '$status', count: { $sum: 1 }, avgDuration: { $avg: '$duration' } } },
    ]);
  }

  async getCallsOverTime(campaignId, days = 7) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return Call.aggregate([
      { $match: { campaignId: require('mongoose').Types.ObjectId.createFromHexString(campaignId), createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
  }
}

module.exports = new CallRepository();
