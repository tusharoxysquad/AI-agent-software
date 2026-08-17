'use strict';

const router = require('express').Router();
const { handleLiveKitWebhook, saveTranscriptMessage } = require('../webhooks/livekitWebhook');
const { handleTelephonyWebhook, getTwiML } = require('../webhooks/telephonyWebhook');
const { authenticate } = require('../middlewares/auth');

// LiveKit webhooks (no auth - verified by signature)
router.post('/livekit', handleLiveKitWebhook);

// Internal transcript save (called by AI agent service)
router.post('/ai/transcript', saveTranscriptMessage);

// Telephony webhooks (no auth - verified by signature)
router.post('/telephony', handleTelephonyWebhook);
router.get('/telephony/twiml', getTwiML);
router.post('/telephony/twiml', getTwiML);

module.exports = router;
