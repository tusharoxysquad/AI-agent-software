'use strict';

const { getRedisClient } = require('../config/redis');
const { QUEUE_NAMES } = require('../constants');
const logger = require('../utils/logger');

function isRedisAvailable() {
  return !!getRedisClient();
}

// In-memory job store for mock/no-redis mode
const inMemoryJobs = [];

function getCallQueue() {
  if (!isRedisAvailable()) return null;
  const { Queue } = require('bullmq');
  return new Queue(QUEUE_NAMES.CALL, {
    connection: { client: getRedisClient() },
    defaultJobOptions: { attempts: 1, removeOnComplete: { count: 1000 }, removeOnFail: { count: 500 } },
  });
}

function getCampaignQueue() {
  if (!isRedisAvailable()) return null;
  const { Queue } = require('bullmq');
  return new Queue(QUEUE_NAMES.CAMPAIGN, {
    connection: { client: getRedisClient() },
    defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 5000 }, removeOnComplete: { count: 100 }, removeOnFail: { count: 100 } },
  });
}

function getRetryQueue() {
  if (!isRedisAvailable()) return null;
  const { Queue } = require('bullmq');
  return new Queue(QUEUE_NAMES.RETRY, {
    connection: { client: getRedisClient() },
    defaultJobOptions: { attempts: 1, removeOnComplete: { count: 500 }, removeOnFail: { count: 200 } },
  });
}

async function addCallJob(data, options = {}) {
  if (!isRedisAvailable()) {
    // Process directly in mock mode
    const { processCallJob } = require('../workers/callWorker');
    const fakeJob = { id: options.jobId || `mock-${Date.now()}`, data, moveToDelayed: async () => {} };
    setImmediate(() => processCallJob(fakeJob).catch(err => logger.error({ err }, 'Mock call job failed')));
    logger.info({ jobId: fakeJob.id }, 'Mock call job queued (no Redis)');
    return fakeJob;
  }
  const queue = getCallQueue();
  return queue.add('call', data, { jobId: options.jobId, delay: options.delay || 0, priority: options.priority || 0, ...options });
}

async function addRetryJob(data, delayMs) {
  if (!isRedisAvailable()) {
    setTimeout(() => addCallJob(data, { jobId: `retry-${data.contactId}-${data.attemptNumber}` }), delayMs);
    return;
  }
  const queue = getRetryQueue();
  return queue.add('retry', data, { delay: delayMs });
}

async function pauseCallQueue() {
  if (!isRedisAvailable()) return;
  await getCallQueue().pause();
  logger.info('Call queue paused');
}

async function resumeCallQueue() {
  if (!isRedisAvailable()) return;
  await getCallQueue().resume();
  logger.info('Call queue resumed');
}

async function drainCampaignJobs(campaignId) {
  if (!isRedisAvailable()) {
    logger.info({ campaignId }, 'Mock mode: no jobs to drain');
    return 0;
  }
  const queue = getCallQueue();
  const [waiting, delayed] = await Promise.all([queue.getWaiting(), queue.getDelayed()]);
  const toRemove = [...waiting, ...delayed].filter(j => j.data?.campaignId === campaignId);
  await Promise.all(toRemove.map(j => j.remove()));
  logger.info({ campaignId, removed: toRemove.length }, 'Drained campaign jobs from queue');
  return toRemove.length;
}

async function getQueueStats() {
  if (!isRedisAvailable()) return { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 };
  const queue = getCallQueue();
  const [waiting, active, completed, failed, delayed] = await Promise.all([
    queue.getWaitingCount(), queue.getActiveCount(), queue.getCompletedCount(),
    queue.getFailedCount(), queue.getDelayedCount(),
  ]);
  return { waiting, active, completed, failed, delayed };
}

module.exports = {
  getCallQueue, getCampaignQueue, getRetryQueue,
  addCallJob, addRetryJob,
  pauseCallQueue, resumeCallQueue,
  drainCampaignJobs, getQueueStats,
};
