'use strict';

const mongoose = require('mongoose');

const CAMPAIGN_STATUSES = ['DRAFT', 'READY', 'RUNNING', 'PAUSED', 'STOPPED', 'COMPLETED', 'FAILED'];

const callingHoursSchema = new mongoose.Schema(
  {
    start: { type: String, default: '09:00' },
    end: { type: String, default: '18:00' },
    timezone: { type: String, default: 'Asia/Kolkata' },
    daysOfWeek: { type: [Number], default: [1, 2, 3, 4, 5] }, // Mon-Fri
  },
  { _id: false }
);

const campaignSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    status: { type: String, enum: CAMPAIGN_STATUSES, default: 'DRAFT' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // Stats
    totalContacts: { type: Number, default: 0 },
    pendingContacts: { type: Number, default: 0 },
    queuedContacts: { type: Number, default: 0 },
    callingContacts: { type: Number, default: 0 },
    completedContacts: { type: Number, default: 0 },
    failedContacts: { type: Number, default: 0 },
    noAnswerContacts: { type: Number, default: 0 },
    busyContacts: { type: Number, default: 0 },
    interestedContacts: { type: Number, default: 0 },
    notInterestedContacts: { type: Number, default: 0 },

    // Calling config
    maxRetries: { type: Number, default: 2 },
    retryDelay: { type: Number, default: 300 }, // seconds
    concurrency: { type: Number, default: 1 },
    countryCode: { type: String, default: 'IN' },
    callerId: { type: String, default: '' },
    maxCallDuration: { type: Number, default: 300 }, // seconds
    recordCalls: { type: Boolean, default: false },
    callingHours: { type: callingHoursSchema, default: () => ({}) },

    // AI config
    agentName: { type: String, default: 'AI Assistant' },
    agentPrompt: { type: String, default: '' },
    callScript: { type: String, default: '' },
    openingMessage: { type: String, default: '' },
    closingMessage: { type: String, default: '' },
    objective: { type: String, default: '' },
    aiDisclosureEnabled: { type: Boolean, default: true },

    // Timestamps
    startedAt: { type: Date },
    pausedAt: { type: Date },
    completedAt: { type: Date },
    stoppedAt: { type: Date },

    // Soft delete
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

campaignSchema.index({ status: 1, createdAt: -1 });
campaignSchema.index({ createdBy: 1 });
campaignSchema.index({ deletedAt: 1 });

module.exports = mongoose.model('Campaign', campaignSchema);
module.exports.CAMPAIGN_STATUSES = CAMPAIGN_STATUSES;
