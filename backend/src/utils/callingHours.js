'use strict';

const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Check if current time is within calling hours.
 */
function isWithinCallingHours(callingHours) {
  const tz = callingHours?.timezone || process.env.CALLING_TIMEZONE || 'Asia/Kolkata';
  const start = callingHours?.start || process.env.CALLING_START_TIME || '09:00';
  const end = callingHours?.end || process.env.CALLING_END_TIME || '18:00';
  const daysOfWeek = callingHours?.daysOfWeek || [1, 2, 3, 4, 5];

  const now = dayjs().tz(tz);
  const dayOfWeek = now.day(); // 0=Sun, 1=Mon...

  if (!daysOfWeek.includes(dayOfWeek)) return false;

  const [startH, startM] = start.split(':').map(Number);
  const [endH, endM] = end.split(':').map(Number);

  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;
  const nowMinutes = now.hour() * 60 + now.minute();

  return nowMinutes >= startMinutes && nowMinutes < endMinutes;
}

/**
 * Get milliseconds until next calling window opens.
 */
function msUntilNextCallingWindow(callingHours) {
  const tz = callingHours?.timezone || process.env.CALLING_TIMEZONE || 'Asia/Kolkata';
  const start = callingHours?.start || process.env.CALLING_START_TIME || '09:00';
  const daysOfWeek = callingHours?.daysOfWeek || [1, 2, 3, 4, 5];

  const [startH, startM] = start.split(':').map(Number);
  let next = dayjs().tz(tz).hour(startH).minute(startM).second(0).millisecond(0);

  if (next.isBefore(dayjs().tz(tz))) {
    next = next.add(1, 'day');
  }

  // Find next valid day
  let attempts = 0;
  while (!daysOfWeek.includes(next.day()) && attempts < 7) {
    next = next.add(1, 'day');
    attempts++;
  }

  return Math.max(0, next.valueOf() - Date.now());
}

module.exports = { isWithinCallingHours, msUntilNextCallingWindow };
