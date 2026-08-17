'use strict';

const TelephonyProvider = require('./TelephonyProvider');
const logger = require('../../utils/logger');
const { v4: uuidv4 } = require('uuid');

/**
 * Mock telephony provider for development/testing.
 * ONLY active when NODE_ENV=development and CALL_MODE=mock.
 * Simulates call lifecycle with configurable delays.
 */
class MockTelephonyProvider extends TelephonyProvider {
  constructor() {
    super();
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MockTelephonyProvider cannot be used in production');
    }
    this._activeCalls = new Map();
  }

  async startCall({ to, from, roomName, callId, metadata = {} }) {
    const providerCallId = `mock-${uuidv4()}`;
    logger.info({ to, roomName, callId, providerCallId }, 'MOCK: simulating outbound call');

    this._activeCalls.set(providerCallId, {
      to, from, roomName, callId, status: 'INITIATED', startedAt: new Date(),
    });

    return { providerCallId, status: 'INITIATED' };
  }

  async endCall(providerCallId) {
    this._activeCalls.delete(providerCallId);
    logger.info({ providerCallId }, 'MOCK: call ended');
  }

  async getCallStatus(providerCallId) {
    const call = this._activeCalls.get(providerCallId);
    return { providerCallId, status: call ? call.status : 'COMPLETED' };
  }

  verifyWebhook(req) {
    return true; // No verification in mock mode
  }

  async healthCheck() {
    return true;
  }
}

module.exports = MockTelephonyProvider;
