'use strict';

const mongoose = require('mongoose');

const CALL_STATUSES = [
  'INITIATED', 'RINGING', 'CONNECTED', 'IN_PROGRESS',
  'COMPLETED', 'FAILED', 'NO_ANSWER', 'BUSY', 'CANCELLED',
];

const callSchema = new mongoose.Schema(
  {
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
    contactId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true, index: true },
    phoneNumber: { type: String, required: true },
    provider: { type: String, default: '' },
    providerCallId: { type: String, default: '', index: true },
    livekitRoomName: { type: String, default: '' },
    status: { type: String, enum: CALL_STATUSES, default: 'INITIATED' },
    attemptNumber: { type: Number, default: 1 },
    startedAt: { type: Date },
    answeredAt: { type: Date },
    endedAt: { type: Date },
    duration: { type: Number, default: 0 }, // seconds
    transcript: [
      {
        speaker: { type: String, enum: ['AI', 'CUSTOMER', 'SYSTEM'] },
        text: { type: String },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    summary: { type: String, default: '' },
    recordingUrl: { type: String, default: '' },
    aiOutcome: { type: mongoose.Schema.Types.Mixed, default: null },
    failureReason: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Idempotency
    jobId: { type: String, default: '', index: true },
  },
  { timestamps: true }
);

callSchema.index({ campaignId: 1, status: 1 });
callSchema.index({ providerCallId: 1 }, { sparse: true });
callSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Call', callSchema);
module.exports.CALL_STATUSES = CALL_STATUSES;
