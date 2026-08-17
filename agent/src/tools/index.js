'use strict';

/**
 * AI Agent Tools
 * These are function-calling tools the AI can invoke during a conversation.
 */

const tools = [
  {
    name: 'end_call',
    description: 'End the call when the conversation is complete or the customer requests to end it.',
    parameters: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          description: 'Reason for ending the call',
          enum: ['conversation_complete', 'customer_request', 'no_response', 'error'],
        },
      },
      required: ['reason'],
    },
  },
  {
    name: 'mark_interested',
    description: 'Mark the customer as interested in the offer/product.',
    parameters: {
      type: 'object',
      properties: {
        notes: { type: 'string', description: 'Additional notes about their interest' },
      },
    },
  },
  {
    name: 'mark_not_interested',
    description: 'Mark the customer as not interested.',
    parameters: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Reason for not being interested' },
      },
    },
  },
  {
    name: 'schedule_followup',
    description: 'Schedule a follow-up call with the customer.',
    parameters: {
      type: 'object',
      properties: {
        preferredTime: { type: 'string', description: 'Customer preferred callback time' },
        notes: { type: 'string', description: 'Notes for the follow-up' },
      },
      required: ['preferredTime'],
    },
  },
  {
    name: 'save_customer_response',
    description: 'Save an important customer response or piece of information.',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string', description: 'What information this is (e.g. budget, timeline)' },
        value: { type: 'string', description: 'The customer response' },
      },
      required: ['key', 'value'],
    },
  },
  {
    name: 'request_human',
    description: 'Request a human agent to take over the call.',
    parameters: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Why a human is needed' },
      },
      required: ['reason'],
    },
  },
];

module.exports = { tools };
