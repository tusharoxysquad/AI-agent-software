'use strict';

const TelephonyProvider = require('./TelephonyProvider');
const logger = require('../../utils/logger');

/**
 * Twilio telephony provider.
 * Requires: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER
 * Twilio calls are bridged to LiveKit via a TwiML webhook that connects to a SIP trunk.
 */
class TwilioProvider extends TelephonyProvider {
  constructor() {
    super();
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
      throw new Error('Telephony configuration is incomplete. Configure TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.');
    }
    const twilio = require('twilio');
    this.client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    this.fromNumber = process.env.TWILIO_PHONE_NUMBER || process.env.TELEPHONY_FROM_NUMBER;
  }

  async startCall({ to, from, roomName, callId, metadata = {} }) {
    const fromNum = from || this.fromNumber;
    if (!fromNum) throw new Error('Caller ID (from number) is not configured');

    logger.info({ to, from: fromNum, roomName, callId }, 'Twilio: initiating outbound call');

    // TwiML webhook URL that connects the call to LiveKit SIP
    const twimlUrl = `${process.env.CLIENT_URL?.replace('5173', '5000') || 'http://localhost:5000'}/api/webhooks/telephony/twiml?roomName=${encodeURIComponent(roomName)}&callId=${callId}`;

    const call = await this.client.calls.create({
      to,
      from: fromNum,
      url: twimlUrl,
      statusCallback: `${process.env.CLIENT_URL?.replace('5173', '5000') || 'http://localhost:5000'}/api/webhooks/telephony`,
      statusCallbackMethod: 'POST',
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
    });

    return { providerCallId: call.sid, status: 'INITIATED' };
  }

  async endCall(providerCallId) {
    await this.client.calls(providerCallId).update({ status: 'completed' });
    logger.info({ providerCallId }, 'Twilio: call ended');
  }

  async getCallStatus(providerCallId) {
    const call = await this.client.calls(providerCallId).fetch();
    return { providerCallId, status: call.status.toUpperCase() };
  }

  verifyWebhook(req) {
    const twilio = require('twilio');
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const signature = req.headers['x-twilio-signature'];
    const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    return twilio.validateRequest(authToken, signature, url, req.body);
  }

  async healthCheck() {
    try {
      await this.client.api.accounts(process.env.TWILIO_ACCOUNT_SID).fetch();
      return true;
    } catch {
      return false;
    }
  }
}

module.exports = TwilioProvider;
