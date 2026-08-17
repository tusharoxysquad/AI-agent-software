'use strict';

const { AccessToken, RoomServiceClient } = require('livekit-server-sdk');
const TelephonyProvider = require('./TelephonyProvider');
const logger = require('../../utils/logger');
const { v4: uuidv4 } = require('uuid');

/**
 * Browser/WebRTC mode provider.
 * Creates a LiveKit room and returns a token for the browser client.
 * No PSTN/SIP involved — used for testing AI agent via browser.
 */
class BrowserTelephonyProvider extends TelephonyProvider {
  constructor() {
    super();
    this.roomService = new RoomServiceClient(
      process.env.LIVEKIT_URL,
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET
    );
  }

  async startCall({ to, from, roomName, callId, metadata = {} }) {
    logger.info({ roomName, callId }, 'Browser: creating LiveKit room for AI session');

    try {
      await this.roomService.createRoom({ name: roomName, emptyTimeout: 300, maxParticipants: 10 });
    } catch (err) {
      // Room may already exist
      if (!err.message?.includes('already exists')) throw err;
    }

    return {
      providerCallId: `browser-${callId}`,
      status: 'INITIATED',
      roomName,
    };
  }

  async endCall(providerCallId) {
    logger.info({ providerCallId }, 'Browser: call ended');
  }

  async getCallStatus(providerCallId) {
    return { providerCallId, status: 'UNKNOWN' };
  }

  /**
   * Generate a LiveKit access token for a participant.
   */
  generateToken(roomName, participantIdentity, participantName) {
    const at = new AccessToken(
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET,
      { identity: participantIdentity, name: participantName, ttl: '1h' }
    );
    at.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });
    return at.toJwt();
  }

  verifyWebhook(req) {
    return true;
  }

  async healthCheck() {
    try {
      await this.roomService.listRooms();
      return true;
    } catch {
      return false;
    }
  }
}

module.exports = BrowserTelephonyProvider;
