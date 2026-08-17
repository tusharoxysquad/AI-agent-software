'use strict';

const { parseExcelBuffer, mapRowsToContacts, generateCSV } = require('../utils/excelParser');
const { processPhoneNumbers } = require('../utils/phoneUtils');
const contactRepository = require('../repositories/contactRepository');
const campaignRepository = require('../repositories/campaignRepository');
const { AppError } = require('../utils/AppError');
const logger = require('../utils/logger');

class ContactService {
  /**
   * Parse uploaded file and return preview (no DB writes).
   */
  async previewImport(fileBuffer, originalName, columnMap, countryCode = 'IN') {
    const { rows, headers, columnMap: detectedMap } = parseExcelBuffer(fileBuffer, originalName);
    const finalMap = { ...detectedMap, ...columnMap };

    if (!finalMap.phone) {
      throw new AppError('Could not detect phone number column. Please provide column mapping.', 400, 'COLUMN_DETECTION_FAILED');
    }

    const mapped = mapRowsToContacts(rows, finalMap);
    const rawPhones = mapped.map(r => r.rawPhone);
    const phoneResults = processPhoneNumbers(rawPhones, countryCode);

    const preview = mapped.map((contact, i) => ({
      ...contact,
      ...phoneResults[i],
    }));

    const valid = preview.filter(r => r.valid && !r.duplicate);
    const invalid = preview.filter(r => !r.valid);
    const duplicates = preview.filter(r => r.duplicate);
    const missing = preview.filter(r => !r.rawPhone);

    return {
      totalRows: rows.length,
      validCount: valid.length,
      invalidCount: invalid.length,
      duplicateCount: duplicates.length,
      missingCount: missing.length,
      headers,
      detectedColumnMap: detectedMap,
      preview: preview.slice(0, 20), // First 20 for display
      invalidRows: invalid,
    };
  }

  /**
   * Confirm import and save contacts to DB.
   */
  async confirmImport(fileBuffer, originalName, columnMap, campaignId, countryCode = 'IN') {
    const campaign = await campaignRepository.findById(campaignId);
    if (!campaign) throw new AppError('Campaign not found', 404, 'CAMPAIGN_NOT_FOUND');
    if (!['DRAFT', 'READY'].includes(campaign.status)) {
      throw new AppError('Cannot import contacts to a running campaign', 400, 'CAMPAIGN_IMPORT_FORBIDDEN');
    }

    const { rows, headers, columnMap: detectedMap } = parseExcelBuffer(fileBuffer, originalName);
    const finalMap = { ...detectedMap, ...columnMap };

    if (!finalMap.phone) {
      throw new AppError('Phone column mapping is required', 400, 'COLUMN_MAPPING_REQUIRED');
    }

    const mapped = mapRowsToContacts(rows, finalMap);
    const rawPhones = mapped.map(r => r.rawPhone);
    const phoneResults = processPhoneNumbers(rawPhones, countryCode);

    const validContacts = [];
    for (let i = 0; i < mapped.length; i++) {
      const contact = mapped[i];
      const phone = phoneResults[i];
      if (phone.valid && !phone.duplicate) {
        validContacts.push({
          campaignId,
          name: contact.name,
          phoneNumber: phone.normalized,
          email: contact.email,
          company: contact.company,
          metadata: contact.metadata,
          status: 'PENDING',
        });
      }
    }

    if (validContacts.length === 0) {
      throw new AppError('No valid contacts to import', 400, 'NO_VALID_CONTACTS');
    }

    // Bulk insert (ignore duplicates by phone+campaign)
    let inserted = 0;
    try {
      const result = await contactRepository.bulkCreate(validContacts);
      inserted = result.length;
    } catch (err) {
      // Handle duplicate key errors from unique index
      if (err.code === 11000) {
        inserted = err.result?.nInserted || 0;
        logger.warn({ campaignId, inserted }, 'Some contacts were duplicates in DB');
      } else {
        throw err;
      }
    }

    // Update campaign contact count
    await campaignRepository.update(campaignId, {
      $inc: { totalContacts: inserted, pendingContacts: inserted },
      status: 'READY',
    });

    logger.info({ campaignId, inserted }, 'Contacts imported');
    return { imported: inserted, total: validContacts.length };
  }

  async getContacts(filters, options) {
    return contactRepository.findAll(filters, options);
  }

  async getContactById(id) {
    const contact = await contactRepository.findById(id);
    if (!contact) throw new AppError('Contact not found', 404, 'CONTACT_NOT_FOUND');
    return contact;
  }

  async deleteContact(id) {
    const contact = await contactRepository.findById(id);
    if (!contact) throw new AppError('Contact not found', 404, 'CONTACT_NOT_FOUND');
    return contactRepository.softDelete(id);
  }

  async generateInvalidCSV(fileBuffer, originalName, columnMap, countryCode = 'IN') {
    const { rows, columnMap: detectedMap } = parseExcelBuffer(fileBuffer, originalName);
    const finalMap = { ...detectedMap, ...columnMap };
    const mapped = mapRowsToContacts(rows, finalMap);
    const phoneResults = processPhoneNumbers(mapped.map(r => r.rawPhone), countryCode);

    const invalidRows = mapped
      .map((r, i) => ({ ...r, ...phoneResults[i] }))
      .filter(r => !r.valid || r.duplicate)
      .map(r => ({ Row: r.rowIndex, Name: r.name, Phone: r.rawPhone, Reason: r.reason }));

    return generateCSV(invalidRows);
  }
}

module.exports = new ContactService();
