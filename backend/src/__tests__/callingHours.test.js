'use strict';

const { isWithinCallingHours, msUntilNextCallingWindow } = require('../../utils/callingHours');

describe('Calling Hours Utilities', () => {
  const baseHours = {
    start: '09:00',
    end: '18:00',
    timezone: 'Asia/Kolkata',
    daysOfWeek: [1, 2, 3, 4, 5], // Mon–Fri
  };

  describe('isWithinCallingHours', () => {
    it('returns true when within calling hours', () => {
      // Mock Date to be Mon 10:00 IST
      const mockDate = new Date('2024-01-15T10:00:00+05:30'); // Monday
      jest.useFakeTimers().setSystemTime(mockDate);
      expect(isWithinCallingHours(baseHours)).toBe(true);
      jest.useRealTimers();
    });

    it('returns false when before calling hours', () => {
      const mockDate = new Date('2024-01-15T07:00:00+05:30'); // Monday 7am
      jest.useFakeTimers().setSystemTime(mockDate);
      expect(isWithinCallingHours(baseHours)).toBe(false);
      jest.useRealTimers();
    });

    it('returns false when after calling hours', () => {
      const mockDate = new Date('2024-01-15T20:00:00+05:30'); // Monday 8pm
      jest.useFakeTimers().setSystemTime(mockDate);
      expect(isWithinCallingHours(baseHours)).toBe(false);
      jest.useRealTimers();
    });

    it('returns false on weekend when only weekdays configured', () => {
      const mockDate = new Date('2024-01-13T10:00:00+05:30'); // Saturday
      jest.useFakeTimers().setSystemTime(mockDate);
      expect(isWithinCallingHours(baseHours)).toBe(false);
      jest.useRealTimers();
    });

    it('returns true when callingHours is null (unrestricted)', () => {
      expect(isWithinCallingHours(null)).toBe(true);
    });

    it('returns true when callingHours is undefined (unrestricted)', () => {
      expect(isWithinCallingHours(undefined)).toBe(true);
    });
  });

  describe('msUntilNextCallingWindow', () => {
    it('returns a positive number of ms', () => {
      const mockDate = new Date('2024-01-15T20:00:00+05:30'); // After hours Mon
      jest.useFakeTimers().setSystemTime(mockDate);
      const ms = msUntilNextCallingWindow(baseHours);
      expect(ms).toBeGreaterThan(0);
      jest.useRealTimers();
    });

    it('returns ms until next morning when outside hours', () => {
      const mockDate = new Date('2024-01-15T20:00:00+05:30'); // Mon 8pm IST
      jest.useFakeTimers().setSystemTime(mockDate);
      const ms = msUntilNextCallingWindow(baseHours);
      // Should be ~13 hours until 9am next day
      const hoursUntil = ms / 1000 / 60 / 60;
      expect(hoursUntil).toBeGreaterThan(0);
      expect(hoursUntil).toBeLessThan(48); // sanity check
      jest.useRealTimers();
    });
  });
});
