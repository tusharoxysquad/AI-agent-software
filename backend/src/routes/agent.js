'use strict';

const router = require('express').Router();
const ctrl = require('../controllers/agentController');
const { authenticate } = require('../middlewares/auth');

router.use(authenticate);

router.get('/token', ctrl.getAgentTestToken);
router.post('/test', ctrl.testAI);
router.get('/status', ctrl.getAgentStatus);
router.post('/conversation', ctrl.saveTestConversation);

module.exports = router;
