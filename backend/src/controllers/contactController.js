'use strict';

const contactService = require('../services/contactService');

async function previewImport(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'File is required', code: 'FILE_REQUIRED' });
    }
    const columnMap = req.body.columnMap ? JSON.parse(req.body.columnMap) : {};
    const countryCode = req.body.countryCode || process.env.DEFAULT_COUNTRY_CODE || 'IN';
    const preview = await contactService.previewImport(req.file.buffer, req.file.originalname, columnMap, countryCode);
    res.json({ success: true, data: preview });
  } catch (err) { next(err); }
}

async function confirmImport(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'File is required', code: 'FILE_REQUIRED' });
    }
    const { campaignId, columnMap: rawMap, countryCode } = req.body;
    const columnMap = rawMap ? JSON.parse(rawMap) : {};
    const result = await contactService.confirmImport(
      req.file.buffer, req.file.originalname, columnMap, campaignId, countryCode || 'IN'
    );
    res.status(201).json({ success: true, data: result });
  } catch (err) { next(err); }
}

async function getContacts(req, res, next) {
  try {
    const { page = 1, limit = 20, campaignId, status, search } = req.query;
    const filters = {};
    if (campaignId) filters.campaignId = campaignId;
    if (status) filters.status = status;
    if (search) filters.$or = [
      { name: { $regex: search, $options: 'i' } },
      { phoneNumber: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
    const result = await contactService.getContacts(filters, { page: +page, limit: +limit });
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}

async function getContactById(req, res, next) {
  try {
    const contact = await contactService.getContactById(req.params.id);
    res.json({ success: true, data: contact });
  } catch (err) { next(err); }
}

async function deleteContact(req, res, next) {
  try {
    await contactService.deleteContact(req.params.id);
    res.json({ success: true, message: 'Contact deleted' });
  } catch (err) { next(err); }
}

async function downloadInvalidCSV(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'File required' });
    const columnMap = req.body.columnMap ? JSON.parse(req.body.columnMap) : {};
    const countryCode = req.body.countryCode || 'IN';
    const csvBuffer = await contactService.generateInvalidCSV(req.file.buffer, req.file.originalname, columnMap, countryCode);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=invalid_contacts.csv');
    res.send(csvBuffer);
  } catch (err) { next(err); }
}

async function downloadContactsCSV(req, res, next) {
  try {
    const { campaignId } = req.query;
    if (!campaignId) return res.status(400).json({ success: false, message: 'campaignId required' });
    const Contact = require('../models/Contact');
    const contacts = await Contact.find({ campaignId, deletedAt: null }).lean();
    const rows = [
      ['Name', 'Phone', 'Email', 'Company', 'Status', 'Outcome'].join(','),
      ...contacts.map((c) => [
        `"${c.name || ''}"`, `"${c.phoneNumber}"`, `"${c.email || ''}"`,
        `"${c.company || ''}"`, c.status, c.outcome || '',
      ].join(',')),
    ];
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=contacts.csv');
    res.send(rows.join('\n'));
  } catch (err) { next(err); }
}

module.exports = { previewImport, confirmImport, getContacts, getContactById, deleteContact, downloadInvalidCSV, downloadContactsCSV };
