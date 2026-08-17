'use strict';

const router = require('express').Router();
const {
  getOverallStats, getCallsOverTime, getOutcomeDistribution,
  getCampaignPerformance, getDurationStats,
} = require('../controllers/analyticsController');
const { authenticate } = require('../middlewares/auth');

router.use(authenticate);

router.get('/stats', getOverallStats);
router.get('/calls-over-time', getCallsOverTime);
router.get('/outcomes', getOutcomeDistribution);
router.get('/campaign-performance', getCampaignPerformance);
router.get('/duration', getDurationStats);

module.exports = router;
