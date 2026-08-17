'use strict';

/**
 * Abstract Telephony Provider interface.
 */
class TelephonyProvider {
  /**
   * Initiate an outbound call.
   * @param {Object} params
   * @param {string} params.to - Destination phone number (E.164)
   * @param {string} params.from - Caller ID (E.164)
   * @param {string} params.roomName - LiveKit room name for the call
   * @param {string} params.callId - Internal call ID for tracking
   * @param {Object} params.metadata - Additional metadata
   * @returns {Promise<{ providerCallId: string, status: string }>}
   */
  async startCall(params) {
    throw new Error('startCall() must be implemented');
  }

  /**
   * End an active call.
   * @param {string} providerCallId
   * @returns {Promise<void>}
   */
  async endCall(providerCallId) {
    throw new Error('endCall() must be implemented');
  }

  /**
   * Get call status from provider.
   * @param {string} providerCallId
   * @returns {Promise<Object>}
   */
  async getCallStatus(providerCallId) {
    throw new Error('getCallStatus() must be implemented');
  }

  /**
   * Verify webhook signature.
   * @param {Object} req - Express request
   * @returns {boolean}
   */
  verifyWebhook(req) {
    throw new Error('verifyWebhook() must be implemented');
  }

  /**
   * Health check.
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    throw new Error('healthCheck() must be implemented');
  }
}

module.exports = TelephonyProvider;
