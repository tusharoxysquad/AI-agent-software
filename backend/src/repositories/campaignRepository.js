'use strict';

const Campaign = require('../models/Campaign');

class CampaignRepository {
  async create(data) {
    return Campaign.create(data);
  }

  async findById(id) {
    return Campaign.findOne({ _id: id, deletedAt: null });
  }

  async findAll(filters = {}, options = {}) {
    const query = { deletedAt: null, ...filters };
    const { page = 1, limit = 20, sort = { createdAt: -1 } } = options;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      Campaign.find(query).sort(sort).skip(skip).limit(limit).lean(),
      Campaign.countDocuments(query),
    ]);

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async update(id, data) {
    return Campaign.findOneAndUpdate({ _id: id, deletedAt: null }, data, { new: true });
  }

  async softDelete(id) {
    return Campaign.findByIdAndUpdate(id, { deletedAt: new Date() }, { new: true });
  }

  async updateStats(id, statUpdate) {
    return Campaign.findByIdAndUpdate(id, statUpdate, { new: true });
  }
}

module.exports = new CampaignRepository();
