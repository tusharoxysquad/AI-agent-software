'use strict';

const { parseExcelBuffer, detectColumns, mapRowsToContacts } = require('../../utils/excelParser');
const XLSX = require('xlsx');

/**
 * Helper to build an in-memory Excel buffer from an array of row objects.
 */
function buildExcelBuffer(rows) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Contacts');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

describe('Excel Parser', () => {
  describe('detectColumns', () => {
    it('detects phone column from "Phone" header', () => {
      const map = detectColumns(['Name', 'Phone', 'Email', 'Company']);
      expect(map.phone).toBe('Phone');
      expect(map.name).toBe('Name');
      expect(map.email).toBe('Email');
      expect(map.company).toBe('Company');
    });

    it('detects phone column from "Mobile Number" header', () => {
      const map = detectColumns(['Customer', 'Mobile Number', 'Organisation']);
      expect(map.phone).toBe('Mobile Number');
    });

    it('detects phone from "Contact" header', () => {
      const map = detectColumns(['Contact', 'First Name']);
      expect(map.phone).toBe('Contact');
    });

    it('returns null for unmappable headers', () => {
      const map = detectColumns(['Foo', 'Bar', 'Baz']);
      expect(map.phone).toBeNull();
      expect(map.name).toBeNull();
    });

    it('is case insensitive', () => {
      const map = detectColumns(['PHONE', 'NAME', 'EMAIL']);
      expect(map.phone).toBe('PHONE');
      expect(map.name).toBe('NAME');
      expect(map.email).toBe('EMAIL');
    });
  });

  describe('parseExcelBuffer', () => {
    it('parses a valid xlsx buffer and returns rows + headers + columnMap', () => {
      const rows = [
        { Name: 'Alice', Phone: '9876543210', Email: 'alice@example.com' },
        { Name: 'Bob', Phone: '8765432109', Email: 'bob@example.com' },
      ];
      const buffer = buildExcelBuffer(rows);
      const result = parseExcelBuffer(buffer, 'test.xlsx');
      expect(result.rows).toHaveLength(2);
      expect(result.headers).toContain('Phone');
      expect(result.columnMap.phone).toBe('Phone');
      expect(result.columnMap.name).toBe('Name');
    });

    it('returns empty result for empty sheet', () => {
      const ws = XLSX.utils.aoa_to_sheet([]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      const result = parseExcelBuffer(buffer, 'empty.xlsx');
      expect(result.rows).toHaveLength(0);
    });
  });

  describe('mapRowsToContacts', () => {
    it('maps rows to contacts using column map', () => {
      const rows = [
        { Name: 'Alice', Phone: '9876543210', Email: 'alice@example.com', Company: 'ACME' },
        { Name: 'Bob', Phone: '8765432109', Email: 'bob@example.com', Company: 'Beta' },
      ];
      const columnMap = { name: 'Name', phone: 'Phone', email: 'Email', company: 'Company' };
      const contacts = mapRowsToContacts(rows, columnMap);
      expect(contacts).toHaveLength(2);
      expect(contacts[0].rawPhone).toBe('9876543210');
      expect(contacts[0].name).toBe('Alice');
      expect(contacts[0].email).toBe('alice@example.com');
      expect(contacts[0].company).toBe('ACME');
    });

    it('handles missing columns gracefully', () => {
      const rows = [{ Phone: '9876543210' }];
      const columnMap = { name: null, phone: 'Phone', email: null, company: null };
      const contacts = mapRowsToContacts(rows, columnMap);
      expect(contacts[0].rawPhone).toBe('9876543210');
      expect(contacts[0].name).toBe('');
    });
  });
});
