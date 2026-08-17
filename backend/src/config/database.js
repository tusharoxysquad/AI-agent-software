'use strict';

const mongoose = require('mongoose');
const logger = require('../utils/logger');

let isConnected = false;

async function connectDB() {
  if (isConnected) return;
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    logger.info('MongoDB connected');
  } catch (err) {
    logger.error({ err }, 'MongoDB connection failed');
    throw err;
  }
}

async function disconnectDB() {
  if (!isConnected) return;
  await mongoose.disconnect();
  isConnected = false;
  logger.info('MongoDB disconnected');
}

async function checkDB() {
  try {
    if (mongoose.connection.readyState !== 1) return 'disconnected';
    await mongoose.connection.db.admin().ping();
    return 'ok';
  } catch {
    return 'error';
  }
}

module.exports = { connectDB, disconnectDB, checkDB };
