'use strict';

const router = require('express').Router();
const ctrl = require('../controllers/contactController');
const { authenticate } = require('../middlewares/auth');
const { upload } = require('../middlewares/upload');

router.use(authenticate);

router.post('/import/preview', upload.single('file'), ctrl.previewImport);
router.post('/import/confirm', upload.single('file'), ctrl.confirmImport);
router.post('/import/invalid-csv', upload.single('file'), ctrl.downloadInvalidCSV);
router.get('/download', ctrl.downloadContactsCSV);
router.get('/', ctrl.getContacts);
router.get('/:id', ctrl.getContactById);
router.delete('/:id', ctrl.deleteContact);

module.exports = router;
