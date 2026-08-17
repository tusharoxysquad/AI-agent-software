'use strict';

const TelephonyProvider = require('./TelephonyProvider');
const logger = require('../../utils/logger');

/**
 * Plivo telephony provider.
 * Requires: PLIVO_AUTH_ID, PLIVO_AUTH_TOKEN, PLIVO_PHONE_NUMBER
 */
class PlivoProvider extends TelephonyProvider {
  constructor() {
    super();
    if (!process.env.PLIVO_AUTH_ID || !process.env.PLIVO_AUTH_TOKEN) {
      throw new Error('Telephony configuration is incomplete. Configure PLIVO_AUTH_ID and PLIVO_AUTH_TOKEN.');
    }
    const plivo = require('plivo');
    this.client = new plivo.Client(process.env.PLIVO_AUTH_ID, process.env.PLIVO_AUTH_TOKEN);
    this.fromNumber = process.env.PLIVO_PHONE_NUMBER || process.env.TELEPHONY_FROM_NUMBER;
  }

  async startCall({ to, from, roomName, callId, metadata = {} }) {
    const fromNum = from || this.fromNumber;
    if (!fromNum) throw new Error('Caller ID (from number) is not configured');

    logger.info({ to, from: fromNum, roomName, callId }, 'Plivo: initiating outbound call');

    const answerUrl = `${process.env.CLIENT_URL?.replace('5173', '5000') || 'http://localhost:5000'}/api/webhooks/telephony/plivo-answer?roomName=${encodeURIComponent(roomName)}&callId=${callId}`;
    const hangupUrl = `${process.env.CLIENT_URL?.replace('5173', '5000') || 'http://localhost:5000'}/api/webhooks/telephony`;

    const response = await this.client.calls.create(fromNum, to, answerUrl, {
      hangupUrl,
      method: 'POST',
    });

    return { providerCallId: response.requestUuid, status: 'INITIATED' };
  }

  async endCall(providerCallId) {
    await this.client.calls.hangup(providerCallId);
    logger.info({ providerCallId }, 'Plivo: call ended');
  }

  async getCallStatus(providerCallId) {
    const call = await this.client.calls.get(providerCallId);
    return { providerCallId, status: call.callStatus?.toUpperCase() || 'UNKNOWN' };
  }

  verifyWebhook(req) {
    // Plivo uses auth_id/auth_token for webhook verification
    return true; // Implement signature verification per Plivo docs
  }

  async healthCheck() {
    try {
      await this.client.account.get();
      return true;
    } catch {
      return false;
    }
  }
}

module.exports = PlivoProvider;
