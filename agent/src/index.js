'use strict';

require('dotenv').config();

const { defineAgent, WorkerOptions, cli, voice, llm } = require('@livekit/agents');
const { LLM, STT, TTS } = require('@livekit/agents-plugin-openai');
const logger = require('./utils/logger');

function buildSystemPrompt(metadata) {
  const {
    contactName = 'Customer',
    campaignName = '',
    objective = '',
    agentPrompt = '',
    callScript = '',
    aiDisclosureEnabled = true,
  } = metadata || {};

  const disclosure = aiDisclosureEnabled
    ? 'You are an AI voice assistant. If asked directly whether you are a human or AI, you must truthfully say you are an AI assistant.'
    : '';

  return `${agentPrompt}

${disclosure}

Campaign: ${campaignName}
Objective: ${objective}
Customer Name: ${contactName}

${callScript}

IMPORTANT INSTRUCTIONS:
- Keep responses SHORT and NATURAL for voice conversation (1-3 sentences max).
- Be polite, professional, and conversational.
- Do not invent information you don't have.
- Never claim to be human.
- Respect the customer's time and decisions.
- Always respond to what the user says — continue the conversation naturally.`.trim();
}

async function saveToBackend(path, data) {
  const baseUrl = process.env.BACKEND_API_URL || 'http://localhost:5001';
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-agent-secret': process.env.BACKEND_API_SECRET || '',
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`Backend API error: ${res.status}`);
    return res.json();
  } catch (err) {
    logger.error({ err }, 'Failed to save to backend');
  }
}

module.exports = defineAgent({
  entry: async (ctx) => {
    await ctx.connect();

    const roomMetadata = ctx.room.metadata ? JSON.parse(ctx.room.metadata) : {};
    const callId = roomMetadata.callId;
    const systemPrompt = buildSystemPrompt(roomMetadata);
    const openingMsg =
      roomMetadata.openingMessage ||
      `Hello, am I speaking with ${roomMetadata.contactName || 'you'}?`;

    logger.info({ roomName: ctx.room.name, callId }, 'Agent connected to room');

    const agent = new voice.Agent({
      instructions: systemPrompt,
      stt: new STT({ apiKey: process.env.OPENAI_API_KEY }),
      llm: new LLM({ apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || 'gpt-4o' }),
      tts: new TTS({ apiKey: process.env.OPENAI_API_KEY, model: 'tts-1', voice: 'alloy' }),
    });

    const session = new voice.AgentSession();

    // conversation_item_added fires for both assistant and user messages
    session.on('conversation_item_added', async (event) => {
      const item = event.item;
      if (!item || !item.role || !item.content) return;

      const text = Array.isArray(item.content)
        ? item.content.map((c) => (typeof c === 'string' ? c : c?.text || '')).join(' ').trim()
        : String(item.content).trim();

      if (!text) return;

      const speaker = item.role === 'assistant' ? 'AI' : 'CUSTOMER';
      logger.info({ callId, speaker, text }, 'Conversation item added');

      if (callId) {
        await saveToBackend('/api/webhooks/ai/transcript', { callId, speaker, text });
      }
    });

    await session.start({ agent, room: ctx.room });

    // say() must be called after start() resolves
    session.say(openingMsg);

    logger.info({ callId }, 'Agent started, opening message sent');
  },
});

cli.runApp(
  new WorkerOptions({
    agent: __filename,
    wsURL: process.env.LIVEKIT_URL,
    apiKey: process.env.LIVEKIT_API_KEY,
    apiSecret: process.env.LIVEKIT_API_SECRET,
  })
);
