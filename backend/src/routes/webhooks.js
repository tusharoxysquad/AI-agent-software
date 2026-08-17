'use strict';

const router = require('express').Router();
const { handleLiveKitWebhook, saveTranscriptMessage } = require('../webhooks/livekitWebhook');
const { handleTelephonyWebhook, getTwiML } = require('../webhooks/telephonyWebhook');
const { saveTranscript, saveOutcome, saveNote, logToolCall } = require('../webhooks/aiWebhook');
const { authenticate } = require('../middlewares/auth');

// LiveKit webhooks (no auth - verified by signature)
router.post('/livekit', handleLiveKitWebhook);

// AI agent internal webhooks (verified by x-agent-secret header)
router.post('/ai/transcript', saveTranscript);
router.post('/ai/outcome', saveOutcome);
router.post('/ai/note', saveNote);
router.post('/ai/tool', logToolCall);

// Telephony webhooks (no auth - verified by signature)
router.post('/telephony', handleTelephonyWebhook);
router.get('/telephony/twiml', getTwiML);
router.post('/telephony/twiml', getTwiML);

module.exports = router;
