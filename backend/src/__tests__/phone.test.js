'use strict';

const { normalizePhoneNumber, processPhoneNumbers } = require('../../utils/phoneUtils');

describe('Phone Number Utilities', () => {
  describe('normalizePhoneNumber', () => {
    it('normalizes 10-digit Indian number (6-9 start) by adding +91', () => {
      const result = normalizePhoneNumber('9876543210', 'IN');
      expect(result.normalized).toBe('+919876543210');
      expect(result.valid).toBe(true);
    });

    it('normalizes number with 91 prefix', () => {
      const result = normalizePhoneNumber('919876543210', 'IN');
      expect(result.normalized).toBe('+919876543210');
      expect(result.valid).toBe(true);
    });

    it('normalizes number with +91 prefix', () => {
      const result = normalizePhoneNumber('+919876543210', 'IN');
      expect(result.normalized).toBe('+919876543210');
      expect(result.valid).toBe(true);
    });

    it('normalizes number with spaces', () => {
      const result = normalizePhoneNumber('98765 43210', 'IN');
      expect(result.valid).toBe(true);
      expect(result.normalized).toBe('+919876543210');
    });

    it('normalizes number with dashes', () => {
      const result = normalizePhoneNumber('98765-43210', 'IN');
      expect(result.valid).toBe(true);
    });

    it('returns invalid for a 5-digit number', () => {
      const result = normalizePhoneNumber('12345', 'IN');
      expect(result.valid).toBe(false);
      expect(result.normalized).toBeNull();
    });

    it('returns invalid for empty input', () => {
      const result = normalizePhoneNumber('', 'IN');
      expect(result.valid).toBe(false);
    });

    it('returns invalid for null input', () => {
      const result = normalizePhoneNumber(null, 'IN');
      expect(result.valid).toBe(false);
    });

    it('returns invalid for letter-only string', () => {
      const result = normalizePhoneNumber('ABCDEFGHIJ', 'IN');
      expect(result.valid).toBe(false);
    });
  });

  describe('processPhoneNumbers', () => {
    it('processes and deduplicates numbers', () => {
      const raw = ['9876543210', '9876543210', '8765432109'];
      const results = processPhoneNumbers(raw, 'IN');
      expect(results).toHaveLength(3);
      const first = results[0];
      const second = results[1];
      expect(first.valid).toBe(true);
      expect(first.duplicate).toBe(false);
      expect(second.valid).toBe(true);
      expect(second.duplicate).toBe(true);
    });

    it('marks invalid numbers correctly', () => {
      const raw = ['123', '9876543210'];
      const results = processPhoneNumbers(raw, 'IN');
      expect(results[0].valid).toBe(false);
      expect(results[1].valid).toBe(true);
    });

    it('handles empty array', () => {
      const results = processPhoneNumbers([], 'IN');
      expect(results).toHaveLength(0);
    });

    it('correctly counts valid and invalid', () => {
      const raw = ['9876543210', '12345', '+919123456789', 'garbage'];
      const results = processPhoneNumbers(raw, 'IN');
      const valid = results.filter((r) => r.valid && !r.duplicate);
      const invalid = results.filter((r) => !r.valid);
      expect(valid.length).toBeGreaterThan(0);
      expect(invalid.length).toBeGreaterThan(0);
    });
  });
});
