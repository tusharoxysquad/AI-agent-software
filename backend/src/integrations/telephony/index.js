'use strict';

let _provider = null;

function getTelephonyProvider() {
  if (_provider) return _provider;

  const callMode = process.env.CALL_MODE || 'browser';
  const providerName = process.env.TELEPHONY_PROVIDER || 'livekit';

  if (callMode === 'mock') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('CALL_MODE=mock is not allowed in production');
    }
    const MockTelephonyProvider = require('./MockTelephonyProvider');
    _provider = new MockTelephonyProvider();
    return _provider;
  }

  if (callMode === 'browser') {
    // Browser mode uses LiveKit directly without SIP
    const BrowserTelephonyProvider = require('./BrowserTelephonyProvider');
    _provider = new BrowserTelephonyProvider();
    return _provider;
  }

  // Real telephony mode
  switch (providerName) {
    case 'livekit': {
      const LiveKitTelephonyProvider = require('./LiveKitTelephonyProvider');
      _provider = new LiveKitTelephonyProvider();
      break;
    }
    case 'twilio': {
      const TwilioProvider = require('./TwilioProvider');
      _provider = new TwilioProvider();
      break;
    }
    case 'plivo': {
      const PlivoProvider = require('./PlivoProvider');
      _provider = new PlivoProvider();
      break;
    }
    default:
      throw new Error(`Unknown telephony provider: ${providerName}`);
  }

  return _provider;
}

module.exports = { getTelephonyProvider };
