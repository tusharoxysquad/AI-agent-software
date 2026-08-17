'use strict';

const { createClient } = require('redis');
const logger = require('../utils/logger');

let client = null;

async function connectRedis() {
  client = createClient({ url: process.env.REDIS_URL });
  client.on('error', err => logger.error({ err }, 'Redis error'));
  client.on('connect', () => logger.info('Redis connected'));
  await client.connect();
  return client;
}

function getRedisClient() {
  if (!client) throw new Error('Redis not initialized');
  return client;
}

async function checkRedis() {
  try {
    if (!client || !client.isOpen) return 'disconnected';
    await client.ping();
    return 'ok';
  } catch {
    return 'error';
  }
}

async function disconnectRedis() {
  if (client && client.isOpen) {
    await client.quit();
    logger.info('Redis disconnected');
  }
}

module.exports = { connectRedis, getRedisClient, checkRedis, disconnectRedis };
