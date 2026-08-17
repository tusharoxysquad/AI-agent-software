'use strict';

const AIProvider = require('./AIProvider');
const logger = require('../../utils/logger');

/**
 * Local AI provider stub.
 * Replace the method bodies with actual local LLM/STT/TTS integrations
 * (e.g. Ollama, Whisper, Coqui TTS) without changing any business logic.
 */
class LocalAIProvider extends AIProvider {
  constructor() {
    super();
    this.baseUrl = process.env.LOCAL_AI_URL || 'http://localhost:11434';
    this.model = process.env.LOCAL_AI_MODEL || 'llama3';
  }

  async generateResponse(messages, options = {}) {
    // Example: Ollama API
    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: this.model, messages, stream: false }),
    });
    if (!res.ok) throw new Error(`Local AI error: ${res.status}`);
    const data = await res.json();
    return data.message?.content || '';
  }

  async generateCallOutcome(transcript, objective) {
    const prompt = `Analyze this call transcript and return JSON outcome.\nObjective: ${objective}\nTranscript: ${transcript}`;
    const text = await this.generateResponse([{ role: 'user', content: prompt }]);
    try {
      return JSON.parse(text);
    } catch {
      return { outcome: 'OTHER', summary: text, customerSentiment: 'UNKNOWN', followUpRequired: false, notes: '', nextAction: 'NONE' };
    }
  }

  async healthCheck() {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`);
      return res.ok;
    } catch {
      return false;
    }
  }

  getLiveKitPlugins() {
    return {
      provider: 'local',
      baseUrl: this.baseUrl,
      model: this.model,
    };
  }
}

module.exports = LocalAIProvider;
