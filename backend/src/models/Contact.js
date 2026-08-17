'use strict';

const mongoose = require('mongoose');

const CONTACT_STATUSES = [
  'PENDING', 'QUEUED', 'CALLING', 'CONNECTED',
  'COMPLETED', 'FAILED', 'NO_ANSWER', 'BUSY',
  'INVALID', 'SKIPPED',
];

const contactSchema = new mongoose.Schema(
  {
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
    name: { type: String, default: '', trim: true },
    phoneNumber: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    company: { type: String, default: '', trim: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, enum: CONTACT_STATUSES, default: 'PENDING' },
    attemptCount: { type: Number, default: 0 },
    lastAttemptAt: { type: Date },
    lastCallId: { type: mongoose.Schema.Types.ObjectId, ref: 'Call' },
    outcome: { type: String, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

contactSchema.index({ campaignId: 1, status: 1 });
contactSchema.index({ phoneNumber: 1, campaignId: 1 }, { unique: true });
contactSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Contact', contactSchema);
module.exports.CONTACT_STATUSES = CONTACT_STATUSES;
