'use strict';

const router = require('express').Router();
const ctrl = require('../controllers/callController');
const { authenticate } = require('../middlewares/auth');

router.use(authenticate);

router.get('/', ctrl.getCalls);
router.get('/:id', ctrl.getCallById);
router.post('/:id/retry', ctrl.retryCall);

module.exports = router;
