'use strict';

const OpenAI = require('openai');
const { z } = require('zod');
const AIProvider = require('./AIProvider');
const logger = require('../../utils/logger');

const callOutcomeSchema = z.object({
  outcome: z.enum([
    'INTERESTED', 'NOT_INTERESTED', 'CALL_BACK', 'QUALIFIED',
    'NOT_QUALIFIED', 'WRONG_NUMBER', 'DO_NOT_CALL', 'NO_RESPONSE', 'OTHER',
  ]),
  summary: z.string().default(''),
  customerSentiment: z.enum(['POSITIVE', 'NEUTRAL', 'NEGATIVE', 'UNKNOWN']).default('UNKNOWN'),
  followUpRequired: z.boolean().default(false),
  notes: z.string().default(''),
  nextAction: z.enum(['NONE', 'CALL_BACK', 'EMAIL', 'HUMAN_FOLLOW_UP']).default('NONE'),
});

class OpenAIProvider extends AIProvider {
  constructor() {
    super();
    const useGroq = !!process.env.GROQ_API_KEY;
    this.client = new OpenAI(
      useGroq
        ? { apiKey: process.env.GROQ_API_KEY, baseURL: 'https://api.groq.com/openai/v1' }
        : { apiKey: process.env.OPENAI_API_KEY }
    );
    this.model = useGroq
      ? (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile')
      : (process.env.OPENAI_MODEL || 'gpt-4o');
    this.realtimeModel = process.env.OPENAI_REALTIME_MODEL || 'gpt-4o-realtime-preview-2024-10-01';
  }

  async generateResponse(messages, options = {}) {
    const response = await this.client.chat.completions.create({
      model: options.model || this.model,
      messages,
      temperature: options.temperature || 0.7,
      max_tokens: options.maxTokens || 500,
    });
    return response.choices[0].message.content;
  }

  async generateCallOutcome(transcript, objective) {
    const prompt = `You are analyzing a completed AI sales/outreach call.

Objective: ${objective}

Transcript:
${transcript}

Based on the conversation, provide a structured JSON outcome. Respond ONLY with valid JSON matching this schema:
{
  "outcome": "INTERESTED|NOT_INTERESTED|CALL_BACK|QUALIFIED|NOT_QUALIFIED|WRONG_NUMBER|DO_NOT_CALL|NO_RESPONSE|OTHER",
  "summary": "Brief summary of the conversation",
  "customerSentiment": "POSITIVE|NEUTRAL|NEGATIVE|UNKNOWN",
  "followUpRequired": true|false,
  "notes": "Any important notes",
  "nextAction": "NONE|CALL_BACK|EMAIL|HUMAN_FOLLOW_UP"
}`;

    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        response_format: { type: 'json_object' },
      });

      const raw = JSON.parse(response.choices[0].message.content);
      return callOutcomeSchema.parse(raw);
    } catch (err) {
      logger.error({ err }, 'Failed to generate call outcome');
      return callOutcomeSchema.parse({ outcome: 'OTHER', summary: 'Analysis failed', notes: err.message });
    }
  }

  async healthCheck() {
    try {
      await this.client.chat.completions.create({
        model: this.model,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 1,
      });
      return true;
    } catch {
      return false;
    }
  }

  getLiveKitPlugins() {
    return {
      provider: 'openai',
      model: this.realtimeModel,
      apiKey: process.env.OPENAI_API_KEY,
    };
  }
}

module.exports = OpenAIProvider;
