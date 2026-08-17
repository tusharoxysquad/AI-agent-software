'use strict';

const { Queue, QueueEvents } = require('bullmq');
const { getRedisClient } = require('../config/redis');
const { QUEUE_NAMES } = require('../constants');
const logger = require('../utils/logger');

let callQueue = null;
let campaignQueue = null;
let retryQueue = null;
let callQueueEvents = null;

function getConnection() {
  const client = getRedisClient();
  return { client };
}

function getCallQueue() {
  if (!callQueue) {
    callQueue = new Queue(QUEUE_NAMES.CALL, {
      connection: getConnection(),
      defaultJobOptions: {
        attempts: 1, // We handle retries manually
        removeOnComplete: { count: 1000 },
        removeOnFail: { count: 500 },
      },
    });
  }
  return callQueue;
}

function getCampaignQueue() {
  if (!campaignQueue) {
    campaignQueue = new Queue(QUEUE_NAMES.CAMPAIGN, {
      connection: getConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 100 },
      },
    });
  }
  return campaignQueue;
}

function getRetryQueue() {
  if (!retryQueue) {
    retryQueue = new Queue(QUEUE_NAMES.RETRY, {
      connection: getConnection(),
      defaultJobOptions: {
        attempts: 1,
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 200 },
      },
    });
  }
  return retryQueue;
}

function getCallQueueEvents() {
  if (!callQueueEvents) {
    callQueueEvents = new QueueEvents(QUEUE_NAMES.CALL, { connection: getConnection() });
  }
  return callQueueEvents;
}

async function addCallJob(data, options = {}) {
  const queue = getCallQueue();
  return queue.add('call', data, {
    jobId: options.jobId,
    delay: options.delay || 0,
    priority: options.priority || 0,
    ...options,
  });
}

async function addRetryJob(data, delayMs) {
  const queue = getRetryQueue();
  return queue.add('retry', data, { delay: delayMs });
}

async function pauseCallQueue() {
  await getCallQueue().pause();
  logger.info('Call queue paused');
}

async function resumeCallQueue() {
  await getCallQueue().resume();
  logger.info('Call queue resumed');
}

async function drainCampaignJobs(campaignId) {
  const queue = getCallQueue();
  // Get all waiting/delayed jobs and remove those belonging to this campaign
  const [waiting, delayed] = await Promise.all([
    queue.getWaiting(),
    queue.getDelayed(),
  ]);

  const toRemove = [...waiting, ...delayed].filter(j => j.data?.campaignId === campaignId);
  await Promise.all(toRemove.map(j => j.remove()));
  logger.info({ campaignId, removed: toRemove.length }, 'Drained campaign jobs from queue');
  return toRemove.length;
}

async function getQueueStats() {
  const queue = getCallQueue();
  const [waiting, active, completed, failed, delayed] = await Promise.all([
    queue.getWaitingCount(),
    queue.getActiveCount(),
    queue.getCompletedCount(),
    queue.getFailedCount(),
    queue.getDelayedCount(),
  ]);
  return { waiting, active, completed, failed, delayed };
}

module.exports = {
  getCallQueue,
  getCampaignQueue,
  getRetryQueue,
  getCallQueueEvents,
  addCallJob,
  addRetryJob,
  pauseCallQueue,
  resumeCallQueue,
  drainCampaignJobs,
  getQueueStats,
};
