'use strict';

const { SipClient, AccessToken } = require('livekit-server-sdk');
const TelephonyProvider = require('./TelephonyProvider');
const logger = require('../../utils/logger');

class LiveKitTelephonyProvider extends TelephonyProvider {
  constructor() {
    super();
    this.sipClient = new SipClient(
      process.env.LIVEKIT_URL,
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET
    );
    this.trunkId = process.env.TELEPHONY_SIP_TRUNK_ID;
    this.fromNumber = process.env.TELEPHONY_FROM_NUMBER;
  }

  async startCall({ to, from, roomName, callId, metadata = {} }) {
    if (!this.trunkId) throw new Error('TELEPHONY_SIP_TRUNK_ID is not configured');

    logger.info({ to, roomName, callId }, 'LiveKit: initiating SIP outbound call');

    const participant = await this.sipClient.createSipParticipant(
      this.trunkId,
      to,
      roomName,
      {
        participantIdentity: `customer-${callId}`,
        participantName: metadata.contactName || 'Customer',
        playDialtone: true,
      }
    );

    return {
      providerCallId: participant.sipCallId || participant.participantIdentity,
      status: 'INITIATED',
    };
  }

  async endCall(providerCallId) {
    logger.info({ providerCallId }, 'LiveKit: ending call');
    // LiveKit SIP calls end when the room participant disconnects
    // The AI agent handles this via end_call tool
  }

  async getCallStatus(providerCallId) {
    // LiveKit doesn't have a direct call status API; status comes via webhooks
    return { providerCallId, status: 'UNKNOWN' };
  }

  verifyWebhook(req) {
    // LiveKit webhook verification is handled in the webhook handler
    return true;
  }

  async healthCheck() {
    try {
      // Try to list SIP trunks as a health check
      await this.sipClient.listSipOutboundTrunk();
      return true;
    } catch {
      return false;
    }
  }
}

module.exports = LiveKitTelephonyProvider;
