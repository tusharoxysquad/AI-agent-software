'use strict';

let _provider = null;

function getAIProvider() {
  if (_provider) return _provider;

  const providerName = process.env.AI_PROVIDER || 'openai';

  switch (providerName) {
    case 'openai': {
      const OpenAIProvider = require('./OpenAIProvider');
      _provider = new OpenAIProvider();
      break;
    }
    case 'local': {
      const LocalAIProvider = require('./LocalAIProvider');
      _provider = new LocalAIProvider();
      break;
    }
    default:
      throw new Error(`Unknown AI provider: ${providerName}`);
  }

  return _provider;
}

module.exports = { getAIProvider };
