'use strict';

const XLSX = require('xlsx');

const PHONE_COLUMN_PATTERNS = [
  /^phone/i, /^mobile/i, /^contact/i, /^number/i, /^tel/i, /^cell/i,
  /phone.?number/i, /mobile.?number/i, /contact.?number/i,
];

const NAME_COLUMN_PATTERNS = [
  /^name$/i, /^full.?name/i, /^first.?name/i, /^customer.?name/i,
];

const EMAIL_COLUMN_PATTERNS = [/^email/i, /^e.?mail/i];
const COMPANY_COLUMN_PATTERNS = [/^company/i, /^organization/i, /^org/i, /^business/i];

/**
 * Parse an Excel/CSV buffer and return rows + detected column mapping.
 */
function parseExcelBuffer(buffer, originalName) {
  const ext = (originalName || '').split('.').pop().toLowerCase();
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  if (!rows.length) return { rows: [], headers: [], columnMap: {} };

  const headers = Object.keys(rows[0]);
  const columnMap = detectColumns(headers);

  return { rows, headers, columnMap };
}

function detectColumns(headers) {
  const map = { phone: null, name: null, email: null, company: null };

  for (const header of headers) {
    if (!map.phone && PHONE_COLUMN_PATTERNS.some(p => p.test(header))) map.phone = header;
    if (!map.name && NAME_COLUMN_PATTERNS.some(p => p.test(header))) map.name = header;
    if (!map.email && EMAIL_COLUMN_PATTERNS.some(p => p.test(header))) map.email = header;
    if (!map.company && COMPANY_COLUMN_PATTERNS.some(p => p.test(header))) map.company = header;
  }

  return map;
}

/**
 * Map raw rows to contact objects using the column map.
 */
function mapRowsToContacts(rows, columnMap) {
  return rows.map((row, idx) => {
    const phone = columnMap.phone ? String(row[columnMap.phone] || '') : '';
    const name = columnMap.name ? String(row[columnMap.name] || '') : '';
    const email = columnMap.email ? String(row[columnMap.email] || '') : '';
    const company = columnMap.company ? String(row[columnMap.company] || '') : '';

    // Collect remaining columns as metadata
    const metadata = {};
    for (const [key, val] of Object.entries(row)) {
      if (![columnMap.phone, columnMap.name, columnMap.email, columnMap.company].includes(key)) {
        metadata[key] = val;
      }
    }

    return { rowIndex: idx + 2, rawPhone: phone, name, email, company, metadata };
  });
}

/**
 * Generate a CSV buffer from an array of objects.
 */
function generateCSV(rows) {
  if (!rows.length) return Buffer.from('');
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  return XLSX.write(wb, { type: 'buffer', bookType: 'csv' });
}

module.exports = { parseExcelBuffer, detectColumns, mapRowsToContacts, generateCSV };
