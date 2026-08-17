'use strict';

/**
 * Abstract AI Provider interface.
 * All AI providers must implement these methods.
 */
class AIProvider {
  /**
   * Generate a chat completion response.
   * @param {Array} messages - Array of {role, content} objects
   * @param {Object} options
   * @returns {Promise<string>} - AI response text
   */
  async generateResponse(messages, options = {}) {
    throw new Error('generateResponse() must be implemented');
  }

  /**
   * Generate a structured call outcome from transcript.
   * @param {string} transcript
   * @param {string} objective
   * @returns {Promise<Object>} - Validated outcome object
   */
  async generateCallOutcome(transcript, objective) {
    throw new Error('generateCallOutcome() must be implemented');
  }

  /**
   * Check if the provider is healthy.
   * @returns {Promise<boolean>}
   */
  async healthCheck() {
    throw new Error('healthCheck() must be implemented');
  }

  /**
   * Get LiveKit agent plugin configuration for this provider.
   * Used by the AI Agent service.
   */
  getLiveKitPlugins() {
    throw new Error('getLiveKitPlugins() must be implemented');
  }
}

module.exports = AIProvider;
