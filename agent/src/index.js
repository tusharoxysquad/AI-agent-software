'use strict';

require('dotenv').config();

const {
  WorkerOptions,
  cli,
  defineAgent,
  llm,
  pipeline,
  JobContext,
} = require('@livekit/agents');
const { openai } = require('@livekit/agents-plugin-openai');
const { silero } = require('@livekit/agents-plugin-silero');
const { tools } = require('./tools');
const logger = require('./utils/logger');

/**
 * Build the system prompt for the AI agent from room metadata.
 */
function buildSystemPrompt(metadata) {
  const {
    contactName = 'Customer',
    campaignName = '',
    objective = '',
    agentPrompt = '',
    callScript = '',
    openingMessage = '',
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
- If the customer wants to end the call, use the end_call tool.
- If the customer is interested, use the mark_interested tool.
- If the customer is not interested, use the mark_not_interested tool.
- If the customer wants a callback, use the schedule_followup tool.
- Never claim to be human.
- Respect the customer's time and decisions.`.trim();
}

/**
 * Handle tool calls from the AI.
 */
async function handleToolCall(toolName, toolArgs, ctx, callId) {
  logger.info({ toolName, toolArgs, callId }, 'AI tool called');

  // Save tool call to backend
  try {
    await saveToBackend('/api/webhooks/ai/tool', { callId, toolName, toolArgs });
  } catch (err) {
    logger.error({ err }, 'Failed to save tool call to backend');
  }

  switch (toolName) {
    case 'end_call':
      logger.info({ callId, reason: toolArgs.reason }, 'AI ending call');
      // The agent will disconnect from the room, triggering room_finished webhook
      return { success: true, message: 'Call will be ended.' };

    case 'mark_interested':
      await saveToBackend('/api/webhooks/ai/outcome', { callId, outcome: 'INTERESTED', notes: toolArgs.notes });
      return { success: true };

    case 'mark_not_interested':
      await saveToBackend('/api/webhooks/ai/outcome', { callId, outcome: 'NOT_INTERESTED', reason: toolArgs.reason });
      return { success: true };

    case 'schedule_followup':
      await saveToBackend('/api/webhooks/ai/outcome', { callId, outcome: 'CALL_BACK', preferredTime: toolArgs.preferredTime, notes: toolArgs.notes });
      return { success: true };

    case 'save_customer_response':
      await saveToBackend('/api/webhooks/ai/note', { callId, key: toolArgs.key, value: toolArgs.value });
      return { success: true };

    case 'request_human':
      await saveToBackend('/api/webhooks/ai/outcome', { callId, outcome: 'OTHER', notes: `Human requested: ${toolArgs.reason}` });
      return { success: true, message: 'A human agent will follow up.' };

    default:
      return { success: false, message: 'Unknown tool' };
  }
}

async function saveToBackend(path, data) {
  const baseUrl = process.env.BACKEND_API_URL || 'http://localhost:5000';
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
}

async function saveTranscript(callId, speaker, text) {
  try {
    await saveToBackend('/api/webhooks/ai/transcript', { callId, speaker, text });
  } catch (err) {
    logger.error({ err }, 'Failed to save transcript');
  }
}

/**
 * Main agent entrypoint.
 * LiveKit Agents calls this function for each new room/call.
 */
const agent = defineAgent({
  entry: async (ctx) => {
    await ctx.connect();

    const roomMetadata = ctx.room.metadata ? JSON.parse(ctx.room.metadata) : {};
    const callId = roomMetadata.callId;
    const systemPrompt = buildSystemPrompt(roomMetadata);

    logger.info({ roomName: ctx.room.name, callId }, 'Agent connected to room');

    // Create the voice pipeline
    const agent = new pipeline.VoicePipelineAgent(
      // VAD (Voice Activity Detection)
      await silero.VAD.load(),
      // STT
      new openai.STT(),
      // LLM
      new openai.LLM({
        model: process.env.OPENAI_MODEL || 'gpt-4o',
        tools: tools.map(t => ({
          type: 'function',
          function: t,
        })),
      }),
      // TTS
      new openai.TTS({
        voice: 'alloy',
        model: 'tts-1',
      }),
      {
        allowInterruptions: true,
        interruptSpeechDuration: 0.5,
        interruptMinWords: 0,
        minEndpointingDelay: 0.5,
      }
    );

    // Handle transcript events
    agent.on('user_speech_committed', async (userMsg) => {
      logger.info({ callId, text: userMsg.content }, 'Customer spoke');
      await saveTranscript(callId, 'CUSTOMER', userMsg.content);
    });

    agent.on('agent_speech_committed', async (agentMsg) => {
      logger.info({ callId, text: agentMsg.content }, 'AI spoke');
      await saveTranscript(callId, 'AI', agentMsg.content);
    });

    // Handle tool calls
    agent.on('function_calls_collected', async (fnCalls) => {
      for (const fnCall of fnCalls) {
        const result = await handleToolCall(fnCall.name, fnCall.arguments, ctx, callId);
        fnCall.result = JSON.stringify(result);

        // If end_call was triggered, disconnect
        if (fnCall.name === 'end_call') {
          setTimeout(async () => {
            try {
              await ctx.room.disconnect();
            } catch (err) {
              logger.error({ err }, 'Error disconnecting room');
            }
          }, 2000);
        }
      }
    });

    // Start the agent with the system prompt
    agent.start(ctx.room);

    // Send opening message
    const openingMsg = roomMetadata.openingMessage ||
      `Hello, am I speaking with ${roomMetadata.contactName || 'you'}?`;

    await agent.say(openingMsg, { allowInterruptions: true });

    logger.info({ callId }, 'Agent started, opening message sent');
  },
});

// Start the worker
cli.runApp(
  new WorkerOptions({
    agent,
    wsURL: process.env.LIVEKIT_URL,
    apiKey: process.env.LIVEKIT_API_KEY,
    apiSecret: process.env.LIVEKIT_API_SECRET,
  })
);
