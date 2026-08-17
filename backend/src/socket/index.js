'use strict';

const { Server } = require('socket.io');
const logger = require('../utils/logger');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', socket => {
    logger.info({ socketId: socket.id }, 'Socket connected');

    socket.on('join:campaign', campaignId => {
      socket.join(`campaign:${campaignId}`);
    });

    socket.on('leave:campaign', campaignId => {
      socket.leave(`campaign:${campaignId}`);
    });

    socket.on('disconnect', () => {
      logger.info({ socketId: socket.id }, 'Socket disconnected');
    });
  });

  return io;
}

function getIO() {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
}

function emitCampaignUpdate(campaignId, event, data) {
  if (!io) return;
  io.to(`campaign:${campaignId}`).emit(event, data);
  io.emit('dashboard:update', { campaignId, event, data });
}

function emitCallUpdate(campaignId, callData) {
  emitCampaignUpdate(campaignId, 'call:update', callData);
}

function emitCampaignStats(campaignId, stats) {
  emitCampaignUpdate(campaignId, 'campaign:stats', stats);
}

function emitTranscriptUpdate(callId, message) {
  if (!io) return;
  io.emit(`transcript:${callId}`, message);
}

module.exports = { initSocket, getIO, emitCampaignUpdate, emitCallUpdate, emitCampaignStats, emitTranscriptUpdate };
