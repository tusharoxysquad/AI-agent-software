'use strict';

const { parsePhoneNumber, isValidPhoneNumber, parsePhoneNumberFromString } = require('libphonenumber-js');

/**
 * Normalize a phone number to E.164 format.
 * @param {string} raw - Raw phone number string
 * @param {string} defaultCountry - ISO 3166-1 alpha-2 country code (e.g. 'IN')
 * @returns {{ normalized: string|null, valid: boolean, reason: string|null }}
 */
function normalizePhoneNumber(raw, defaultCountry = 'IN') {
  if (!raw || typeof raw !== 'string') {
    return { normalized: null, valid: false, reason: 'Empty or non-string input' };
  }

  // Strip common formatting characters but keep + and digits
  let cleaned = raw.toString().trim().replace(/[\s\-().]/g, '');

  // Handle Indian numbers: 10-digit starting with 6-9
  if (defaultCountry === 'IN') {
    if (/^[6-9]\d{9}$/.test(cleaned)) {
      cleaned = '+91' + cleaned;
    } else if (/^91[6-9]\d{9}$/.test(cleaned)) {
      cleaned = '+' + cleaned;
    }
  }

  // Ensure + prefix for international format
  if (!cleaned.startsWith('+') && cleaned.length > 10) {
    cleaned = '+' + cleaned;
  }

  try {
    const parsed = parsePhoneNumberFromString(cleaned, defaultCountry);
    if (!parsed || !parsed.isValid()) {
      return { normalized: null, valid: false, reason: 'Invalid phone number format' };
    }
    return { normalized: parsed.format('E.164'), valid: true, reason: null };
  } catch (err) {
    return { normalized: null, valid: false, reason: err.message };
  }
}

/**
 * Process an array of raw phone strings, returning normalized + deduped results.
 */
function processPhoneNumbers(rawNumbers, defaultCountry = 'IN') {
  const seen = new Set();
  const results = [];

  for (const raw of rawNumbers) {
    const { normalized, valid, reason } = normalizePhoneNumber(raw, defaultCountry);
    if (!valid) {
      results.push({ raw, normalized: null, valid: false, duplicate: false, reason });
      continue;
    }
    const duplicate = seen.has(normalized);
    if (!duplicate) seen.add(normalized);
    results.push({ raw, normalized, valid: true, duplicate, reason: duplicate ? 'Duplicate' : null });
  }

  return results;
}

module.exports = { normalizePhoneNumber, processPhoneNumbers };
