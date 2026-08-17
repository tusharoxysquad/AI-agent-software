'use strict';

const Contact = require('../models/Contact');

class ContactRepository {
  async bulkCreate(contacts) {
    return Contact.insertMany(contacts, { ordered: false });
  }

  async findById(id) {
    return Contact.findOne({ _id: id, deletedAt: null });
  }

  async findAll(filters = {}, options = {}) {
    const query = { deletedAt: null, ...filters };
    const { page = 1, limit = 20, sort = { createdAt: -1 } } = options;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      Contact.find(query).sort(sort).skip(skip).limit(limit).populate('lastCallId', 'status duration aiOutcome').lean(),
      Contact.countDocuments(query),
    ]);

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async findPendingForCampaign(campaignId, limit = 100) {
    return Contact.find({ campaignId, status: 'PENDING', deletedAt: null }).limit(limit);
  }

  async countByCampaign(campaignId) {
    return Contact.aggregate([
      { $match: { campaignId: require('mongoose').Types.ObjectId.createFromHexString(campaignId), deletedAt: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
  }

  async softDelete(id) {
    return Contact.findByIdAndUpdate(id, { deletedAt: new Date() }, { new: true });
  }

  async softDeleteByCampaign(campaignId) {
    return Contact.updateMany({ campaignId }, { deletedAt: new Date() });
  }
}

module.exports = new ContactRepository();
