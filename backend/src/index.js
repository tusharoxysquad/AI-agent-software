'use strict';

require('dotenv').config();
const { validateEnv } = require('./config/env');
validateEnv();

const http = require('http');
const { createApp } = require('./app');
const { connectDB, disconnectDB } = require('./config/database');
const { connectRedis, disconnectRedis } = require('./config/redis');
const { initSocket } = require('./socket');
const { createCallWorker } = require('./workers/callWorker');
const logger = require('./utils/logger');

async function start() {
  await connectDB();
  await connectRedis();

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);

  // Start workers
  const { worker, retryWorker } = createCallWorker();

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    logger.info(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV}]`);
    logger.info(`📞 Call mode: ${process.env.CALL_MODE} | AI: ${process.env.AI_PROVIDER} | Telephony: ${process.env.TELEPHONY_PROVIDER}`);
  });

  // Graceful shutdown
  async function shutdown(signal) {
    logger.info({ signal }, 'Shutting down gracefully...');
    server.close(async () => {
      try {
        await worker.close();
        await retryWorker.close();
        await disconnectDB();
        await disconnectRedis();
        logger.info('Shutdown complete');
        process.exit(0);
      } catch (err) {
        logger.error({ err }, 'Error during shutdown');
        process.exit(1);
      }
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('uncaughtException', err => { logger.error({ err }, 'Uncaught exception'); process.exit(1); });
  process.on('unhandledRejection', err => { logger.error({ err }, 'Unhandled rejection'); });
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
