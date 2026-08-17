'use strict';

const router = require('express').Router();
const ctrl = require('../controllers/campaignController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate, createCampaignSchema } = require('../validators');

router.use(authenticate);

router.post('/', validate(createCampaignSchema), ctrl.createCampaign);
router.get('/', ctrl.getCampaigns);
router.get('/:id', ctrl.getCampaignById);
router.put('/:id', ctrl.updateCampaign);
router.delete('/:id', authorize('ADMIN'), ctrl.deleteCampaign);
router.post('/:id/start', ctrl.startCampaign);
router.post('/:id/pause', ctrl.pauseCampaign);
router.post('/:id/resume', ctrl.resumeCampaign);
router.post('/:id/stop', ctrl.stopCampaign);
router.get('/:id/stats', ctrl.getCampaignStats);

module.exports = router;
